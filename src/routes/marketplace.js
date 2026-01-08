const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get my investments (for "My Projects" tab - investor)
// Uses investor_positions table (NOT project_bids)
router.get('/projects/my-investments', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(`
      SELECT 
        p.*,
        ip.invested_amount_eur as my_investment,
        ip.instrument_type,
        ip.expected_irr as expected_roi,
        ip.created_at as investment_date,
        pr.name as developer_name,
        pr.company_name
      FROM projects p
      JOIN investor_positions ip ON p.id = ip.project_id
      LEFT JOIN profiles pr ON p.developer_id = pr.id
      WHERE ip.investor_id = $1
      ORDER BY ip.created_at DESC
    `, [userId]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching my investments:', error);
    res.status(500).json({ error: 'Failed to fetch investments' });
  }
});

// Get investor portfolio (historical/completed projects)
router.get('/projects/portfolio', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(`
      SELECT 
        p.*,
        ip.invested_amount_eur as investment_amount,
        ip.instrument_type,
        ip.expected_irr,
        ip.created_at as investment_date,
        pr.name as developer_name,
        pr.company_name
      FROM projects p
      JOIN investor_positions ip ON p.id = ip.project_id
      LEFT JOIN profiles pr ON p.developer_id = pr.id
      WHERE ip.investor_id = $1 
      AND p.status IN ('completed', 'sold')
      ORDER BY p.planned_end_date DESC
    `, [userId]);
    
    // Calculate portfolio stats
    const investments = result.rows;
    const totalInvested = investments.reduce((sum, inv) => sum + parseFloat(inv.investment_amount || 0), 0);
    const totalCompleted = investments.length;
    const successfulExits = investments.filter(inv => inv.status === 'sold').length;
    const successRate = totalCompleted > 0 ? (successfulExits / totalCompleted) * 100 : 0;
    
    // Calculate average ROI (if available)
    const investmentsWithROI = investments.filter(inv => inv.expected_irr !== null);
    const avgROI = investmentsWithROI.length > 0
      ? investmentsWithROI.reduce((sum, inv) => sum + parseFloat(inv.expected_irr), 0) / investmentsWithROI.length
      : 0;

    res.json({
      investments,
      stats: {
        total_invested: totalInvested.toString(),
        total_investments: totalCompleted.toString(),
        success_rate: successRate.toFixed(2),
        avg_roi: avgROI.toFixed(2)
      }
    });
  } catch (error) {
    console.error('Error fetching portfolio:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

// Get all investors (simplified - uses profiles and user_roles only)
router.get('/investors', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    
    // Only developers and admins can see investors
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Simple query - just get users with investor role from profiles
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at
      FROM profiles p
      INNER JOIN user_roles ur ON p.id = ur.user_id AND ur.role = 'investor'
      ORDER BY p.name ASC
    `);

    // Format response
    const investors = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      company: row.company_name,
      phone: row.phone
    }));

    console.log(`Found ${investors.length} investors`);
    res.json(investors);
  } catch (error) {
    console.error('Error fetching investors:', error);
    res.status(500).json({ error: 'Failed to fetch investors' });
  }
});

// Get all brokers (simplified - uses profiles and user_roles only)
router.get('/brokers', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    
    // Only developers and admins can see brokers
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Simple query - just get users with broker role from profiles
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at
      FROM profiles p
      INNER JOIN user_roles ur ON p.id = ur.user_id AND ur.role = 'broker'
      ORDER BY p.name ASC
    `);

    // Format response
    const brokers = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      company: row.company_name,
      phone: row.phone
    }));

    console.log(`Found ${brokers.length} brokers`);
    res.json(brokers);
  } catch (error) {
    console.error('Error fetching brokers:', error);
    res.status(500).json({ error: 'Failed to fetch brokers' });
  }
});

