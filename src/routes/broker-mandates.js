const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get broker mandates for current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    
    if (role !== 'broker' && role !== 'admin') {
      return res.json([]);
    }

    const result = await pool.query(
      `SELECT bm.*, p.name as project_name, p.location_city, p.status as project_status,
              (SELECT COUNT(*) FROM units WHERE project_id = p.id) as total_units,
              (SELECT COUNT(*) FROM units WHERE project_id = p.id AND status = 'sold') as sold_units,
              (SELECT COALESCE(SUM(list_price_eur), 0) FROM units WHERE project_id = p.id AND status = 'sold') as sold_revenue,
              (SELECT COALESCE(SUM(list_price_eur), 0) FROM units WHERE project_id = p.id) as total_revenue
       FROM broker_mandates bm
       INNER JOIN projects p ON bm.project_id = p.id
       WHERE bm.broker_id = $1
       ORDER BY bm.start_date DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching broker mandates:', error);
    res.status(500).json({ error: 'Failed to fetch broker mandates' });
  }
});

// Get brokers working on developer's projects (for developers)
router.get('/my-projects', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.json([]);
    }

    // Get all broker mandates for projects owned by this developer
    const result = await pool.query(
      `SELECT bm.*, 
              pr.name as broker_name, 
              pr.email as broker_email,
              pr.company_name as broker_company,
              p.name as project_name,
              (SELECT COUNT(*) FROM units WHERE project_id = p.id) as total_units,
              (SELECT COUNT(*) FROM units WHERE project_id = p.id AND status = 'sold') as sold_units,
              (SELECT COALESCE(SUM(list_price_eur), 0) FROM units WHERE project_id = p.id AND status = 'sold') as sold_revenue
       FROM broker_mandates bm
       INNER JOIN projects p ON bm.project_id = p.id
       INNER JOIN profiles pr ON bm.broker_id = pr.id
       WHERE p.developer_id = $1
       ORDER BY bm.start_date DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching project brokers:', error);
    res.status(500).json({ error: 'Failed to fetch project brokers' });
  }
});

// Get broker mandates for a project
router.get('/project/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const result = await pool.query(
      `SELECT bm.*, pr.name as broker_name, pr.company_name
       FROM broker_mandates bm
       INNER JOIN profiles pr ON bm.broker_id = pr.id
       WHERE bm.project_id = $1
       ORDER BY bm.start_date DESC`,
      [projectId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching broker mandates:', error);
    res.status(500).json({ error: 'Failed to fetch broker mandates' });
  }
});

// Create broker mandate
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const {
      project_id, broker_id, scope, commission_structure,
      start_date, end_date, is_exclusive
    } = req.body;

    const result = await pool.query(
      `INSERT INTO broker_mandates (
        project_id, broker_id, scope, commission_structure,
        start_date, end_date, is_exclusive
      ) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [project_id, broker_id, scope, commission_structure, start_date || new Date(), end_date, is_exclusive || false]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating broker mandate:', error);
    res.status(500).json({ error: 'Failed to create broker mandate' });
  }
});

// Delete broker mandate
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM broker_mandates WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting broker mandate:', error);
    res.status(500).json({ error: 'Failed to delete broker mandate' });
  }
});

module.exports = router;
