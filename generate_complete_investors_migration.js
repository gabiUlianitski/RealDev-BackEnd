/**
 * Generate Complete Investors Migration SQL File
 * 
 * This script generates a single SQL file containing:
 * 1. CREATE TABLE statement for investors
 * 2. INSERT statements for all investors from DevInVest
 * 
 * Usage:
 *   node generate_complete_investors_migration.js > 005_create_and_migrate_investors.sql
 */

// Suppress dotenv output
process.env.DOTENV_CONFIG_DEBUG = 'false';
require('dotenv').config({ debug: false });
const fs = require('fs');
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

async function generateCompleteMigration() {
  try {
    const output = [];
    
    // Header
    output.push('-- =====================================================');
    output.push('-- Complete Investors Migration');
    output.push('-- This file contains:');
    output.push('--   1. CREATE TABLE statement for investors');
    output.push('--   2. INSERT statements for all investors from DevInVest');
    output.push('-- Generated:', new Date().toISOString());
    output.push('-- =====================================================');
    output.push('');
    output.push('-- IMPORTANT: Before running this file, ensure:');
    output.push('--   1. Users exist in RealDev auth.users table (matched by email)');
    output.push('--   2. Users have the investor role in user_roles table');
    output.push('--   3. Update user_id values in INSERT statements to match RealDev user IDs');
    output.push('--');
    output.push('-- To find RealDev user_id by email:');
    output.push('--   SELECT id, email FROM auth.users WHERE email = \'investor@example.com\';');
    output.push('');
    output.push('-- =====================================================');
    output.push('-- PART 1: CREATE TABLE');
    output.push('-- =====================================================');
    output.push('');

    // Read the CREATE TABLE migration file
    const createTableSQL = fs.readFileSync(
      __dirname + '/migrations/005_create_investors_table.sql',
      'utf8'
    );
    output.push(createTableSQL);
    
    output.push('');
    output.push('-- =====================================================');
    output.push('-- PART 2: INSERT INVESTOR DATA');
    output.push('-- =====================================================');
    output.push('');
    output.push('-- NOTE: You need to update the user_id values in the INSERT statements');
    output.push('-- to match the RealDev user IDs. Find them by email using:');
    output.push('-- SELECT id, email FROM auth.users WHERE email = \'...\';');
    output.push('');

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

    output.push(`-- Found ${result.rows.length} investors in DevInVest`);
    output.push('');

    for (const investor of result.rows) {
      output.push(`-- Investor: ${investor.email} (DevInVest profile_id: ${investor.profile_id})`);
      output.push(`-- TODO: Find RealDev user_id for email: ${investor.email}`);
      output.push(`-- Run: SELECT id, email FROM auth.users WHERE email = '${investor.email}';`);
      output.push('INSERT INTO investors (');
      output.push('  id,');
      output.push('  investment_capacity_eur,');
      output.push('  min_investment_eur,');
      output.push('  max_investment_eur,');
      output.push('  preferred_residential,');
      output.push('  preferred_commercial,');
      output.push('  preferred_mixed_use,');
      output.push('  geographic_preferences,');
      output.push('  risk_appetite,');
      output.push('  min_expected_roi_percent,');
      output.push('  investment_horizon_months,');
      output.push('  available_for_new_investments,');
      output.push('  esg_preference,');
      output.push('  description,');
      output.push('  investment_criteria,');
      output.push('  rating,');
      output.push('  created_at,');
      output.push('  updated_at');
      output.push(') VALUES (');
      output.push(`  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for ${investor.email}`);
      output.push(`  ${investor.investment_capacity_eur || 0},`);
      output.push(`  ${investor.min_investment_eur || 0},`);
      output.push(`  ${investor.max_investment_eur || 0},`);
      output.push(`  ${investor.preferred_residential || false},`);
      output.push(`  ${investor.preferred_commercial || false},`);
      output.push(`  ${investor.preferred_mixed_use || false},`);
      output.push(`  ${formatArray(investor.geographic_preferences)},`);
      output.push(`  ${formatRiskAppetite(investor.risk_appetite)},`);
      output.push(`  ${investor.min_expected_roi_percent || 'NULL'},`);
      output.push(`  ${investor.investment_horizon_months || 'NULL'},`);
      output.push(`  ${investor.available_for_new_investments !== false},`);
      output.push(`  ${investor.esg_preference || false},`);
      output.push(`  ${investor.description ? `'${investor.description.replace(/'/g, "''")}'` : 'NULL'},`);
      output.push(`  ${investor.investment_criteria ? `'${investor.investment_criteria.replace(/'/g, "''")}'` : 'NULL'},`);
      output.push(`  ${investor.rating || 0.0},`);
      output.push(`  ${formatDate(investor.created_at)},`);
      output.push(`  ${formatDate(investor.updated_at)}`);
      output.push(')');
      output.push('ON CONFLICT (id) DO NOTHING;');
      output.push('');
    }

    output.push('-- =====================================================');
    output.push('-- End of Migration');
    output.push('-- =====================================================');
    output.push('');
    output.push('-- Verification queries:');
    output.push('-- SELECT COUNT(*) FROM investors;');
    output.push('-- SELECT i.id, p.email, p.name, i.investment_capacity_eur FROM investors i JOIN profiles p ON i.id = p.id;');

    // Output to console (can be redirected to file)
    console.log(output.join('\n'));
    
  } catch (error) {
    console.error('Error generating migration file:', error);
    process.exit(1);
  } finally {
    await devinvestPool.end();
  }
}

generateCompleteMigration();
