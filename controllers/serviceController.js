// File: backend/controllers/serviceController.js
const pool = require('../db');

// GET ALL SERVICES (public + protected + status filter)
exports.getAllServices = async (req, res) => {
  const { page = 1, limit = 10, search = '', status } = req.query;
  const offset = (page - 1) * limit;
  const user = req.user || null;

  try {
    const values = [limit, offset, `%${search}%`];

    let baseQuery = `
      SELECT 
        s.*, 
        u.full_name AS mover_name,
        ROUND(AVG(r.rating), 1) AS avg_rating,
        COALESCE(json_agg(DISTINCT jsonb_build_object(
          'comment', recent_r.comment,
          'rating', recent_r.rating,
          'reviewer', ru.full_name,
          'date', TO_CHAR(recent_r.created_at, 'YYYY-MM-DD')
        )) FILTER (WHERE recent_r.id IS NOT NULL), '[]') AS recent_reviews
      FROM services s
      JOIN users u ON s.mover_id = u.id
      LEFT JOIN reviews r ON s.id = r.service_id AND r.flagged IS NOT TRUE
      LEFT JOIN LATERAL (
        SELECT *
        FROM reviews
        WHERE reviews.service_id = s.id AND flagged IS NOT TRUE
        ORDER BY created_at DESC
        LIMIT 3
      ) recent_r ON true
      LEFT JOIN users ru ON recent_r.client_id = ru.id
      WHERE s.title ILIKE $3
    `;

    if (user?.role === 'admin' && status) {
      baseQuery += ` AND s.status = $4`;
      values.push(status);
    }

    if (!user || user.role !== 'admin') {
      baseQuery += ` AND s.is_active = true AND s.status = 'approved'`;
    }

    baseQuery += `
      GROUP BY s.id, u.full_name
      ORDER BY s.created_at DESC
      LIMIT $1 OFFSET $2
    `;

    const result = await pool.query(baseQuery, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching services:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET SINGLE SERVICE
exports.getServiceById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM services WHERE id = $1', [id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Service not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch service' });
  }
};

// CREATE SERVICE
exports.createService = async (req, res) => {
  const {
    title,
    description,
    category,
    coverage_area,
    is_active
  } = req.body;

  const fixedPrice = 'KES 50/km + KES 10/kg'; // Fixed price
  const mover_id = req.user.id;
  const image_url = req.file ? `/uploads/${req.file.filename}` : '';

  try {
    const result = await pool.query(
      `INSERT INTO services (
        mover_id, title, description, price_range, category,
        coverage_area, image_url, is_active, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        mover_id,
        title,
        description,
        fixedPrice,
        category,
        coverage_area,
        image_url,
        is_active ?? true,
        'pending', // default status
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Service creation error:', err);
    res.status(500).json({ error: 'Failed to create service' });
  }
};

// UPDATE SERVICE
exports.updateService = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;

  const {
    title,
    description,
    category,
    coverage_area,
    is_active,
  } = req.body;

  const fixedPrice = 'KES 50/km + KES 10/kg'; // Fixed price
  const image_url = req.file ? `/uploads/${req.file.filename}` : req.body.image_url || '';

  try {
    const service = await pool.query('SELECT * FROM services WHERE id = $1', [id]);
    if (!service.rows.length) return res.status(404).json({ error: 'Service not found' });
    if (role !== 'admin' && service.rows[0].mover_id !== userId) return res.status(403).json({ error: 'Access denied' });

    const result = await pool.query(
      `UPDATE services SET 
        title = $1, 
        description = $2, 
        price_range = $3, 
        category = $4, 
        coverage_area = $5, 
        image_url = $6, 
        is_active = $7 
      WHERE id = $8 
      RETURNING *`,
      [
        title,
        description,
        fixedPrice,
        category,
        coverage_area,
        image_url,
        is_active,
        id
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update failed:', err);
    res.status(500).json({ error: 'Failed to update service' });
  }
};

// DELETE SERVICE
exports.deleteService = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;

  try {
    const service = await pool.query('SELECT * FROM services WHERE id = $1', [id]);
    if (!service.rows.length) return res.status(404).json({ error: 'Service not found' });
    if (role !== 'admin' && service.rows[0].mover_id !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await pool.query('DELETE FROM services WHERE id = $1', [id]);
    res.json({ message: 'Service deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete service' });
  }
};

// Update service status
exports.updateServiceStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const result = await pool.query(
      'UPDATE services SET is_active = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Service not found' });
    }

    res.json({ message: 'Service status updated', service: result.rows[0] });
  } catch (err) {
    console.error('Error updating service status:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Approve a service
exports.approveService = async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query(
      'UPDATE services SET status = $1, updated_at = NOW() WHERE id = $2',
      ['approved', id]
    );
    res.status(200).json({ message: 'Service approved successfully' });
  } catch (error) {
    console.error('Error approving service:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Reject a service
exports.rejectService = async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query(
      'UPDATE services SET status = $1, updated_at = NOW() WHERE id = $2',
      ['rejected', id]
    );
    res.status(200).json({ message: 'Service rejected successfully' });
  } catch (error) {
    console.error('Error rejecting service:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

