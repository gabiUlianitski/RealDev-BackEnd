const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all projects (filtered by user role)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    console.log('Fetching projects for user:', userId, 'role:', role);
    let query;
    let params = [];

    if (role === 'developer') {
      query = `SELECT * FROM projects WHERE developer_id = $1 ORDER BY created_at DESC`;
      params = [userId];
      console.log('Developer query with params:', params);
    } else if (role === 'investor') {
      // Get projects where investor has positions
      query = `
        SELECT DISTINCT p.* FROM projects p
        INNER JOIN investor_positions ip ON ip.project_id = p.id AND ip.investor_id = $1
        ORDER BY p.created_at DESC
      `;
      params = [userId];
    } else if (role === 'broker') {
      query = `
        SELECT DISTINCT p.* FROM projects p
        INNER JOIN broker_mandates bm ON bm.project_id = p.id AND bm.broker_id = $1
        ORDER BY p.created_at DESC
      `;
      params = [userId];
    } else if (role === 'admin') {
      query = `SELECT * FROM projects ORDER BY created_at DESC`;
    } else {
      return res.json([]);
    }

    const result = await pool.query(query, params);
    console.log('Projects found:', result.rows.length);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// Get single project
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM projects WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// Create project
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { role, id: userId } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Only developers can create projects' });
    }

    const {
      name, location_city, location_state, location_country,
      status, start_date, planned_end_date, total_budget_eur,
      soft_costs_eur, hard_costs_eur, contingency_eur,
      description, permit_id, kfw_program, esg_rating, is_public_to_investors
    } = req.body;

    const result = await pool.query(
      `INSERT INTO projects (
        name, location_city, location_state, location_country,
        status, developer_id, start_date, planned_end_date, total_budget_eur,
        soft_costs_eur, hard_costs_eur, contingency_eur,
        description, permit_id, kfw_program, esg_rating, is_public_to_investors
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING *`,
      [
        name, location_city, location_state, location_country || 'Germany',
        status || 'planning', userId, start_date, planned_end_date, total_budget_eur,
        soft_costs_eur, hard_costs_eur, contingency_eur,
        description, permit_id, kfw_program, esg_rating, is_public_to_investors || false
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// Update project
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { role, id: userId } = req.user;
    
    // Check ownership
    if (role !== 'admin') {
      const ownerCheck = await pool.query(
        'SELECT developer_id FROM projects WHERE id = $1',
        [id]
      );
      if (ownerCheck.rows.length === 0 || ownerCheck.rows[0].developer_id !== userId) {
        return res.status(403).json({ error: 'Not authorized to update this project' });
      }
    }

    const fields = req.body;
    const setClauses = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(fields)) {
      if (key !== 'id' && key !== 'created_at') {
        setClauses.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE projects SET ${setClauses.join(', ')}, updated_at = NOW() WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating project:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Delete project
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { role, id: userId } = req.user;
    
    // Check ownership
    if (role !== 'admin') {
      const ownerCheck = await pool.query(
        'SELECT developer_id FROM projects WHERE id = $1',
        [id]
      );
      if (ownerCheck.rows.length === 0 || ownerCheck.rows[0].developer_id !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this project' });
      }
    }

    await pool.query('DELETE FROM projects WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

module.exports = router;
