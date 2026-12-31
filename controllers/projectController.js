const { one, project } = require('../middleware/input');
const transaction = require('../db/transaction');
const { readBoard } = require('../services/board');
exports.createProject = async (req, res) => {
  const { name } = project.parse(req.body);
  const created = await transaction(req.db, async (db) => {
    const row = one(
      await db.query('INSERT INTO projects (name,user_id) VALUES ($1,$2) RETURNING *', [
        name,
        req.user.userId,
      ]),
      'Project',
    );
    await db.query(
      "INSERT INTO lists (project_id,title,position,is_done) VALUES ($1,'To do',0,false),($1,'In progress',1,false),($1,'Done',2,true)",
      [row.id],
    );
    return row;
  });
  res.status(201).json(created);
};
exports.getProjects = async (req, res) => {
  const { rows } = await req.db.query(
    `SELECT p.*,count(t.id)::int AS total,
 (count(t.id) FILTER(WHERE l.is_done))::int AS completed
 FROM projects p LEFT JOIN lists l ON l.project_id=p.id LEFT JOIN tasks t ON t.list_id=l.id
 WHERE p.user_id=$1 GROUP BY p.id ORDER BY p.created_at DESC`,
    [req.user.userId],
  );
  res.json(rows);
};
exports.getBoard = async (req, res) => res.json(await readBoard(req));
exports.getProject = async (req, res) => {
  res.json(
    one(
      await req.db.query('SELECT * FROM projects WHERE id=$1 AND user_id=$2', [
        req.params.id,
        req.user.userId,
      ]),
      'Project',
    ),
  );
};
exports.updateProject = async (req, res) => {
  const { name } = project.parse(req.body);
  res.json(
    one(
      await req.db.query('UPDATE projects SET name=$1 WHERE id=$2 AND user_id=$3 RETURNING *', [
        name,
        req.params.id,
        req.user.userId,
      ]),
      'Project',
    ),
  );
};
exports.deleteProject = async (req, res) => {
  one(
    await req.db.query('DELETE FROM projects WHERE id=$1 AND user_id=$2 RETURNING id', [
      req.params.id,
      req.user.userId,
    ]),
    'Project',
  );
  res.sendStatus(204);
};
