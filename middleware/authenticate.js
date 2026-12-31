const jwt = require('jsonwebtoken');
const { HttpError } = require('./input');
module.exports = (req, res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  try {
    req.user = jwt.verify(token, req.app.locals.auth.access, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Please sign in again');
  }
  next();
};
