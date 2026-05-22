// File: backend/controllers/bookingController.js 
const fs = require('fs');
const path = require('path');
const { sendEmail } = require('../utils/notification'); // ✅ Only import sendEmail
const pool = require('../db');

exports.createBooking = async (req, res) => {
  const {
    service_id,
    origin,
    destination,
    scheduled_date,
    scheduled_time,
    estimated_cost,
    distance_km,
    inventory = [],
  } = req.body;

  const client_id = req.user.id;

  try {
    const parsedInventory = typeof inventory === 'string' ? JSON.parse(inventory) : inventory;

    const service = await pool.query('SELECT mover_id FROM services WHERE id = $1', [service_id]);
    if (!service.rows.length) return res.status(404).json({ error: 'Service not found' });

    const mover_id = service.rows[0].mover_id;

    const bookingResult = await pool.query(
      `INSERT INTO bookings 
        (client_id, mover_id, service_id, origin, destination, distance_km, estimated_cost, scheduled_date, scheduled_time, status)
       VALUES 
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Pending')
       RETURNING id`,
      [client_id, mover_id, service_id, origin, destination, distance_km, estimated_cost, scheduled_date, scheduled_time]
    );

    const bookingId = bookingResult.rows[0].id;

    for (const item of parsedInventory) {
      const { item_name, quantity, weight_kg } = item;
      await pool.query(
        `INSERT INTO inventories (booking_id, item_name, quantity, weight_kg)
         VALUES ($1, $2, $3, $4)`,
        [bookingId, item_name, quantity, weight_kg]
      );
    }

    if (req.files && req.files.length > 0) {
      for (const file of req.files.slice(0, 3)) {
        const imagePath = file.path;
        await pool.query(
          `INSERT INTO booking_images (booking_id, image_url) VALUES ($1, $2)`,
          [bookingId, imagePath]
        );
      }
    }

    const clientResult = await pool.query('SELECT email FROM users WHERE id = $1', [client_id]);
    const client = clientResult.rows[0];

    const moverResult = await pool.query('SELECT email FROM users WHERE id = $1', [mover_id]);
    const mover = moverResult.rows[0];

    const message = `
      A new booking has been made for Service ID: ${service_id}<br>
      From: ${origin}<br>
      To: ${destination}<br>
      Date: ${scheduled_date} at ${scheduled_time}<br>
      Estimated Cost: KES ${estimated_cost}
    `;

    // ✅ Email notifications only
    if (client.email) {
      await sendEmail(client.email, 'Booking Confirmation', message);
    }

    if (mover.email) {
      await sendEmail(mover.email, 'New Booking Assigned', message);
    }

    res.status(201).json({ message: 'Booking created successfully and email notifications sent', bookingId });
  } catch (err) {
    console.error('Error creating booking:', err);
    res.status(500).json({ error: 'Booking failed' });
  }
};

exports.getClientBookings = async (req, res) => {
  const client_id = req.user.id;
  const result = await pool.query(
    'SELECT * FROM bookings WHERE client_id = $1 ORDER BY created_at DESC',
    [client_id]
  );
  res.json(result.rows);
};

