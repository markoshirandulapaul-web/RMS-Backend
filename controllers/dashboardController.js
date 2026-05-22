// File: backend/controllers/dashboardController.js
const pool = require('../db');

exports.clientDashboard = async (req, res) => {
  const client_id = req.user.id;
  try {
    const bookings = await pool.query('SELECT COUNT(*) AS total_bookings FROM bookings WHERE client_id = $1', [client_id]);
    const cancelled = await pool.query("SELECT COUNT(*) AS cancelled FROM bookings WHERE client_id = $1 AND status = 'cancelled'", [client_id]);
    const completed = await pool.query("SELECT COUNT(*) AS completed FROM bookings WHERE client_id = $1 AND status = 'completed'", [client_id]);

    res.json({
      total_bookings: bookings.rows[0].total_bookings,
      cancelled: cancelled.rows[0].cancelled,
      completed: completed.rows[0].completed,
    });
  } catch (err) {
    res.status(500).json({ error: 'Client dashboard failed' });
  }
};

exports.moverDashboard = async (req, res) => {
  const mover_id = req.user.id;
  try {
    const upcoming = await pool.query("SELECT COUNT(*) AS upcoming FROM bookings WHERE mover_id = $1 AND status IN ('pending', 'accepted')", [mover_id]);
    const completed = await pool.query("SELECT COUNT(*) AS completed FROM bookings WHERE mover_id = $1 AND status = 'completed'", [mover_id]);
    const revenue = await pool.query("SELECT COALESCE(SUM(estimated_cost), 0) AS revenue FROM bookings WHERE mover_id = $1 AND status = 'completed'", [mover_id]);

    res.json({
      upcoming: upcoming.rows[0].upcoming,
      completed: completed.rows[0].completed,
      revenue: revenue.rows[0].revenue,
    });
  } catch (err) {
    res.status(500).json({ error: 'Mover dashboard failed' });
  }
};

exports.adminDashboard = async (req, res) => {
  try {
    const users = await pool.query('SELECT role, COUNT(*) FROM users GROUP BY role');
    const bookings = await pool.query("SELECT status, COUNT(*) FROM bookings GROUP BY status");
    const revenue = await pool.query("SELECT COALESCE(SUM(estimated_cost), 0) AS total_revenue FROM bookings WHERE status = 'completed'");

    res.json({
      users_by_role: users.rows,
      bookings_by_status: bookings.rows,
      total_revenue: revenue.rows[0].total_revenue,
    });
  } catch (err) {
    res.status(500).json({ error: 'Admin dashboard failed' });
  }
};
