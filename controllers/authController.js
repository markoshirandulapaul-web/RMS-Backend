// File: backend/controllers/authController.js
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const generateToken = (user, refresh = false) => {
  const secret = refresh ? process.env.JWT_REFRESH_SECRET : process.env.JWT_SECRET;
  const expiresIn = refresh ? '7d' : '1h';
  return jwt.sign({ id: user.id, role: user.role }, secret, { expiresIn });
};

// REGISTER
exports.register = async (req, res) => {
  const { full_name, email, password, phone, role } = req.body;
  try {
    const hashed = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password, phone, role) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [full_name, email, hashed, phone, role]
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// LOGIN
exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = generateToken(user);
    const refreshToken = generateToken(user, true);
    res.json({ token, refreshToken, user: { id: user.id, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
};

// REFRESH TOKEN
exports.refreshToken = (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.sendStatus(403);
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const token = jwt.sign({ id: decoded.id, role: decoded.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token });
  } catch (err) {
    res.sendStatus(403);
  }
};

// ✅ CHECK UNIQUE
exports.checkUnique = async (req, res) => {
  const { email, phone, full_name } = req.body;

  try {
    const emailQuery = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
    const phoneQuery = await pool.query('SELECT 1 FROM users WHERE phone = $1', [phone]);
    const nameQuery = await pool.query('SELECT 1 FROM users WHERE full_name = $1', [full_name]);

    return res.json({
      emailExists: emailQuery.rowCount > 0,
      phoneExists: phoneQuery.rowCount > 0,
      nameExists: nameQuery.rowCount > 0,
    });
  } catch (err) {
    console.error('Error checking uniqueness:', err);
    res.status(500).json({ error: 'Server error during uniqueness check' });
  }
};

// ✅ CHECK UNIQUE FOR EXISTING USER (during profile update)
exports.checkUniqueUser = async (req, res) => {
  const { email, phone, full_name, userId } = req.body;

  try {
    const emailQuery = await pool.query(
      'SELECT 1 FROM users WHERE email = $1 AND id != $2',
      [email, userId]
    );
    const phoneQuery = await pool.query(
      'SELECT 1 FROM users WHERE phone = $1 AND id != $2',
      [phone, userId]
    );
    const nameQuery = await pool.query(
      'SELECT 1 FROM users WHERE full_name = $1 AND id != $2',
      [full_name, userId]
    );

    return res.json({
      emailExists: emailQuery.rowCount > 0,
      phoneExists: phoneQuery.rowCount > 0,
      nameExists: nameQuery.rowCount > 0,
    });
  } catch (err) {
    console.error('Error checking uniqueness (update):', err);
    res.status(500).json({ error: 'Server error during uniqueness check' });
  }
};