// Get all developers (for investors)
router.get('/developers', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    
    // Only investors and admins can see developers
    if (role !== 'investor' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Simple query - just get users with developer role from profiles
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at
      FROM profiles p
      INNER JOIN user_roles ur ON p.id = ur.user_id AND ur.role = 'developer'
      ORDER BY p.name ASC
    `);

    const developers = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      company: row.company_name,
      phone: row.phone
    }));

    console.log(`Found ${developers.length} developers`);
    res.json(developers);
  } catch (error) {
    console.error('Error fetching developers:', error);
    res.status(500).json({ error: 'Failed to fetch developers' });
  }
});

// ==================== MESSAGES (THREADED) ====================

// Get message threads for current user (grouped conversations)
router.get('/messages', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('Fetching messages for user:', userId);

    // Simpler query - group by thread_id or id if thread_id is null
    const result = await pool.query(`
      SELECT 
        COALESCE(m.thread_id, m.id) as thread_id,
        MIN(m.subject) as subject,
        COUNT(*) as message_count,
        MAX(m.created_at) as last_message_at,
        SUM(CASE WHEN m.recipient_id = $1 AND m.is_read = false THEN 1 ELSE 0 END) as unread_count
      FROM messages m
      WHERE m.recipient_id = $1 OR m.sender_id = $1
      GROUP BY COALESCE(m.thread_id, m.id)
      ORDER BY last_message_at DESC
    `, [userId]);

    console.log('Found threads:', result.rows.length);

    // For each thread, get the last message details
    const threads = await Promise.all(result.rows.map(async (row) => {
      // Get the last message in this thread
      const lastMsgResult = await pool.query(`
        SELECT 
          m.message,
          m.sender_id,
          p.name as sender_name,
          p.email as sender_email,
          ur.role as sender_role
        FROM messages m
        LEFT JOIN profiles p ON m.sender_id = p.id
        LEFT JOIN user_roles ur ON m.sender_id = ur.user_id
        WHERE COALESCE(m.thread_id, m.id) = $1
        ORDER BY m.created_at DESC
        LIMIT 1
      `, [row.thread_id]);

      const lastMsg = lastMsgResult.rows[0] || {};

      return {
        thread_id: row.thread_id,
        subject: (row.subject || '').replace(/^Re:\s*/i, ''),
        message_count: parseInt(row.message_count) || 0,
        unread_count: parseInt(row.unread_count) || 0,
        last_message_at: row.last_message_at,
        last_message: lastMsg.message || '',
        last_sender: {
          id: lastMsg.sender_id,
          name: lastMsg.sender_name || 'Unknown',
          email: lastMsg.sender_email || '',
          role: lastMsg.sender_role || ''
        }
      };
    }));

    res.json(threads);
  } catch (error) {
    console.error('Error fetching message threads:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Get all messages in a thread
router.get('/messages/thread/:threadId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const threadId = req.params.threadId;

    const result = await pool.query(`
      SELECT 
        m.id,
        m.sender_id,
        m.recipient_id,
        m.subject,
        m.message,
        m.is_read,
        m.created_at,
        m.thread_id,
        m.parent_id,
        p.name as sender_name,
        p.email as sender_email,
        ur.role as sender_role,
        CASE WHEN m.sender_id = $1 THEN true ELSE false END as is_own_message
      FROM messages m
      LEFT JOIN profiles p ON m.sender_id = p.id
      LEFT JOIN user_roles ur ON m.sender_id = ur.user_id
      WHERE COALESCE(m.thread_id, m.id) = $2
        AND (m.recipient_id = $1 OR m.sender_id = $1)
      ORDER BY m.created_at ASC
    `, [userId, threadId]);

    // Mark all unread messages in this thread as read
    await pool.query(`
      UPDATE messages 
      SET is_read = true, updated_at = NOW()
      WHERE COALESCE(thread_id, id) = $1 AND recipient_id = $2 AND is_read = false
    `, [threadId, userId]);

    const messages = result.rows.map(row => ({
      id: row.id,
      sender_id: row.sender_id,
      recipient_id: row.recipient_id,
      subject: row.subject,
      message: row.message,
      is_read: row.is_read,
      created_at: row.created_at,
      thread_id: row.thread_id,
      parent_id: row.parent_id,
      is_own_message: row.is_own_message,
      sender: {
        name: row.sender_name,
        email: row.sender_email,
        role: row.sender_role
      }
    }));

    res.json(messages);
  } catch (error) {
    console.error('Error fetching thread messages:', error);
    res.status(500).json({ error: 'Failed to fetch thread' });
  }
});

// Send a message (supports threading)
router.post('/messages', authenticateToken, async (req, res) => {
  try {
    const senderId = req.user.id;
    const { recipient_id, subject, message, thread_id, parent_id } = req.body;

    if (!recipient_id || !subject || !message) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // If this is a reply, use the existing thread_id, otherwise create new thread
    let finalThreadId = thread_id || null;
    
    const result = await pool.query(`
      INSERT INTO messages (sender_id, recipient_id, subject, message, is_read, thread_id, parent_id, created_at, updated_at)
      VALUES ($1, $2, $3, $4, false, $5, $6, NOW(), NOW())
      RETURNING *
    `, [senderId, recipient_id, subject, message, finalThreadId, parent_id || null]);

    const newMessage = result.rows[0];

    // If no thread_id was provided, set this message's thread_id to its own id
    if (!finalThreadId) {
      await pool.query(`
        UPDATE messages SET thread_id = id WHERE id = $1
      `, [newMessage.id]);
      newMessage.thread_id = newMessage.id;
    }

    res.status(201).json(newMessage);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Mark message as read
router.put('/messages/:id/read', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const messageId = req.params.id;

    const result = await pool.query(`
      UPDATE messages 
      SET is_read = true, updated_at = NOW()
      WHERE id = $1 AND recipient_id = $2
      RETURNING *
    `, [messageId, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error marking message as read:', error);
    res.status(500).json({ error: 'Failed to update message' });
  }
});

// ==================== SHARE PROJECT ====================

// Share a project with a user
router.post('/share-project', authenticateToken, async (req, res) => {
  try {
    const senderId = req.user.id;
    const { recipient_id, project_id, note } = req.body;

    if (!recipient_id || !project_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get project name
    const projectResult = await pool.query('SELECT name FROM projects WHERE id = $1', [project_id]);
    const projectName = projectResult.rows[0]?.name || 'Unknown Project';

    // Create a message with the project share
    const subject = `Project Shared: ${projectName}`;
    const message = note 
      ? `I'd like to share this project with you:\n\n${projectName}\n\nNote: ${note}`
      : `I'd like to share this project with you:\n\n${projectName}`;

    const result = await pool.query(`
      INSERT INTO messages (sender_id, recipient_id, subject, message, is_read, created_at, updated_at)
      VALUES ($1, $2, $3, $4, false, NOW(), NOW())
      RETURNING *
    `, [senderId, recipient_id, subject, message]);

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error sharing project:', error);
    res.status(500).json({ error: 'Failed to share project' });
  }
});

// Notifications endpoints (stub - returns empty for now)
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    // Return empty array for now - notifications feature not implemented
    res.json([]);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

router.get('/notifications/unread-count', authenticateToken, async (req, res) => {
  try {
    // Return zero for now - notifications feature not implemented
    res.json({ count: 0 });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
});

module.exports = router;
