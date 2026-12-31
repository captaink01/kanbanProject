const transaction = require('../db/transaction');
const { one, HttpError } = require('../middleware/input');

// Serialize changes to a board, including the reads that determine new positions.
function edit(req, change) {
  return transaction(req.db, async (db) => {
    const { projectId, listId } = req.params;
    const lock = projectId
      ? await db.query('SELECT id FROM projects WHERE id=$1 AND user_id=$2 FOR UPDATE', [
          projectId,
          req.user.userId,
        ])
      : await db.query(
          'SELECT p.id FROM projects p JOIN lists l ON l.project_id=p.id WHERE l.id=$1 AND p.user_id=$2 FOR UPDATE OF p',
          [listId, req.user.userId],
        );
    const project = one(lock, 'Board');
    return change(db, project.id);
  });
}
async function readBoard(req) {
  // One snapshot even when a move is being committed.
  const { rows } = await req.db.query(
    `
 SELECT p.id,p.name,l.id AS list_id,l.title,l.position,l.is_done,
 coalesce(json_agg(t ORDER BY t.position) FILTER (WHERE t.id IS NOT NULL),'[]') AS tasks
 FROM projects p LEFT JOIN lists l ON l.project_id=p.id LEFT JOIN tasks t ON t.list_id=l.id
 WHERE p.id=$1 AND p.user_id=$2 GROUP BY p.id,l.id ORDER BY l.position`,
    [req.params.id, req.user.userId],
  );
  if (!rows.length) throw new HttpError(404, 'Project not found');
  return {
    id: rows[0].id,
    name: rows[0].name,
    lists: rows
      .filter((r) => r.list_id)
      .map((r) => ({
        id: r.list_id,
        title: r.title,
        position: r.position,
        is_done: r.is_done,
        tasks: r.tasks,
      })),
  };
}
async function moveTask(db, projectId, params, target) {
  const { taskId, listId } = params;
  const source = one(
    await db.query('SELECT position FROM tasks WHERE list_id=$1 AND id=$2', [listId, taskId]),
    'Task',
  );
  const dest = one(
    await db.query(
      'SELECT l.id,count(t.id)::int AS size FROM lists l LEFT JOIN tasks t ON t.list_id=l.id WHERE l.project_id=$1 AND l.id=$2 GROUP BY l.id',
      [projectId, target.listId],
    ),
    'List',
  );
  const limit = dest.size - (listId === dest.id ? 1 : 0);
  if (target.position > limit)
    throw new HttpError(409, 'Board order has changed. Refresh the board.');
  await db.query('UPDATE tasks SET position=position-1 WHERE list_id=$1 AND position>$2', [
    listId,
    source.position,
  ]);
  await db.query(
    'UPDATE tasks SET position=position+1 WHERE list_id=$1 AND position>=$2 AND id<>$3',
    [dest.id, target.position, taskId],
  );
  return one(
    await db.query('UPDATE tasks SET list_id=$1,position=$2 WHERE id=$3 RETURNING *', [
      dest.id,
      target.position,
      taskId,
    ]),
    'Task',
  );
}
module.exports = { edit, readBoard, moveTask };
