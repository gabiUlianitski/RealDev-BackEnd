const express = require('express');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Test endpoint to debug database queries
router.get('/test', authenticateToken, async (req, res) => {
  try {
    const results = {};
    
    // Test profiles query
    try {
      const profilesResult = await pool.query('SELECT COUNT(*) as count FROM profiles');
      results.profiles = { success: true, count: profilesResult.rows[0]?.count };
    } catch (err) {
      results.profiles = { success: false, error: err.message, code: err.code };
    }
    
    // Test projects query
    try {
      const projectsResult = await pool.query('SELECT id, status FROM projects');
      results.projects = { success: true, count: projectsResult.rows.length };
    } catch (err) {
      results.projects = { success: false, error: err.message, code: err.code };
    }
    
    // Test project_capital_stack query
    try {
      const capitalResult = await pool.query('SELECT SUM(committed_amount_eur) as total FROM project_capital_stack');
      results.capital_stack = { success: true, total: capitalResult.rows[0]?.total };
    } catch (err) {
      results.capital_stack = { success: false, error: err.message, code: err.code };
    }
    
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message, stack: error.stack });
  }
});

// Get dashboard stats
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const { id: userId, role } = req.user;
    console.log(`[Stats] Fetching dashboard stats for user ${userId}, role: ${role}`);

    switch (role) {
      case 'developer':
        return res.json(await getDeveloperStats(userId));
      case 'investor':
        return res.json(await getInvestorStats(userId));
      case 'broker':
        return res.json(await getBrokerStats(userId));
      case 'admin':
        console.log('[Stats] Calling getAdminStats()');
        const stats = await getAdminStats();
        console.log('[Stats] getAdminStats result:', stats);
        return res.json(stats);
      default:
        return res.json(null);
    }
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      code: error.code,
      detail: error.detail
    });
    res.status(500).json({ 
      error: 'Failed to fetch stats',
      message: error.message,
      detail: error.detail || error.code
    });
  }
});

async function getDeveloperStats(userId) {
  // Get projects
  const projectsResult = await pool.query(
    `SELECT id, total_budget_eur, status FROM projects WHERE developer_id = $1`,
    [userId]
  );
  const projects = projectsResult.rows;

  const activeProjects = projects.filter(p =>
    ['planning', 'permitted', 'under_construction'].includes(p.status)
  ).length;

  const totalBudget = projects.reduce((sum, p) => sum + parseFloat(p.total_budget_eur || 0), 0);

  // Get capital stack
  const projectIds = projects.map(p => p.id);
  let committedCapital = 0;

  if (projectIds.length > 0) {
    const capitalResult = await pool.query(
      `SELECT SUM(committed_amount_eur) as total FROM project_capital_stack WHERE project_id = ANY($1)`,
      [projectIds]
    );
    committedCapital = parseFloat(capitalResult.rows[0]?.total || 0);
  }

  // Get average completion
  let avgCompletion = 0;
  if (projectIds.length > 0) {
    const updatesResult = await pool.query(
      `SELECT DISTINCT ON (project_id) project_id, percent_complete_overall
       FROM project_updates
       WHERE project_id = ANY($1)
       ORDER BY project_id, update_date DESC`,
      [projectIds]
    );
    
    const completions = updatesResult.rows
      .map(u => u.percent_complete_overall)
      .filter(c => c !== null);
    
    if (completions.length > 0) {
      avgCompletion = completions.reduce((sum, c) => sum + c, 0) / completions.length;
    }
  }

  return { activeProjects, totalBudget, committedCapital, avgCompletion };
}

async function getInvestorStats(userId) {
  // Use investor_positions table (NOT project_bids)
  const result = await pool.query(
    `SELECT 
       ip.invested_amount_eur, 
       ip.expected_irr, 
       p.planned_end_date as expected_exit_date
     FROM investor_positions ip
     JOIN projects p ON ip.project_id = p.id
     WHERE ip.investor_id = $1`,
    [userId]
  );
  const positions = result.rows;

  const totalInvested = positions.reduce((sum, p) => sum + parseFloat(p.invested_amount_eur || 0), 0);
  const activePositions = positions.length;

  const positionsWithIRR = positions.filter(p => p.expected_irr !== null);
  const avgExpectedIRR = positionsWithIRR.length > 0
    ? positionsWithIRR.reduce((sum, p) => sum + parseFloat(p.expected_irr), 0) / positionsWithIRR.length
    : 0;

  const now = new Date();
  const sixMonthsFromNow = new Date();
  sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);

  const upcomingExits = positions.filter(p => {
    if (!p.expected_exit_date) return false;
    const exitDate = new Date(p.expected_exit_date);
    return exitDate >= now && exitDate <= sixMonthsFromNow;
  }).length;

  return { totalInvested, activePositions, avgExpectedIRR, upcomingExits };
}

async function getBrokerStats(userId) {
  const mandatesResult = await pool.query(
    `SELECT project_id, start_date, end_date FROM broker_mandates WHERE broker_id = $1`,
    [userId]
  );
  const mandates = mandatesResult.rows;

  const now = new Date();
  const activeMandates = mandates.filter(m => {
    const startDate = new Date(m.start_date);
    const endDate = m.end_date ? new Date(m.end_date) : null;
    return startDate <= now && (!endDate || endDate >= now);
  }).length;

  const projectIds = mandates.map(m => m.project_id);
  let unitsManaged = 0;
  let unitsSold = 0;
  let revenue = 0;

  if (projectIds.length > 0) {
    const unitsResult = await pool.query(
      `SELECT status, list_price_eur FROM units WHERE project_id = ANY($1)`,
      [projectIds]
    );
    const units = unitsResult.rows;

    unitsManaged = units.length;
    unitsSold = units.filter(u => u.status === 'sold').length;
    revenue = units
      .filter(u => u.status === 'sold')
      .reduce((sum, u) => sum + parseFloat(u.list_price_eur || 0), 0);
  }

  return { activeMandates, unitsManaged, unitsSold, revenue };
}

async function getAdminStats() {
  try {
    const usersResult = await pool.query('SELECT COUNT(*) as count FROM profiles');
    const totalUsers = parseInt(usersResult.rows[0]?.count || 0);

    const projectsResult = await pool.query('SELECT id, status FROM projects');
    const projects = projectsResult.rows || [];
    const totalProjects = projects.length;
    const activeDeals = projects.filter(p =>
      p.status && ['planning', 'permitted', 'under_construction'].includes(p.status)
    ).length;

    const capitalResult = await pool.query('SELECT SUM(committed_amount_eur) as total FROM project_capital_stack');
    const totalCapital = parseFloat(capitalResult.rows[0]?.total || 0);

    return { totalUsers, totalProjects, totalCapital, activeDeals };
  } catch (error) {
    console.error('Error in getAdminStats:', error);
    throw error;
  }
}

module.exports = router;
