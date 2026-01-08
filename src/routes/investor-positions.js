const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get investor positions for current user (from investor_positions table)
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    
    if (role !== 'investor' && role !== 'admin') {
      return res.json([]);
    }

    const result = await pool.query(
      `SELECT 
        ip.id,
        ip.investor_id,
        ip.project_id,
        ip.invested_amount_eur,
        ip.instrument_type,
        ip.expected_irr,
        p.planned_end_date as expected_exit_date,
        ip.created_at,
        ip.updated_at,
        p.name as project_name, 
        p.location_city, 
        p.status as project_status,
        (SELECT schedule_status FROM project_updates WHERE project_id = p.id ORDER BY update_date DESC LIMIT 1) as latest_schedule_status,
        (SELECT budget_status FROM project_updates WHERE project_id = p.id ORDER BY update_date DESC LIMIT 1) as latest_budget_status,
        (SELECT update_date FROM project_updates WHERE project_id = p.id ORDER BY update_date DESC LIMIT 1) as last_update_date
       FROM investor_positions ip
       INNER JOIN projects p ON ip.project_id = p.id
       WHERE ip.investor_id = $1
       ORDER BY ip.created_at DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching investor positions:', error);
    res.status(500).json({ error: 'Failed to fetch investor positions' });
  }
});

// Get all investors in developer's projects
router.get('/my-projects', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.json([]);
    }

    // Get all investor positions for projects owned by this developer
    const result = await pool.query(
      `SELECT 
        ip.id,
        ip.investor_id,
        ip.project_id,
        ip.invested_amount_eur,
        ip.instrument_type,
        ip.expected_irr,
        ip.created_at,
        pr.name as investor_name, 
        pr.email as investor_email,
        pr.company_name as investor_company,
        p.name as project_name
       FROM investor_positions ip
       INNER JOIN profiles pr ON ip.investor_id = pr.id
       INNER JOIN projects p ON ip.project_id = p.id
       WHERE p.developer_id = $1
       ORDER BY ip.invested_amount_eur DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching project investors:', error);
    res.status(500).json({ error: 'Failed to fetch project investors' });
  }
});

// Get investor positions for a project (for developers)
router.get('/project/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const result = await pool.query(
      `SELECT 
        ip.id,
        ip.investor_id,
        ip.project_id,
        ip.invested_amount_eur,
        ip.instrument_type,
        ip.expected_irr,
        ip.created_at,
        pr.name as investor_name, 
        pr.company_name
       FROM investor_positions ip
       INNER JOIN profiles pr ON ip.investor_id = pr.id
       WHERE ip.project_id = $1
       ORDER BY ip.invested_amount_eur DESC`,
      [projectId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching investor positions:', error);
    res.status(500).json({ error: 'Failed to fetch investor positions' });
  }
});

module.exports = router;
