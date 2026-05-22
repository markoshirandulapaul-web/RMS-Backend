// backend/middleware/optionalAuth.js
const jwt = require('jsonwebtoken');
const pool = require('../db');

exports.optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next(); // Guest access
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      'SELECT id, role, is_active FROM users WHERE id = $1',
      [decoded.id]
    );
    const user = result.rows[0];

    if (!user || user.is_active === false || user.is_active === 0) {
      req.user = null;
    } else {
      req.user = { id: user.id, role: user.role };
    }

    next();
  } catch (err) {
    req.user = null;
    next();
  }
};
