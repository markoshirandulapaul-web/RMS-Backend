// File: backend/controllers/contactController.js 
const pool = require('../db'); 
const { sendEmail } = require('../utils/notification');

exports.submitContact = async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required' });
    }

    // Try sending the email first
    try {
      await sendEmail(
        process.env.EMAIL_USER,
        `New Contact Message from ${name}`,
        `<p><strong>Subject:</strong> ${subject || 'No subject'}</p>
         <p><strong>Email:</strong> ${email}</p>
         <p><strong>Phone:</strong> ${phone || 'N/A'}</p>
         <p><strong>Message:</strong><br/>${message}</p>`
      );
    } catch (emailError) {
      console.error("❌ Email failed:", emailError);
      return res.status(500).json({ error: 'Failed to deliver message. Please try again later.' });
    }

    // Save to DB ONLY if email succeeds
    
    const result = await pool.query(
      `INSERT INTO contacts (name, email, phone, subject, message, status) 
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
      [name, email, phone, subject, message]
    );

    res.status(201).json({ message: 'Message submitted successfully', data: result.rows[0] });
  } catch (error) {
    console.error('Error submitting contact message:', error);
    res.status(500).json({ error: 'Server error, try again later' });
  }
};

exports.getAllContacts = async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM contacts ORDER BY created_at DESC`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching contacts:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateContactStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const result = await pool.query(
      `UPDATE contacts SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Contact not found" });
    }

    res.json({ message: "Status updated", data: result.rows[0] });
  } catch (error) {
    console.error("Error updating status:", error);
    res.status(500).json({ error: "Server error" });
  }
};
