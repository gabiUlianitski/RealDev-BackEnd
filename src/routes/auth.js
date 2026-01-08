const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const config = require('../../config');

const router = express.Router();

// Test endpoint
router.post('/test', (req, res) => {
  console.log('Test endpoint hit');
  res.json({ message: 'Test successful', body: req.body });
});

// Sign Up
router.post('/signup', async (req, res) => {
  try {
    const { email, password, name, company_name, phone, role } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Check if user exists
    const existingUser = await pool.query(
      'SELECT id FROM auth.users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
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
      [user.id, name || email.split('@')[0], email, company_name, phone]
    );

    // Assign role
    const userRole = role || 'investor';
    await pool.query(
      `INSERT INTO public.user_roles (user_id, role)
       VALUES ($1, $2)`,
      [user.id, userRole]
    );

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: userRole },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    // Get profile
    const profileResult = await pool.query(
      'SELECT * FROM public.profiles WHERE id = $1',
      [user.id]
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
      },
      profile: profileResult.rows[0],
      role: userRole,
      access_token: token,
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// Sign In
router.post('/signin', async (req, res) => {
  try {
    console.log('Signin request received at:', new Date().toISOString());
    console.log('Request body:', JSON.stringify(req.body));
    const { email, password } = req.body;

    if (!email || !password) {
      console.log('Missing email or password');
      return res.status(400).json({ error: 'Email and password are required' });
    }

    console.log('Querying database for user:', email);
    // Find user
    const userResult = await pool.query(
      'SELECT id, email, encrypted_password FROM auth.users WHERE email = $1',
      [email]
    );
    console.log('User query completed, found:', userResult.rows.length);

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = userResult.rows[0];

    // Verify password
    const validPassword = await bcrypt.compare(password, user.encrypted_password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Get role
    const roleResult = await pool.query(
      'SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1',
      [user.id]
    );
    const role = roleResult.rows[0]?.role || 'investor';

    // Get profile
    const profileResult = await pool.query(
      'SELECT * FROM public.profiles WHERE id = $1',
      [user.id]
    );

    // Generate JWT
    console.log('Creating JWT for user ID:', user.id, 'role:', role);
    const token = jwt.sign(
      { id: user.id, email: user.email, role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    const response = {
      user: {
        id: user.id,
        email: user.email,
      },
      profile: profileResult.rows[0],
      role,
      access_token: token,
    };
    
    console.log('Sending response for user:', user.email);
    res.json(response);
    console.log('Response sent successfully');
  } catch (error) {
    console.error('Signin error:', error);
    res.status(500).json({ error: 'Failed to sign in' });
  }
});

// Get current user
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.json({ user: null, profile: null, role: null });
    }

    const decoded = jwt.verify(token, config.jwt.secret);

    // Get profile
    const profileResult = await pool.query(
      'SELECT * FROM public.profiles WHERE id = $1',
      [decoded.id]
    );

    // Get role
    const roleResult = await pool.query(
      'SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1',
      [decoded.id]
    );

    res.json({
      user: { id: decoded.id, email: decoded.email },
      profile: profileResult.rows[0] || null,
      role: roleResult.rows[0]?.role || null,
    });
  } catch (error) {
    res.json({ user: null, profile: null, role: null });
  }
});

// Sign Out (client-side only, just acknowledge)
router.post('/signout', (req, res) => {
  res.json({ success: true });
});

module.exports = router;

