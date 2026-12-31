const { z } = require('zod');
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const name = z.string().trim().min(1).max(100);
const uuid = z.uuid();
const position = z.number().int().min(0).max(2147483647);
const project = z.strictObject({ name });
const list = z.strictObject({ title: name, is_done: z.boolean().optional() });
const task = z.strictObject({
  content: z.string().trim().min(1).max(300),
  description: z.string().trim().max(5000).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  due_date: z.iso
    .date()
    .refine((value) => value >= '0001-01-01')
    .nullable()
    .optional(),
});
const move = z.strictObject({ listId: uuid, position });
const login = z.strictObject({
  email: z.email().trim().max(255),
  password: z.string().min(1).max(256),
});
const signup = login.extend({
  password: z
    .string()
    .min(8)
    .refine((v) => Buffer.byteLength(v) <= 72, 'Maximum 72 bytes'),
});
function one(result, label) {
  if (!result.rowCount) throw new HttpError(404, label + ' not found');
  return result.rows[0];
}
function ids(req, res, next) {
  for (const id of Object.values(req.params)) uuid.parse(id);
  next();
}
function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    return res
      .status(400)
      .json({ error: 'Invalid ' + (issue.path[0] || 'request') + '. Check your input.' });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')
    return res.status(err.status).json({ error: 'Invalid request body' });
  if (err.code === '23505')
    return res.status(409).json({ error: 'This record already exists. Refresh and try again.' });
  console.error(JSON.stringify({ event: 'api_failure', requestId: req.id, code: err.code }));
  res.status(500).json({ error: 'Unexpected error. Please try again.', requestId: req.id });
}
module.exports = {
  project,
  list,
  task,
  move,
  position,
  login,
  signup,
  ids,
  one,
  handleError,
  HttpError,
};
