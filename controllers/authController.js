const bcrypt = require('bcrypt');
const { randomBytes, createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');
const transaction = require('../db/transaction');
const rules = require('../middleware/input');
const invalid = () => new rules.HttpError(401, 'Invalid or expired session');
function digest(value, auth) {
  return createHmac('sha256', auth.refresh).update(value).digest('hex');
}
function cookie(auth) {
  return { httpOnly: true, secure: auth.production, sameSite: 'lax', path: '/' };
}
async function issue(db, user, auth) {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    "INSERT INTO refresh_tokens(user_id,token,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [user.id, digest(token, auth)],
  );
  const accessToken = jwt.sign({ userId: user.id }, auth.access, { expiresIn: '15m' });
  return { token, accessToken, user: { id: user.id, email: user.email } };
}
function send(req, res, session) {
  res.cookie('refreshToken', session.token, {
    ...cookie(req.app.locals.auth),
    maxAge: 7 * 86400000,
  });
  res.json({ accessToken: session.accessToken, user: session.user });
}
exports.signup = async (req, res) => {
  const { email, password } = rules.signup.parse(req.body);
  const hash = await bcrypt.hash(password, 12);
  const result = await req.db.query(
    `INSERT INTO users(email,password_hash)
     SELECT $1::text,$2::text WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email)=$1)
     ON CONFLICT(email) DO NOTHING RETURNING id,email`,
    [email.toLowerCase(), hash],
  );
  if (!result.rowCount) throw new rules.HttpError(409, 'Email already registered');
  res.status(201).json({ user: result.rows[0] });
};
exports.login = async (req, res) => {
  const { email, password } = rules.login.parse(req.body);
  const { rows } = await req.db.query(
    'SELECT id,email,password_hash FROM users WHERE lower(email)=lower($1) ORDER BY (email=$1) DESC LIMIT 1',
    [email],
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    throw new rules.HttpError(401, 'Invalid email or password');
  await req.db.query('DELETE FROM refresh_tokens WHERE expires_at<=now()');
  send(req, res, await issue(req.db, user, req.app.locals.auth));
};
exports.refreshToken = async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) throw invalid();
  const auth = req.app.locals.auth;
  const session = await transaction(req.db, async (db) => {
    // Consume exactly one active token. Roll back consumption if replacement fails.
    const prior = await db.query(
      'DELETE FROM refresh_tokens WHERE token=$1 AND expires_at>now() RETURNING user_id',
      [digest(token, auth)],
    );
    if (!prior.rowCount) throw invalid();
    const { rows } = await db.query('SELECT id,email FROM users WHERE id=$1', [
      prior.rows[0].user_id,
    ]);
    return issue(db, rows[0], auth);
  });
  send(req, res, session);
};
exports.logout = async (req, res) => {
  const auth = req.app.locals.auth;
  const token = req.cookies.refreshToken;
  if (token) await req.db.query('DELETE FROM refresh_tokens WHERE token=$1', [digest(token, auth)]);
  res.clearCookie('refreshToken', cookie(auth));
  res.sendStatus(204);
};
