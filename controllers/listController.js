const { edit } = require('../services/board');
const { one, list, position, HttpError } = require('../middleware/input');
exports.createList = async (req, res) => {
  const { title, is_done = false } = list.parse(req.body);
  const row = await edit(req, async (db, id) =>
    one(
      await db.query(
        'INSERT INTO lists (title,is_done,project_id,position) SELECT $1,$2,$3,count(*) FROM lists WHERE project_id=$3 RETURNING *',
        [title, is_done, id],
      ),
      'List',
    ),
  );
  res.status(201).json(row);
};
exports.getLists = async (req, res) => {
  one(
    await req.db.query('SELECT id FROM projects WHERE id=$1 AND user_id=$2', [
      req.params.projectId,
      req.user.userId,
    ]),
    'Project',
  );
  res.json(
    (
      await req.db.query('SELECT * FROM lists WHERE project_id=$1 ORDER BY position', [
        req.params.projectId,
      ])
    ).rows,
  );
};
exports.updateList = async (req, res) => {
  const { title, is_done } = list.parse(req.body);
  res.json(
    await edit(req, async (db, id) =>
      one(
        await db.query(
          'UPDATE lists SET title=$1,is_done=coalesce($2,is_done) WHERE id=$3 AND project_id=$4 RETURNING *',
          [title, is_done, req.params.listId, id],
        ),
        'List',
      ),
    ),
  );
};
exports.deleteList = async (req, res) => {
  await edit(req, async (db, id) => {
    const row = one(
      await db.query('DELETE FROM lists WHERE id=$1 AND project_id=$2 RETURNING position', [
        req.params.listId,
        id,
      ]),
      'List',
    );
    await db.query('UPDATE lists SET position=position-1 WHERE project_id=$1 AND position>$2', [
      id,
      row.position,
    ]);
  });
  res.sendStatus(204);
};
exports.moveList = async (req, res) => {
  const index = position.parse(req.body?.position);
  const result = await edit(req, async (db, id) => {
    const { rows } = await db.query('SELECT id FROM lists WHERE project_id=$1 ORDER BY position', [
      id,
    ]);
    const old = rows.findIndex((row) => row.id === req.params.listId);
    if (old < 0) throw new HttpError(404, 'List not found');
    if (index >= rows.length) throw new HttpError(409, 'Board order changed. Refresh the board.');
    const [moved] = rows.splice(old, 1);
    rows.splice(index, 0, moved);
    await db.query(
      'UPDATE lists SET position=ord.n-1 FROM unnest($1::uuid[]) WITH ORDINALITY ord(id,n) WHERE lists.id=ord.id',
      [rows.map((r) => r.id)],
    );
    return { ...moved, position: index };
  });
  res.json(result);
};
