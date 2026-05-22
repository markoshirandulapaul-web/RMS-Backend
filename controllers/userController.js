// File: backend/controllers/userController.js
const pool = require('../db');
const bcrypt = require('bcryptjs');

exports.getProfile = async (req, res) => {
  const userId = req.user.id;
  const result = await pool.query(
    `SELECT id, full_name, email, phone, role FROM users WHERE id = $1`,
    [userId]
  );
  res.json(result.rows[0]);
};

exports.updateProfile = async (req, res) => {
  const userId = req.user.id;
  const { full_name, email, phone } = req.body;

  await pool.query(
    `UPDATE users SET full_name = $1, email = $2, phone = $3 WHERE id = $4`,
    [full_name, email, phone, userId]
  );

  res.json({ message: 'Profile updated' });
};

exports.changePassword = async (req, res) => {
  const userId = req.user.id;
  const { oldPassword, newPassword } = req.body;
  const result = await pool.query(`SELECT * FROM users WHERE id = $1`, [userId]);
  const user = result.rows[0];
  if (!(await bcrypt.compare(oldPassword, user.password))) {
    return res.status(401).json({ error: 'Old password incorrect' });
  }
  const hashed = await bcrypt.hash(newPassword, 10);
  await pool.query(`UPDATE users SET password = $1 WHERE id = $2`, [hashed, userId]);
  res.json({ message: 'Password changed' });
};


// ✅ Fetch all users
exports.getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, full_name, email, role, is_active, created_at
      FROM users
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ✅ Toggle active status
exports.toggleAccountStatus = async (req, res) => {
  const { id } = req.params;
  const { active } = req.body;

  if (typeof active !== 'boolean') {
    return res.status(400).json({ error: 'Invalid active status' });
  }

  try {
    const result = await pool.query(
      'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id',
      [active, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: `User ${active ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    console.error('Toggle error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

