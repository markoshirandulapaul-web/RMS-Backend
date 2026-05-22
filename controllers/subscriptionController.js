const pool = require('../db');
const { Parser } = require('json2csv'); // ✅ import Parser

// CREATE SUBSCRIPTION (public)
exports.createSubscription = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO subscriptions (email)
       VALUES ($1)
       ON CONFLICT (email) DO NOTHING
       RETURNING *`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(200).json({ message: 'Already subscribed!' });
    }

    res.status(201).json({
      message: 'Subscribed successfully!',
      subscription: result.rows[0],
    });
  } catch (err) {
    console.error('Subscription creation error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET ALL SUBSCRIPTIONS (admin only)
exports.getAllSubscriptions = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM subscriptions ORDER BY created_at DESC'
    );
    res.json(result.rows); // ✅ make sure this returns an array
  } catch (err) {
    console.error('Error fetching subscriptions:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.exportSubscriptions = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, created_at FROM subscriptions ORDER BY created_at DESC'
    );

    const { Parser } = require('json2csv');
    const fields = ['id', 'email', 'created_at'];
    const parser = new Parser({ fields });
    const csv = parser.parse(result.rows);

    res.header('Content-Type', 'text/csv');
    res.attachment('subscriptions.csv'); // this triggers download
    res.send(csv);
  } catch (err) {
    console.error('Export subscriptions error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};

// DELETE SUBSCRIPTION (admin only)
exports.deleteSubscription = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM subscriptions WHERE id = $1 RETURNING *', [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    res.json({ message: 'Subscription deleted successfully', subscription: result.rows[0] });
  } catch (err) {
    console.error('Delete subscription error:', err);
    res.status(500).json({ error: 'Server error' });
  }
};
