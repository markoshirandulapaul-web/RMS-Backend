// File: backend/controllers/reviewController.js
const pool = require('../db');

exports.submitReview = async (req, res) => {
  const client_id = req.user.id;
  const { booking_id, mover_id, service_id, rating, comment } = req.body;
  try {
    if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    const result = await pool.query(
      `INSERT INTO reviews (booking_id, client_id, mover_id, service_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [booking_id, client_id, mover_id, service_id, rating, comment]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error submitting review:', err);
    res.status(500).json({ error: 'Review submission failed' });
  }
};

exports.getMoverReviews = async (req, res) => {
  let moverId = parseInt(req.params.moverId);
  if (isNaN(moverId)) return res.status(400).json({ error: 'Invalid mover ID' });

  try {
    const reviewsResult = await pool.query(
      'SELECT * FROM reviews WHERE mover_id = $1 AND flagged IS NOT TRUE ORDER BY created_at DESC',
      [moverId]
    );

    const avgResult = await pool.query(
      'SELECT ROUND(AVG(rating), 1) AS avg_rating FROM reviews WHERE mover_id = $1 AND flagged IS NOT TRUE',
      [moverId]
    );

    const avgRating = avgResult.rows[0].avg_rating || 0;

    res.status(200).json({
      reviews: reviewsResult.rows,
      average_rating: avgRating
    });
  } catch (err) {
    console.error('🔥 getMoverReviews error:', err);
    res.status(500).json({ error: 'Failed to fetch mover reviews' });
  }
};

exports.getServiceReviews = async (req, res) => {
  const { serviceId } = req.params;
  try {
    const reviews = await pool.query('SELECT * FROM reviews WHERE service_id = $1 AND flagged IS NOT TRUE', [serviceId]);
    res.json(reviews.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch service reviews' });
  }
};

exports.toggleFlagReview = async (req, res) => {
  const { id } = req.params;
  const { flagged } = req.body; // expects true or false

  try {
    const result = await pool.query(
      'UPDATE reviews SET flagged = $1 WHERE id = $2 RETURNING *',
      [flagged, id]
    );
    res.json({ message: `Review ${flagged ? 'flagged' : 'unflagged'}`, review: result.rows[0] });
  } catch (err) {
    console.error('Toggle flag error:', err);
    res.status(500).json({ error: 'Failed to update flag status' });
  }
};

// controllers/reviewController.js
exports.getAllReviews = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, u.full_name AS client_name 
      FROM reviews r 
      LEFT JOIN users u ON r.client_id = u.id
      ORDER BY r.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching all reviews:', err);
    res.status(500).json({ error: 'Failed to fetch all reviews' });
  }
};