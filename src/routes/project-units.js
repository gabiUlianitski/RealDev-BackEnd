const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all units for a project
// Route: GET /api/project-units/:projectId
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

    const result = await pool.query(
      `SELECT * FROM project_units_financial 
       WHERE project_id = $1 
       ORDER BY tenant_number, tenant_name`,
      [projectId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching project units:', error);
    res.status(500).json({ error: 'Failed to fetch project units' });
  }
});

// Get single unit
// Route: GET /api/project-units/:projectId/units/:unitId
router.get('/:projectId/units/:unitId', authenticateToken, async (req, res) => {
  try {
    const { projectId, unitId } = req.params;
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

    if (role !== 'admin' && project.developer_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT * FROM project_units_financial 
       WHERE id = $1 AND project_id = $2`,
      [unitId, projectId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Unit not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching unit:', error);
    res.status(500).json({ error: 'Failed to fetch unit' });
  }
});

// Create new unit
// Route: POST /api/project-units/:projectId
router.post('/:projectId', authenticateToken, async (req, res) => {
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
      tenant_number,
      tenant_name,
      postal_code,
      city,
      street,
      location,
      rooms,
      area_sqm,
      cold_rent_monthly_eur,
      utilities_monthly_eur,
      other_costs_monthly_eur,
      market_price_eur,
      new_legally_increased_rent_eur,
      rent_increase_2026_2028_eur,
      rent_increase_2029_2031_eur,
      metadata
    } = req.body;

    // Triggers will auto-calculate: warm_rent, rent_per_sqm, classification, price_per_sqm
    const result = await pool.query(
      `INSERT INTO project_units_financial (
        project_id, tenant_number, tenant_name, postal_code, city, street,
        location, rooms, area_sqm, cold_rent_monthly_eur, utilities_monthly_eur,
        other_costs_monthly_eur, market_price_eur, new_legally_increased_rent_eur,
        rent_increase_2026_2028_eur, rent_increase_2029_2031_eur, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING *`,
      [
        projectId,
        tenant_number || null,
        tenant_name || null,
        postal_code || null,
        city || null,
        street || null,
        location || null,
        rooms || null,
        area_sqm,
        cold_rent_monthly_eur || 0,
        utilities_monthly_eur || 0,
        other_costs_monthly_eur || 0,
        market_price_eur || null,
        new_legally_increased_rent_eur || null,
        rent_increase_2026_2028_eur || null,
        rent_increase_2029_2031_eur || null,
        metadata ? JSON.stringify(metadata) : '{}'
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating unit:', error);
    res.status(500).json({ error: 'Failed to create unit' });
  }
});

// Update unit
// Route: PUT /api/project-units/:projectId/units/:unitId
router.put('/:projectId/units/:unitId', authenticateToken, async (req, res) => {
  try {
    const { projectId, unitId } = req.params;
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

    // Verify unit belongs to project
    const unitCheck = await pool.query(
      `SELECT id FROM project_units_financial WHERE id = $1 AND project_id = $2`,
      [unitId, projectId]
    );

    if (unitCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Unit not found' });
    }

    const {
      tenant_number,
      tenant_name,
      postal_code,
      city,
      street,
      location,
      rooms,
      area_sqm,
      cold_rent_monthly_eur,
      utilities_monthly_eur,
      other_costs_monthly_eur,
      market_price_eur,
      new_legally_increased_rent_eur,
      rent_increase_2026_2028_eur,
      rent_increase_2029_2031_eur,
      metadata
    } = req.body;

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    const fields = {
      tenant_number, tenant_name, postal_code, city, street, location,
      rooms, area_sqm, cold_rent_monthly_eur, utilities_monthly_eur,
      other_costs_monthly_eur, market_price_eur, new_legally_increased_rent_eur,
      rent_increase_2026_2028_eur, rent_increase_2029_2031_eur
    };

    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) {
        updates.push(`${key} = $${paramCount++}`);
        values.push(value);
      }
    }

    if (metadata !== undefined) {
      updates.push(`metadata = $${paramCount++}::jsonb`);
      values.push(JSON.stringify(metadata));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updates.push(`updated_at = now()`);
    values.push(unitId, projectId);

    const query = `
      UPDATE project_units_financial 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount} AND project_id = $${paramCount + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating unit:', error);
    res.status(500).json({ error: 'Failed to update unit' });
  }
});

// Delete unit
// Route: DELETE /api/project-units/:projectId/units/:unitId
router.delete('/:projectId/units/:unitId', authenticateToken, async (req, res) => {
  try {
    const { projectId, unitId } = req.params;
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

    // Verify unit belongs to project
    const unitCheck = await pool.query(
      `SELECT id FROM project_units_financial WHERE id = $1 AND project_id = $2`,
      [unitId, projectId]
    );

    if (unitCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Unit not found' });
    }

    await pool.query(
      `DELETE FROM project_units_financial WHERE id = $1 AND project_id = $2`,
      [unitId, projectId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting unit:', error);
    res.status(500).json({ error: 'Failed to delete unit' });
  }
});

// Bulk import units (from Excel/CSV)
// Route: POST /api/project-units/:projectId/bulk-import
router.post('/:projectId/bulk-import', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { role } = req.user;
    const { units } = req.body; // Array of unit objects
    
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

    if (!Array.isArray(units) || units.length === 0) {
      return res.status(400).json({ error: 'Units array is required' });
    }

    const inserted = [];
    const errors = [];

    for (const unit of units) {
      try {
        const result = await pool.query(
          `INSERT INTO project_units_financial (
            project_id, tenant_number, tenant_name, postal_code, city, street,
            location, rooms, area_sqm, cold_rent_monthly_eur, utilities_monthly_eur,
            other_costs_monthly_eur, market_price_eur, metadata
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          RETURNING id`,
          [
            projectId,
            unit.tenant_number || null,
            unit.tenant_name || null,
            unit.postal_code || null,
            unit.city || null,
            unit.street || null,
            unit.location || null,
            unit.rooms || null,
            unit.area_sqm,
            unit.cold_rent_monthly_eur || 0,
            unit.utilities_monthly_eur || 0,
            unit.other_costs_monthly_eur || 0,
            unit.market_price_eur || null,
            unit.metadata ? JSON.stringify(unit.metadata) : '{}'
          ]
        );
        inserted.push(result.rows[0].id);
      } catch (error) {
        errors.push({ unit, error: error.message });
      }
    }

    res.json({
      success: true,
      inserted: inserted.length,
      errors: errors.length,
      inserted_ids: inserted,
      error_details: errors
    });
  } catch (error) {
    console.error('Error bulk importing units:', error);
    res.status(500).json({ error: 'Failed to bulk import units' });
  }
});

module.exports = router;
