const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const request = require('supertest');
const database = require('./database');
const migrate = require('../db/migrate');
const transaction = require('../db/transaction');
let db, api, owner, other;
const profile = { email: 'ada@example.com', password: 'sample-pass-123' };
async function legacy(pool) {
  await pool.query(readFileSync(join(__dirname, '../db.sql'), 'utf8'));
  await pool.query(`INSERT INTO users(email,password_hash) VALUES ('Old@example.com','fixture');
 INSERT INTO projects(name,user_id) SELECT 'Old',id FROM users;
 INSERT INTO lists(title,position,project_id) SELECT 'Done',4,id FROM projects;
 INSERT INTO tasks(content,position,list_id) SELECT 'A',3,id FROM lists;
 INSERT INTO tasks(content,position,list_id) SELECT 'B',3,id FROM lists;
 INSERT INTO tasks(content,position,list_id) SELECT 'C',8,id FROM lists;`);
}
async function register(fields) {
  await api.post('/api/signup').send(fields).expect(201);
  return (await api.post('/api/login').send(fields).expect(200)).body.accessToken;
}
function call(method, url, token = owner) {
  return api[method]('/api' + url).set('Authorization', 'Bearer ' + token);
}
async function board(token = owner) {
  const created = await call('post', '/projects', token).send({ name: 'Launch' }).expect(201);
  const url = '/projects/' + created.body.id;
  const { body } = await call('get', url + '/board', token).expect(200);
  return {
    url,
    lists: body.lists,
    load: async () => (await call('get', url + '/board', token).expect(200)).body.lists,
  };
}
const path = (list) => '/lists/' + list.id + '/tasks';
const add = async (list, content) =>
  (await call('post', path(list)).send({ content }).expect(201)).body;
