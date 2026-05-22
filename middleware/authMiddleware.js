// File: backend/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');
const pool = require('../db'); // ⬅️ Import DB connection

exports.verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await pool.query('SELECT id, role, is_active FROM users WHERE id = $1', [decoded.id]);
    const user = result.rows[0];

    if (!user || user.is_active === false || user.is_active === 0) {
      return res.status(403).json({ error: 'Account is deactivated. Contact admin.' });
    }

    req.user = { id: user.id, role: user.role };
    next();
  } catch (err) {
    console.error('Auth error:', err);
    res.status(403).json({ error: 'Invalid or expired token' });
  }
};

exports.restrictTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  next();
};
