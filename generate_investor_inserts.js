/**
 * Generate INSERT Statements for Investors Migration
 * 
 * This script:
 * 1. Connects to DevInVest database
 * 2. Reads investor data from marketplace_investors
 * 3. Outputs SQL INSERT statements ready for RealDev
 * 
 * Usage:
 *   node generate_investor_inserts.js > INVESTORS_INSERT_STATEMENTS.sql
 */

require('dotenv').config();
const { Pool } = require('pg');

// DevInVest database connection
const devinvestConfig = {
  host: process.env.DEVINVEST_DB_HOST || 'localhost',
  port: parseInt(process.env.DEVINVEST_DB_PORT || '5432'),
  database: process.env.DEVINVEST_DB_NAME || 'devinvest',
  user: process.env.DEVINVEST_DB_USER || 'postgres',
  password: process.env.DEVINVEST_DB_PASSWORD || '931139931Gu',
};

const devinvestPool = new Pool(devinvestConfig);

function formatDate(date) {
  if (!date) return 'NULL';
  const d = new Date(date);
  return `'${d.toISOString()}'`;
}

function formatArray(arr) {
  if (!arr || arr.length === 0) return 'ARRAY[]::TEXT[]';
  return `ARRAY[${arr.map(item => `'${item.replace(/'/g, "''")}'`).join(', ')}]`;
}

function formatRiskAppetite(risk) {
  if (!risk) return "'moderate'";
  const normalized = risk.toLowerCase();
  if (['conservative', 'moderate', 'aggressive'].includes(normalized)) {
    return `'${normalized}'`;
  }
  return "'moderate'";
}

async function generateInserts() {
  try {
    console.log('-- =====================================================');
    console.log('-- Investor Migration: INSERT Statements from DevInVest');
    console.log('-- Generated:', new Date().toISOString());
    console.log('-- =====================================================');
    console.log('');
    console.log('-- IMPORTANT: Update user_id values to match RealDev user IDs');
    console.log('-- Find RealDev user_id by email: SELECT id, email FROM auth.users WHERE email = \'...\';');
    console.log('');

    // Get all investors from DevInVest
    const result = await devinvestPool.query(`
      SELECT 
        u.email,
        mi.profile_id,
        mi.investment_capacity_eur,
        mi.min_investment_eur,
        mi.max_investment_eur,
        mi.preferred_residential,
        mi.preferred_commercial,
        mi.preferred_mixed_use,
        mi.geographic_preferences,
        mi.risk_appetite,
        mi.min_expected_roi_percent,
        mi.investment_horizon_months,
        mi.available_for_new_investments,
        mi.esg_preference,
        mi.description,
        mi.investment_criteria,
        mi.rating,
        mi.created_at,
        mi.updated_at
      FROM marketplace_investors mi
      JOIN auth.users u ON mi.profile_id = u.id
      ORDER BY u.email
    `);

    console.log(`-- Found ${result.rows.length} investors in DevInVest`);
    console.log('');

    for (const investor of result.rows) {
      console.log(`-- Investor: ${investor.email} (DevInVest profile_id: ${investor.profile_id})`);
      console.log(`-- TODO: Find RealDev user_id for email: ${investor.email}`);
      console.log('INSERT INTO investors (');
      console.log('  id,');
      console.log('  investment_capacity_eur,');
      console.log('  min_investment_eur,');
      console.log('  max_investment_eur,');
      console.log('  preferred_residential,');
      console.log('  preferred_commercial,');
      console.log('  preferred_mixed_use,');
      console.log('  geographic_preferences,');
      console.log('  risk_appetite,');
      console.log('  min_expected_roi_percent,');
      console.log('  investment_horizon_months,');
      console.log('  available_for_new_investments,');
      console.log('  esg_preference,');
      console.log('  description,');
      console.log('  investment_criteria,');
      console.log('  rating,');
      console.log('  created_at,');
      console.log('  updated_at');
      console.log(') VALUES (');
      console.log(`  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for ${investor.email}`);
      console.log(`  ${investor.investment_capacity_eur || 0},`);
      console.log(`  ${investor.min_investment_eur || 0},`);
      console.log(`  ${investor.max_investment_eur || 0},`);
      console.log(`  ${investor.preferred_residential || false},`);
      console.log(`  ${investor.preferred_commercial || false},`);
      console.log(`  ${investor.preferred_mixed_use || false},`);
      console.log(`  ${formatArray(investor.geographic_preferences)},`);
      console.log(`  ${formatRiskAppetite(investor.risk_appetite)},`);
      console.log(`  ${investor.min_expected_roi_percent || 'NULL'},`);
      console.log(`  ${investor.investment_horizon_months || 'NULL'},`);
      console.log(`  ${investor.available_for_new_investments !== false},`);
      console.log(`  ${investor.esg_preference || false},`);
      console.log(`  ${investor.description ? `'${investor.description.replace(/'/g, "''")}'` : 'NULL'},`);
      console.log(`  ${investor.investment_criteria ? `'${investor.investment_criteria.replace(/'/g, "''")}'` : 'NULL'},`);
      console.log(`  ${investor.rating || 0.0},`);
      console.log(`  ${formatDate(investor.created_at)},`);
      console.log(`  ${formatDate(investor.updated_at)}`);
      console.log(')');
      console.log('ON CONFLICT (id) DO NOTHING;');
      console.log('');
    }

    console.log('-- =====================================================');
    console.log('-- End of INSERT statements');
    console.log('-- =====================================================');
  } catch (error) {
    console.error('Error generating INSERT statements:', error);
    process.exit(1);
  } finally {
    await devinvestPool.end();
  }
}

generateInserts();