before(async () => {
  db = await database(55432, legacy);
  api = request(db.app);
  owner = await register(profile);
  other = await register({ ...profile, email: 'other@example.com' });
});
after(async () => db?.close());
test('upgrades existing boards once, preserving tied cards and repairing gaps', async () => {
  await migrate(db.pool);
  const { rows } = await db.pool.query('SELECT content,position FROM tasks ORDER BY position');
  assert.deepEqual(
    rows.map((r) => r.position),
    [0, 1, 2],
  );
  assert.deepEqual(rows.map((r) => r.content).sort(), ['A', 'B', 'C']);
  assert.deepEqual((await db.pool.query('SELECT position,is_done FROM lists')).rows, [
    { position: 0, is_done: true },
  ]);
});
test('signup respects existing mixed-case addresses', async () => {
  await api
    .post('/api/signup')
    .send({ ...profile, email: 'old@example.com' })
    .expect(409);
});
test('bad credentials and malformed requests are rejected', async () => {
  await api.get('/api/projects').expect(401);
  await api
    .post('/api/login')
    .send({ ...profile, password: 'bad' })
    .expect(401);
  await api.post('/api/signup').send(profile).expect(409);
  await api.post('/api/signup').send({ email: 'no', password: '1' }).expect(400);
  await call('get', '/projects/invalid').expect(400);
  await call('post', '/projects').send({ name: '  ' }).expect(400);
  await api.post('/api/login').set('Origin', 'https://example.org').send(profile).expect(403);
});
test('refresh rotation consumes exactly once and logout invalidates the replacement', async () => {
  const login = await api.post('/api/login').send(profile).expect(200);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  assert.match(login.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(
    (await db.pool.query('SELECT id FROM refresh_tokens WHERE token=$1', [cookie.split('=')[1]]))
      .rowCount,
    0,
  );
  const attempts = await Promise.all(
    [0, 1].map(() => api.post('/api/refresh-token').set('Cookie', cookie)),
  );
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 401]);
  const replacement = attempts.find((r) => r.status === 200).headers['set-cookie'][0].split(';')[0];
  await api.post('/api/logout').set('Cookie', replacement).expect(204);
  await api.post('/api/refresh-token').set('Cookie', replacement).expect(401);
});
test('another owner cannot load, change or receive cards from the board', async () => {
  const {
    url,
    lists: [a],
  } = await board();
  const {
    lists: [b],
  } = await board(other);
  const task = await add(a, 'Private');
  await call('get', url + '/board', other).expect(404);
  await call('delete', url, other).expect(404);
  await call('post', path(a), other).send({ content: 'wrong' }).expect(404);
  await call('patch', path(a) + '/' + task.id + '/move')
    .send({ listId: b.id, position: 0 })
    .expect(404);
  await call('delete', path(a) + '/' + task.id, other).expect(404);
});
test('delete A then move D to index 1, reload returns B D C', async () => {
  const {
    lists: [a],
    load,
  } = await board();
  const cards = [];
  for (const c of 'ABCD') cards.push(await add(a, c));
  await call('delete', path(a) + '/' + cards[0].id).expect(204);
  await call('patch', path(a) + '/' + cards[3].id + '/move')
    .send({ listId: a.id, position: 1 })
    .expect(200);
  const tasks = (await load())[0].tasks;
  assert.deepEqual(
    tasks.map((t) => t.content),
    ['B', 'D', 'C'],
  );
  assert.deepEqual(
    tasks.map((t) => t.position),
    [0, 1, 2],
  );
});
test('parallel appends and moves preserve contiguous order in both lists', async () => {
  const {
    lists: [a, b],
    load,
  } = await board();
  const cards = await Promise.all(Array.from({ length: 8 }, (_, i) => add(a, 'Item ' + i)));
  await Promise.all(
    cards.slice(0, 4).map((t) =>
      call('patch', path(a) + '/' + t.id + '/move')
        .send({ listId: b.id, position: 0 })
        .expect(200),
    ),
  );
  const [first, second] = await load();
  for (const list of [first, second])
    assert.deepEqual(
      list.tasks.map((t) => t.position),
      [0, 1, 2, 3],
    );
  assert.equal(new Set([...first.tasks, ...second.tasks].map((t) => t.id)).size, 8);
});
test('invalid distances, content and dates do not change the board', async () => {
  const {
    lists: [a, b],
    load,
  } = await board();
  const t = await add(a, 'First');
  for (const position of [-1, '1', 100]) {
    const res = await call('patch', path(a) + '/' + t.id + '/move').send({
      listId: b.id,
      position,
    });
    assert.ok([400, 409].includes(res.status));
  }
  await call('post', path(a)).send({ content: '   ' }).expect(400);
  await call('put', path(a) + '/' + t.id)
    .send({ content: 'test', due_date: '2027-02-30' })
    .expect(400);
  assert.equal((await load())[0].tasks[0].content, 'First');
});
test('edits, dates and completed status survive column reorder and deletion', async () => {
  const {
    lists: [a, b],
    url,
    load,
  } = await board();
  const card = await add(a, 'Draft');
  await call('put', url).send({ name: 'Edited' }).expect(200);
  await call('put', path(a) + '/' + card.id)
    .send({ content: 'Ship', description: 'Notes', priority: 'high', due_date: '2027-02-01' })
    .expect(200);
  await call('put', url + '/lists/' + a.id)
    .send({ title: 'Released', is_done: true })
    .expect(200);
  await call('patch', url + '/lists/' + a.id + '/move')
    .send({ position: 2 })
    .expect(200);
  await call('delete', url + '/lists/' + b.id).expect(204);
  await call('post', url + '/lists')
    .send({ title: 'New' })
    .expect(201);
  const lists = await load();
  assert.deepEqual(
    lists.map((l) => l.position),
    [0, 1, 2],
  );
  assert.equal(lists[1].title, 'Released');
  assert.equal(lists[1].tasks[0].due_date, '2027-02-01');
  assert.equal(lists[1].tasks[0].priority, 'high');
  assert.equal(lists[1].tasks[0].description, 'Notes');
  assert.equal((await call('get', '/projects')).body.find((p) => p.name === 'Edited').completed, 1);
  await call('delete', url).expect(204);
  assert.equal((await db.pool.query('SELECT id FROM tasks WHERE id=$1', [card.id])).rowCount, 0);
});
test('a failed multi-step write rolls back the earlier change', async () => {
  const {
    lists: [a],
    load,
  } = await board();
  await add(a, 'Original');
  await assert.rejects(
    transaction(db.pool, async (db) => {
      await db.query("UPDATE tasks SET content='Changed' WHERE list_id=$1", [a.id]);
      await db.query("INSERT INTO tasks(content,list_id,position) VALUES('Duplicate',$1,0)", [
        a.id,
      ]);
    }),
    { code: '23505' },
  );
  assert.deepEqual(
    (await load())[0].tasks.map((t) => t.content),
    ['Original'],
  );
});