exports.cancelBooking = async (req, res) => {
  const client_id = req.user.id;
  const { id } = req.params;

  try {
    const result = await pool.query(
      'UPDATE bookings SET status = $1 WHERE id = $2 AND client_id = $3 RETURNING *',
      ['cancelled', id, client_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Booking not found or not yours' });
    }

    const booking = result.rows[0];

    // Fetch client and mover email addresses
    const clientResult = await pool.query('SELECT email FROM users WHERE id = $1', [client_id]);
    const moverResult = await pool.query('SELECT email FROM users WHERE id = $1', [booking.mover_id]);

    const clientEmail = clientResult.rows[0]?.email;
    const moverEmail = moverResult.rows[0]?.email;

    const message = `
      Booking ID: ${booking.id} has been cancelled.<br>
      Origin: ${booking.origin}<br>
      Destination: ${booking.destination}<br>
      Scheduled Date: ${booking.scheduled_date}<br>
      Scheduled Time: ${booking.scheduled_time}<br>
      Status: Cancelled
    `;

    if (clientEmail) {
      await sendEmail(clientEmail, 'Your Booking Has Been Cancelled', message);
    }

    if (moverEmail) {
      await sendEmail(moverEmail, 'A Booking Has Been Cancelled', message);
    }

    res.json({ message: 'Booking cancelled and notifications sent.' });
  } catch (err) {
    console.error('Error cancelling booking:', err);
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
};


exports.getMoverBookings = async (req, res) => {
  const mover_id = req.user.id;
  const result = await pool.query(
    'SELECT * FROM bookings WHERE mover_id = $1 ORDER BY created_at DESC',
    [mover_id]
  );
  res.json(result.rows);
};

exports.updateBookingStatus = async (req, res) => {
  const mover_id = req.user.id;
  const { id } = req.params;
  const { status } = req.body; // 'accepted', 'rejected', 'in_transit', 'completed'

  if (!['accepted', 'rejected', 'in_transit', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const result = await pool.query(
      'UPDATE bookings SET status = $1 WHERE id = $2 AND mover_id = $3 RETURNING *',
      [status, id, mover_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Booking not found or not yours' });
    }

    const booking = result.rows[0];

    // Fetch client and mover email
    const [clientRes, moverRes] = await Promise.all([
      pool.query('SELECT email FROM users WHERE id = $1', [booking.client_id]),
      pool.query('SELECT email FROM users WHERE id = $1', [mover_id])
    ]);

    const clientEmail = clientRes.rows[0]?.email;
    const moverEmail = moverRes.rows[0]?.email;

    let subject = '';
    let message = '';

    switch (status) {
      case 'accepted':
        subject = 'Your Booking Has Been Accepted';
        message = `
          Your booking from <b>${booking.origin}</b> to <b>${booking.destination}</b> on <b>${booking.scheduled_date}</b> at <b>${booking.scheduled_time}</b>
          has been <b>accepted</b> by the mover.<br><br>
          You can now track its progress.`;
        break;
      case 'rejected':
        subject = 'Booking Rejected – Please Rebook';
        message = `
          Unfortunately, your booking from <b>${booking.origin}</b> to <b>${booking.destination}</b> scheduled on <b>${booking.scheduled_date}</b> at <b>${booking.scheduled_time}</b> 
          was <b>rejected</b> by the mover.<br><br>
          Please try booking another service.`;
        break;
      case 'in_transit':
        subject = 'Your Booking is In Transit';
        message = `Your booking is now <b>in transit</b>. The mover is on the way.`;
        break;
      case 'completed':
        subject = 'Your Booking is Complete';
        message = `Your booking has been <b>completed</b>. Thank you for using our service.`;
        break;
    }

    if (clientEmail) await sendEmail(clientEmail, subject, message);
    if (moverEmail) await sendEmail(moverEmail, `Booking marked as ${status}`, `Status updated to ${status} for Booking ID: ${id}`);

    res.json({ message: `Booking updated to ${status} and notifications sent.` });
  } catch (err) {
    console.error('Error updating booking status:', err);
    res.status(500).json({ error: 'Failed to update booking status' });
  }
};


exports.getAllBookings = async (req, res) => {
  const result = await pool.query('SELECT * FROM bookings ORDER BY created_at DESC');
  res.json(result.rows);
};

exports.markAsReviewed = async (req, res) => {
  const client_id = req.user.id;
  const { id } = req.params;

  try {
    const result = await pool.query(
      'UPDATE bookings SET reviewed = TRUE WHERE id = $1 AND client_id = $2 RETURNING *',
      [id, client_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Booking not found or not yours' });
    }

    res.json({ message: 'Booking marked as reviewed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to mark as reviewed' });
  }
};

exports.getAllBookingsWithDetails = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
         b.id AS booking_id,
         b.origin,
         b.destination,
         b.distance_km,
         b.estimated_cost,
         b.scheduled_date,
         b.scheduled_time,
         b.status,
         b.created_at,

         -- CLIENT INFO
         u.id AS client_id,
         u.full_name AS client_name,
         u.email AS client_email,
         u.phone AS client_phone,

         -- SERVICE INFO
         s.id AS service_id,
         s.title AS service_title,
         s.description AS service_description,

         -- MOVER (PROVIDER) INFO
         mover.id AS mover_id,
         mover.full_name AS mover_name,
         mover.email AS mover_email,

         -- INVENTORY
         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', i.id,
               'item_name', i.item_name,
               'quantity', i.quantity,
               'weight_kg', i.weight_kg
             )
           ) FILTER (WHERE i.id IS NOT NULL), '[]'
         ) AS inventory_items,

         -- IMAGES
         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', bi.id,
               'image_url', bi.image_url
             )
           ) FILTER (WHERE bi.id IS NOT NULL), '[]'
         ) AS booking_images

       FROM bookings b
       JOIN users u ON u.id = b.client_id
       JOIN services s ON s.id = b.service_id
       JOIN users mover ON mover.id = s.mover_id
       LEFT JOIN inventories i ON i.booking_id = b.id
       LEFT JOIN booking_images bi ON bi.booking_id = b.id

       GROUP BY b.id, u.id, s.id, mover.id
       ORDER BY b.created_at DESC`
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching all booking details:', err);
    res.status(500).json({ error: 'Failed to fetch booking details' });
  }
};

exports.getMoverBookingsWithDetails = async (req, res) => {
  const mover_id = req.user.id;

  try {
    const result = await pool.query(
      `SELECT 
         b.id AS booking_id,
         b.origin,
         b.destination,
         b.distance_km,
         b.estimated_cost,
         b.scheduled_date,
         b.scheduled_time,
         b.status,
         b.created_at,

         u.id AS client_id,
         u.full_name AS client_name,
         u.email AS client_email,
         u.phone AS client_phone,

         s.id AS service_id,
         s.title AS service_title,
         s.description AS service_description,

         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', i.id,
               'item_name', i.item_name,
               'quantity', i.quantity,
               'weight_kg', i.weight_kg
             )
           ) FILTER (WHERE i.id IS NOT NULL), '[]'
         ) AS inventory_items,

         COALESCE(
           json_agg(
             DISTINCT jsonb_build_object(
               'id', bi.id,
               'image_url', bi.image_url
             )
           ) FILTER (WHERE bi.id IS NOT NULL), '[]'
         ) AS booking_images

       FROM bookings b
       JOIN users u ON u.id = b.client_id
       JOIN services s ON s.id = b.service_id
       LEFT JOIN inventories i ON i.booking_id = b.id
       LEFT JOIN booking_images bi ON bi.booking_id = b.id
       
       WHERE b.mover_id = $1
       GROUP BY b.id, u.id, s.id
       ORDER BY b.created_at DESC`,
      [mover_id]
    );

    res.json({ bookings: result.rows }); // ✅ Fixed here
  } catch (err) {
    console.error('Error fetching mover booking details:', err);
    res.status(500).json({ error: 'Failed to fetch booking details' });
  }
};

// GET /api/bookings/client/detailed
exports.getClientBookingsWithDetails = async (req, res) => {
  try {
    const clientId = req.user.id;

    const bookings = await pool.query(
      `SELECT 
        b.id AS booking_id, b.origin, b.destination, b.scheduled_date, b.scheduled_time,
        b.estimated_cost, b.status,
        u.full_name AS mover_name, u.email AS mover_email, u.phone AS mover_phone
      FROM bookings b
      LEFT JOIN users u ON b.mover_id = u.id
      WHERE b.client_id = $1
      ORDER BY b.created_at DESC`,
      [clientId]
    );

    const fullBookings = await Promise.all(
      bookings.rows.map(async (booking) => {
        const inventoryRes = await pool.query(
          `SELECT id, item_name, quantity, weight_kg 
           FROM inventories 
           WHERE booking_id = $1`,
          [booking.booking_id]
        );

        const imageRes = await pool.query(
          `SELECT id, image_url 
           FROM booking_images 
           WHERE booking_id = $1`,
          [booking.booking_id]
        );

        return {
          ...booking,
          inventory_items: inventoryRes.rows,
          booking_images: imageRes.rows,
        };
      })
    );

    res.json({ bookings: fullBookings });
  } catch (error) {
    console.error('Error fetching client detailed bookings:', error);
    res.status(500).json({ error: 'Failed to fetch client detailed bookings' });
  }
};
