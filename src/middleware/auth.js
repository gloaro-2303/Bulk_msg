const jwt = require('jsonwebtoken');
const config = require('../config');

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch {
    res.clearCookie('token');
    res.status(401).json({ error: 'Session expired — please sign in again' });
  }
}
module.exports = { requireAuth };
