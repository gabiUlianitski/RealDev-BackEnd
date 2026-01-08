const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get financial model data for a project
// Route: GET /api/project-financial-model/:projectId
router.get('/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { id: userId, role } = req.user;

    // Check project access
    const projectCheck = await pool.query(
      `SELECT developer_id FROM projects WHERE id = $1`,
      [projectId]
    );

    if (projectCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const project = projectCheck.rows[0];

    // Developers can only see their own projects, admins can see all
    if (role !== 'admin' && project.developer_id !== userId) {
      return res.status(403).json({ error: 'Not authorized to view this project' });
    }

    // Get project with financial model data
    const result = await pool.query(
      `SELECT 
        id, name, project_start_date, project_end_date,
        acquisition_cost_eur, purchase_price_eur,
        net_usable_area_sqm, gross_area_sqm, construction_area_sqm,
        gdc_eur, gdv_eur, profit_before_tax_eur, roi_percent,
        financial_model_data
      FROM projects 
      WHERE id = $1`,
      [projectId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching financial model:', error);
    res.status(500).json({ error: 'Failed to fetch financial model' });
  }
});

// Update financial model data (partial update)
// Route: PATCH /api/project-financial-model/:projectId
router.patch('/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { role } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Check project ownership
    const projectCheck = await pool.query(
      `SELECT developer_id FROM projects WHERE id = $1`,
      [projectId]
    );

    if (projectCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (role !== 'admin' && projectCheck.rows[0].developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to modify this project' });
    }

    const {
      project_start_date,
      project_end_date,
      acquisition_cost_eur,
      purchase_price_eur,
      net_usable_area_sqm,
      gross_area_sqm,
      construction_area_sqm,
      gdc_eur,
      gdv_eur,
      profit_before_tax_eur,
      roi_percent,
      financial_model_data
    } = req.body;

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (project_start_date !== undefined) {
      updates.push(`project_start_date = $${paramCount++}`);
      values.push(project_start_date);
    }
    if (project_end_date !== undefined) {
      updates.push(`project_end_date = $${paramCount++}`);
      values.push(project_end_date);
    }
    if (acquisition_cost_eur !== undefined) {
      updates.push(`acquisition_cost_eur = $${paramCount++}`);
      values.push(acquisition_cost_eur);
    }
    if (purchase_price_eur !== undefined) {
      updates.push(`purchase_price_eur = $${paramCount++}`);
      values.push(purchase_price_eur);
    }
    if (net_usable_area_sqm !== undefined) {
      updates.push(`net_usable_area_sqm = $${paramCount++}`);
      values.push(net_usable_area_sqm);
    }
    if (gross_area_sqm !== undefined) {
      updates.push(`gross_area_sqm = $${paramCount++}`);
      values.push(gross_area_sqm);
    }
    if (construction_area_sqm !== undefined) {
      updates.push(`construction_area_sqm = $${paramCount++}`);
      values.push(construction_area_sqm);
    }
    if (gdc_eur !== undefined) {
      updates.push(`gdc_eur = $${paramCount++}`);
      values.push(gdc_eur);
    }
    if (gdv_eur !== undefined) {
      updates.push(`gdv_eur = $${paramCount++}`);
      values.push(gdv_eur);
    }
    if (profit_before_tax_eur !== undefined) {
      updates.push(`profit_before_tax_eur = $${paramCount++}`);
      values.push(profit_before_tax_eur);
    }
    if (roi_percent !== undefined) {
      updates.push(`roi_percent = $${paramCount++}`);
      values.push(roi_percent);
    }
    if (financial_model_data !== undefined) {
      updates.push(`financial_model_data = $${paramCount++}::jsonb`);
      values.push(JSON.stringify(financial_model_data));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updates.push(`updated_at = now()`);
    values.push(projectId);

    const query = `
      UPDATE projects 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating financial model:', error);
    res.status(500).json({ error: 'Failed to update financial model' });
  }
});

// Trigger recalculation of financial model
// Route: POST /api/project-financial-model/:projectId/calculate
router.post('/:projectId/calculate', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { role } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Check project ownership
    const projectCheck = await pool.query(
      `SELECT developer_id FROM projects WHERE id = $1`,
      [projectId]
    );

    if (projectCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (role !== 'admin' && projectCheck.rows[0].developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Get project data
    const projectResult = await pool.query(
      `SELECT * FROM projects WHERE id = $1`,
      [projectId]
    );

    const project = projectResult.rows[0];
    const financialData = project.financial_model_data || {};

    // TODO: Implement calculation engine here
    // For now, return current data
    // This is where you'd implement Excel formula calculations
    
    res.json({
      message: 'Calculation triggered',
      project_id: projectId,
      // Return calculated values
      calculated: {
        // Placeholder - implement actual calculations
        gdc_eur: project.gdc_eur,
        gdv_eur: project.gdv_eur,
        roi_percent: project.roi_percent
      }
    });
  } catch (error) {
    console.error('Error calculating financial model:', error);
    res.status(500).json({ error: 'Failed to calculate financial model' });
  }
});

module.exports = router;
