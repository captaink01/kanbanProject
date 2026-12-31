const { edit, moveTask } = require('../services/board');
const { one, task, move } = require('../middleware/input');
exports.createTask = async (req, res) => {
  const { content, description = '', priority = 'medium', due_date = null } = task.parse(req.body);
  const row = await edit(req, async (db) =>
    one(
      await db.query(
        `
 INSERT INTO tasks(content,description,priority,due_date,list_id,position)
 SELECT $1,$2,$3,$4,$5,count(*) FROM tasks WHERE list_id=$5 RETURNING *, due_date::text AS due_date`,
        [content, description, priority, due_date, req.params.listId],
      ),
      'Task',
    ),
  );
  res.status(201).json(row);
};
exports.getTasks = async (req, res) => {
  const { listId } = req.params;
  one(
    await req.db.query(
      'SELECT l.id FROM lists l JOIN projects p ON p.id=l.project_id WHERE l.id=$1 AND p.user_id=$2',
      [listId, req.user.userId],
    ),
    'List',
  );
  res.json(
    (
      await req.db.query(
        'SELECT *, due_date::text AS due_date FROM tasks WHERE list_id=$1 ORDER BY position',
        [listId],
      )
    ).rows,
  );
};
exports.updateTask = async (req, res) => {
  const data = task.parse(req.body);
  const { taskId, listId } = req.params;
  res.json(
    await edit(req, async (db) =>
      one(
        await db.query(
          `UPDATE tasks SET content=$1, description=coalesce($2,description),priority=coalesce($3,priority),
 due_date=CASE WHEN $4 THEN $5 ELSE due_date END WHERE id=$6 AND list_id=$7 RETURNING *,due_date::text AS due_date`,
          [
            data.content,
            data.description,
            data.priority,
            'due_date' in data,
            data.due_date,
            taskId,
            listId,
          ],
        ),
        'Task',
      ),
    ),
  );
};
exports.deleteTask = async (req, res) => {
  const { taskId, listId } = req.params;
  await edit(req, async (db) => {
    const row = one(
      await db.query('DELETE FROM tasks WHERE id=$1 AND list_id=$2 RETURNING position', [
        taskId,
        listId,
      ]),
      'Task',
    );
    await db.query('UPDATE tasks SET position=position-1 WHERE list_id=$1 AND position>$2', [
      listId,
      row.position,
    ]);
  });
  res.sendStatus(204);
};
exports.moveTask = async (req, res) => {
  const target = move.parse(req.body);
  res.json(await edit(req, (db, id) => moveTask(db, id, req.params, target)));
};
