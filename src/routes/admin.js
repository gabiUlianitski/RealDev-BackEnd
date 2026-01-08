const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Middleware to check admin role
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// Get all users (admin only)
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at,
        ur.role
      FROM profiles p
      LEFT JOIN user_roles ur ON p.id = ur.user_id
      ORDER BY p.created_at DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user by ID (admin only)
router.get('/users/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at,
        ur.role
      FROM profiles p
      LEFT JOIN user_roles ur ON p.id = ur.user_id
      WHERE p.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Create new user (admin only)
router.post('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { email, password, name, company_name, phone, role } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (!['developer', 'investor', 'broker', 'construction', 'tenant', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // Check if user exists
    const existingUser = await pool.query(
      'SELECT id FROM auth.users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const userResult = await pool.query(
      `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
       VALUES ($1, $2, $3)
       RETURNING id, email`,
      [email, hashedPassword, JSON.stringify({ name, company_name, phone, role })]
    );

    const user = userResult.rows[0];

    // Create profile
    await pool.query(
      `INSERT INTO public.profiles (id, name, email, company_name, phone)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, name || email.split('@')[0], email, company_name || null, phone || null]
    );

    // Assign role
    await pool.query(
      `INSERT INTO public.user_roles (user_id, role)
       VALUES ($1, $2)`,
      [user.id, role]
    );

    // Get created user
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at,
        ur.role
      FROM profiles p
      LEFT JOIN user_roles ur ON p.id = ur.user_id
      WHERE p.id = $1
    `, [user.id]);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Update user (admin only)
router.put('/users/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { email, password, name, company_name, phone, role } = req.body;

    // Check if user exists
    const userCheck = await pool.query(
      'SELECT id FROM auth.users WHERE id = $1',
      [id]
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update email if provided
    if (email) {
      // Check if email is already taken by another user
      const emailCheck = await pool.query(
        'SELECT id FROM auth.users WHERE email = $1 AND id != $2',
        [email, id]
      );

      if (emailCheck.rows.length > 0) {
        return res.status(400).json({ error: 'Email already in use' });
      }

      await pool.query(
        'UPDATE auth.users SET email = $1 WHERE id = $2',
        [email, id]
      );
    }

    // Update password if provided
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE auth.users SET encrypted_password = $1 WHERE id = $2',
        [hashedPassword, id]
      );
    }

    // Update profile
    const updateFields = [];
    const updateValues = [];
    let paramCount = 1;

    if (name !== undefined) {
      updateFields.push(`name = $${paramCount++}`);
      updateValues.push(name);
    }
    if (company_name !== undefined) {
      updateFields.push(`company_name = $${paramCount++}`);
      updateValues.push(company_name);
    }
    if (phone !== undefined) {
      updateFields.push(`phone = $${paramCount++}`);
      updateValues.push(phone);
    }
    if (email !== undefined) {
      updateFields.push(`email = $${paramCount++}`);
      updateValues.push(email);
    }

    if (updateFields.length > 0) {
      updateValues.push(id);
      await pool.query(
        `UPDATE public.profiles SET ${updateFields.join(', ')} WHERE id = $${paramCount}`,
        updateValues
      );
    }

    // Update role if provided
    if (role) {
      if (!['developer', 'investor', 'broker', 'construction', 'tenant', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Check if user_roles entry exists
      const roleCheck = await pool.query(
        'SELECT user_id FROM user_roles WHERE user_id = $1',
        [id]
      );

      if (roleCheck.rows.length > 0) {
        // Update existing role
        try {
          await pool.query(
            `UPDATE user_roles SET role = $1 WHERE user_id = $2`,
            [role, id]
          );
        } catch (error) {
          console.error('Error updating user role:', error);
          throw error;
        }
      } else {
        // Insert new role if it doesn't exist
        try {
          await pool.query(
            `INSERT INTO user_roles (user_id, role) VALUES ($1, $2)`,
            [id, role]
          );
        } catch (error) {
          console.error('Error inserting user role:', error);
          throw error;
        }
      }
    }

    // Get updated user
    const result = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.email,
        p.company_name,
        p.phone,
        p.created_at,
        ur.role
      FROM profiles p
      LEFT JOIN user_roles ur ON p.id = ur.user_id
      WHERE p.id = $1
    `, [id]);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Update user role (admin only)
router.put('/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['developer', 'investor', 'broker', 'construction', 'tenant', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    await pool.query(`
      UPDATE user_roles SET role = $1 WHERE user_id = $2
    `, [role, id]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating user role:', error);
    res.status(500).json({ error: 'Failed to update user role' });
  }
});

// Get all projects (admin only)
router.get('/projects', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        p.*,
        pr.name as developer_name,
        pr.email as developer_email
      FROM projects p
      LEFT JOIN profiles pr ON p.developer_id = pr.id
      ORDER BY p.created_at DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

module.exports = router;
