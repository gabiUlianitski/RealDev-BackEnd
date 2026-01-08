const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all capital stack entries for a project
router.get('/project/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { id: userId, role } = req.user;

    // Check if user has access to this project
    const projectCheck = await pool.query(
      `SELECT developer_id FROM projects WHERE id = $1`,
      [projectId]
    );

    if (projectCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const project = projectCheck.rows[0];

    // Developers and admins can see their own projects
    // Investors can see projects they've invested in
    // Brokers can see projects they have mandates for
    if (role === 'developer' && project.developer_id !== userId && role !== 'admin') {
      // Check if investor has position
      const investorCheck = await pool.query(
        `SELECT 1 FROM investor_positions WHERE project_id = $1 AND investor_id = $2`,
        [projectId, userId]
      );
      // Check if broker has mandate
      const brokerCheck = await pool.query(
        `SELECT 1 FROM broker_mandates WHERE project_id = $1 AND broker_id = $2`,
        [projectId, userId]
      );

      if (investorCheck.rows.length === 0 && brokerCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Not authorized to view this project' });
      }
    }

    const result = await pool.query(
      `SELECT * FROM project_capital_stack 
       WHERE project_id = $1 
       ORDER BY created_at DESC`,
      [projectId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching project capital stack:', error);
    res.status(500).json({ error: 'Failed to fetch project capital stack' });
  }
});

// Create a new capital stack entry
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const {
      project_id,
      type,
      provider_name,
      committed_amount_eur,
      drawn_amount_eur,
      interest_rate,
      maturity_date,
      notes
    } = req.body;

    // Verify project ownership
    if (role !== 'admin') {
      const projectCheck = await pool.query(
        `SELECT developer_id FROM projects WHERE id = $1`,
        [project_id]
      );

      if (projectCheck.rows.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }

      if (projectCheck.rows[0].developer_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized to modify this project' });
      }
    }

    const result = await pool.query(
      `INSERT INTO project_capital_stack (
        project_id, type, provider_name, committed_amount_eur, 
        drawn_amount_eur, interest_rate, maturity_date, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
      RETURNING *`,
      [
        project_id,
        type,
        provider_name,
        committed_amount_eur || 0,
        drawn_amount_eur || 0,
        interest_rate || null,
        maturity_date || null,
        notes || null
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating project capital stack entry:', error);
    res.status(500).json({ error: 'Failed to create project capital stack entry' });
  }
});

// Update a capital stack entry
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const { id } = req.params;
    const {
      provider_name,
      committed_amount_eur,
      drawn_amount_eur,
      interest_rate,
      maturity_date,
      notes
    } = req.body;

    // Get the entry to check project ownership
    const entryCheck = await pool.query(
      `SELECT cs.*, p.developer_id 
       FROM project_capital_stack cs
       INNER JOIN projects p ON cs.project_id = p.id
       WHERE cs.id = $1`,
      [id]
    );

    if (entryCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Capital stack entry not found' });
    }

    // Verify project ownership
    if (role !== 'admin' && entryCheck.rows[0].developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to modify this entry' });
    }

    const result = await pool.query(
      `UPDATE project_capital_stack 
       SET provider_name = COALESCE($1, provider_name),
           committed_amount_eur = COALESCE($2, committed_amount_eur),
           drawn_amount_eur = COALESCE($3, drawn_amount_eur),
           interest_rate = COALESCE($4, interest_rate),
           maturity_date = COALESCE($5, maturity_date),
           notes = COALESCE($6, notes),
           updated_at = now()
       WHERE id = $7
       RETURNING *`,
      [
        provider_name,
        committed_amount_eur,
        drawn_amount_eur,
        interest_rate,
        maturity_date,
        notes,
        id
      ]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating project capital stack entry:', error);
    res.status(500).json({ error: 'Failed to update project capital stack entry' });
  }
});

// Delete a capital stack entry
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { role } = req.user;
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const { id } = req.params;

    // Get the entry to check project ownership
    const entryCheck = await pool.query(
      `SELECT cs.*, p.developer_id 
       FROM project_capital_stack cs
       INNER JOIN projects p ON cs.project_id = p.id
       WHERE cs.id = $1`,
      [id]
    );

    if (entryCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Capital stack entry not found' });
    }

    // Verify project ownership
    if (role !== 'admin' && entryCheck.rows[0].developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this entry' });
    }

    await pool.query('DELETE FROM project_capital_stack WHERE id = $1', [id]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting project capital stack entry:', error);
    res.status(500).json({ error: 'Failed to delete project capital stack entry' });
  }
});

module.exports = router;
