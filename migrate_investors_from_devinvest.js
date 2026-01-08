/**
 * Migration Script: Copy Investors from DevInVest to RealDev
 * 
 * This script:
 * 1. Connects to DevInVest database
 * 2. Reads all investor data from marketplace_investors table
 * 3. Maps users by email
 * 4. Inserts into RealDev investors table
 * 
 * Usage:
 *   node migrate_investors_from_devinvest.js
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

// RealDev database connection
const realdevConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'RealDev',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
};

const devinvestPool = new Pool(devinvestConfig);
const realdevPool = new Pool(realdevConfig);

// User mapping: DevInVest user_id -> RealDev user_id
const userMapping = new Map();

async function mapUsers() {
  console.log('\n=== Step 1: Mapping Users ===');
  
  try {
    // Get all users from DevInVest
    const devinvestUsers = await devinvestPool.query(`
      SELECT u.id, u.email, p.name, ur.role
      FROM auth.users u
      LEFT JOIN public.profiles p ON u.id = p.id
      LEFT JOIN public.user_roles ur ON u.id = ur.user_id
      WHERE ur.role = 'investor'
      ORDER BY u.email
    `);
    
    console.log(`Found ${devinvestUsers.rows.length} investors in DevInVest`);
    
    // Find matching users in RealDev by email
    for (const devUser of devinvestUsers.rows) {
      const realdevUser = await realdevPool.query(
        'SELECT id FROM auth.users WHERE email = $1',
        [devUser.email]
      );
      
      if (realdevUser.rows.length > 0) {
        userMapping.set(devUser.id, realdevUser.rows[0].id);
        console.log(`  ✓ Mapped: ${devUser.email}`);
      } else {
        console.log(`  ⚠ No match found for: ${devUser.email} - will skip this investor`);
      }
    }
    
    console.log(`\nMapped ${userMapping.size} investors`);
  } catch (error) {
    console.error('Error mapping users:', error);
    throw error;
  }
}

async function migrateInvestors() {
  console.log('\n=== Step 2: Migrating Investors ===');
  
  try {
    // Get all investors from DevInVest marketplace_investors table
    const devinvestInvestors = await devinvestPool.query(`
      SELECT 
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
        mi.investments_count,
        mi.successful_exits,
        mi.total_invested_eur,
        mi.available_for_new_investments,
        mi.esg_preference,
        mi.rating,
        mi.description,
        mi.investment_criteria,
        mi.created_at,
        mi.updated_at
      FROM marketplace_investors mi
      ORDER BY mi.created_at
    `);
    
    console.log(`Found ${devinvestInvestors.rows.length} investor records in DevInVest`);
    
    let migrated = 0;
    let skipped = 0;
    
    for (const investor of devinvestInvestors.rows) {
      try {
        // Check if investor already exists in RealDev
        const mappedUserId = userMapping.get(investor.profile_id);
        
        if (!mappedUserId) {
          console.log(`  ⚠ Skipped (no user mapping): profile_id ${investor.profile_id}`);
          skipped++;
          continue;
        }
        
        // Check if investor record already exists in RealDev
        const existing = await realdevPool.query(
          'SELECT id FROM investors WHERE id = $1',
          [mappedUserId]
        );
        
        if (existing.rows.length > 0) {
          console.log(`  ⚠ Skipped (already exists): user_id ${mappedUserId}`);
          skipped++;
          continue;
        }
        
        // Map risk_appetite to enum (ensure it's valid)
        let riskAppetite = investor.risk_appetite || 'moderate';
        if (!['conservative', 'moderate', 'aggressive'].includes(riskAppetite.toLowerCase())) {
          riskAppetite = 'moderate';
        }
        
        // Insert investor into RealDev
        await realdevPool.query(
          `INSERT INTO investors (
            id,
            investment_capacity_eur,
            min_investment_eur,
            max_investment_eur,
            preferred_residential,
            preferred_commercial,
            preferred_mixed_use,
            geographic_preferences,
            risk_appetite,
            min_expected_roi_percent,
            investment_horizon_months,
            available_for_new_investments,
            esg_preference,
            description,
            investment_criteria,
            rating,
            created_at,
            updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
          ON CONFLICT (id) DO NOTHING`,
          [
            mappedUserId, // id (references auth.users)
            investor.investment_capacity_eur || 0,
            investor.min_investment_eur || 0,
            investor.max_investment_eur || 0,
            investor.preferred_residential || false,
            investor.preferred_commercial || false,
            investor.preferred_mixed_use || false,
            investor.geographic_preferences || [],
            riskAppetite,
            investor.min_expected_roi_percent || null,
            investor.investment_horizon_months || null,
            investor.available_for_new_investments !== false, // Default to true if null
            investor.esg_preference || false,
            investor.description || null,
            investor.investment_criteria || null,
            investor.rating || 0.0,
            investor.created_at || new Date(),
            investor.updated_at || new Date()
          ]
        );
        
        migrated++;
        console.log(`  ✓ Migrated investor: user_id ${mappedUserId}`);
      } catch (error) {
        console.error(`  ✗ Error migrating investor profile_id ${investor.profile_id}:`, error.message);
        skipped++;
      }
    }
    
    console.log(`\n=== Migration Complete ===`);
    console.log(`  Migrated: ${migrated}`);
    console.log(`  Skipped: ${skipped}`);
    console.log(`  Total: ${devinvestInvestors.rows.length}`);
  } catch (error) {
    console.error('Error migrating investors:', error);
    throw error;
  }
}

async function main() {
  try {
    console.log('Starting investor migration from DevInVest to RealDev...');
    console.log(`DevInVest DB: ${devinvestConfig.database}`);
    console.log(`RealDev DB: ${realdevConfig.database}`);
    
    await mapUsers();
    await migrateInvestors();
    
    console.log('\n✓ Migration completed successfully!');
  } catch (error) {
    console.error('\n✗ Migration failed:', error);
    process.exit(1);
  } finally {
    await devinvestPool.end();
    await realdevPool.end();
  }
}

main();
