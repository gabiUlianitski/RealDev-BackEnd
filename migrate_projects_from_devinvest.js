/**
 * Migration Script: Copy Projects from DevInVest to RealDev
 * 
 * This script:
 * 1. Connects to DevInVest database
 * 2. Reads all projects and related data
 * 3. Inserts into RealDev database
 * 4. Maps users (developer_id) between databases
 * 
 * Usage:
 *   node migrate_projects_from_devinvest.js
 */

require('dotenv').config();
const { Pool } = require('pg');

// DevInVest database connection
const devinvestConfig = {
  host: process.env.DEVINVEST_DB_HOST || 'localhost',
  port: parseInt(process.env.DEVINVEST_DB_PORT || '5432'),
  database: process.env.DEVINVEST_DB_NAME || 'devinvest', // Default from DevInVest config.js
  user: process.env.DEVINVEST_DB_USER || 'postgres',
  password: process.env.DEVINVEST_DB_PASSWORD || '931139931Gu', // Default from DevInVest config.js (change via env var!)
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
      ORDER BY u.email
    `);
    
    console.log(`Found ${devinvestUsers.rows.length} users in DevInVest`);
    
    // Find matching users in RealDev by email
    for (const devUser of devinvestUsers.rows) {
      const realdevUser = await realdevPool.query(
        'SELECT id FROM auth.users WHERE email = $1',
        [devUser.email]
      );
      
      if (realdevUser.rows.length > 0) {
        userMapping.set(devUser.id, realdevUser.rows[0].id);
        console.log(`  ✓ Mapped: ${devUser.email} (${devUser.role || 'no role'})`);
      } else {
        console.log(`  ⚠ No match found for: ${devUser.email} - will set developer_id to NULL`);
      }
    }
    
    console.log(`\nMapped ${userMapping.size} users`);
  } catch (error) {
    console.error('Error mapping users:', error);
    throw error;
  }
}

async function migrateProjects() {
  console.log('\n=== Step 2: Migrating Projects ===');
  
  try {
    // Get all projects from DevInVest
    const devinvestProjects = await devinvestPool.query(`
      SELECT 
        id, name, location_city, location_state, location_country,
        status, developer_id, start_date, planned_end_date, actual_end_date,
        total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur,
        description, permit_id, kfw_program, esg_rating,
        is_public_to_investors, created_at, updated_at
      FROM projects
      ORDER BY created_at
    `);
    
    console.log(`Found ${devinvestProjects.rows.length} projects in DevInVest`);
    
    let migrated = 0;
    let skipped = 0;
    
    for (const project of devinvestProjects.rows) {
      try {
        // Check if project already exists in RealDev (by name and location)
        const existing = await realdevPool.query(
          `SELECT id FROM projects 
           WHERE name = $1 AND location_city = $2 AND location_state = $3`,
          [project.name, project.location_city, project.location_state]
        );
        
        if (existing.rows.length > 0) {
          console.log(`  ⚠ Skipped (already exists): ${project.name}`);
          skipped++;
          continue;
        }
        
        // Map developer_id
        let mappedDeveloperId = null;
        if (project.developer_id && userMapping.has(project.developer_id)) {
          mappedDeveloperId = userMapping.get(project.developer_id);
        }
        
        // Insert project into RealDev
        const result = await realdevPool.query(
          `INSERT INTO projects (
            name, location_city, location_state, location_country,
            status, developer_id, start_date, planned_end_date, actual_end_date,
            total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur,
            description, permit_id, kfw_program, esg_rating,
            is_public_to_investors, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
          RETURNING id`,
          [
            project.name,
            project.location_city,
            project.location_state,
            project.location_country || 'Germany',
            project.status || 'planning',
            mappedDeveloperId,
            project.start_date,
            project.planned_end_date,
            project.actual_end_date,
            project.total_budget_eur || 0,
            project.soft_costs_eur || 0,
            project.hard_costs_eur || 0,
            project.contingency_eur || 0,
            project.description,
            project.permit_id,
            project.kfw_program,
            project.esg_rating,
            project.is_public_to_investors || false,
            project.created_at,
            project.updated_at
          ]
        );
        
        const newProjectId = result.rows[0].id;
        console.log(`  ✓ Migrated: ${project.name} (${project.id} -> ${newProjectId})`);
        migrated++;
        
        // Store mapping for related data
        userMapping.set(`project_${project.id}`, newProjectId);
        
      } catch (error) {
        console.error(`  ✗ Error migrating project ${project.name}:`, error.message);
      }
    }
    
    console.log(`\n✓ Migrated ${migrated} projects`);
    console.log(`⚠ Skipped ${skipped} projects (already exist)`);
    
    return migrated;
  } catch (error) {
    console.error('Error migrating projects:', error);
    throw error;
  }
}

async function migrateCapitalStack() {
  console.log('\n=== Step 3: Migrating Capital Stack ===');
  
  try {
    // Get capital stack from DevInVest (if table exists)
    let devinvestCapitalStack = [];
    try {
      const result = await devinvestPool.query(`
        SELECT cs.*, p.id as old_project_id
        FROM capital_stack cs
        INNER JOIN projects p ON cs.project_id = p.id
      `);
      devinvestCapitalStack = result.rows;
    } catch (error) {
      if (error.code === '42P01') {
        console.log('  ℹ capital_stack table does not exist in DevInVest, skipping...');
        return;
      }
      throw error;
    }
    
    console.log(`Found ${devinvestCapitalStack.length} capital stack entries`);
    
    let migrated = 0;
    
    for (const entry of devinvestCapitalStack) {
      try {
        const newProjectId = userMapping.get(`project_${entry.old_project_id}`);
        if (!newProjectId) {
          console.log(`  ⚠ Skipped capital stack entry - project not migrated`);
          continue;
        }
        
        // Check if already exists
        const existing = await realdevPool.query(
          `SELECT id FROM project_capital_stack 
           WHERE project_id = $1 AND provider_name = $2 AND type = $3`,
          [newProjectId, entry.provider_name, entry.type]
        );
        
        if (existing.rows.length > 0) {
          continue; // Skip if exists
        }
        
        await realdevPool.query(
          `INSERT INTO project_capital_stack (
            project_id, type, provider_name, committed_amount_eur,
            drawn_amount_eur, interest_rate, maturity_date, notes,
            created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            newProjectId,
            entry.type,
            entry.provider_name,
            entry.committed_amount_eur || 0,
            entry.drawn_amount_eur || 0,
            entry.interest_rate,
            entry.maturity_date,
            entry.notes,
            entry.created_at,
            entry.updated_at
          ]
        );
        
        migrated++;
      } catch (error) {
        console.error(`  ✗ Error migrating capital stack entry:`, error.message);
      }
    }
    
    console.log(`✓ Migrated ${migrated} capital stack entries`);
  } catch (error) {
    console.error('Error migrating capital stack:', error);
    // Don't throw - this is optional
  }
}

async function migrateUnits() {
  console.log('\n=== Step 4: Migrating Units ===');
  
  try {
    const devinvestUnits = await devinvestPool.query(`
      SELECT u.*, p.id as old_project_id
      FROM units u
      INNER JOIN projects p ON u.project_id = p.id
    `);
    
    console.log(`Found ${devinvestUnits.rows.length} units`);
    
    let migrated = 0;
    
    for (const unit of devinvestUnits.rows) {
      try {
        const newProjectId = userMapping.get(`project_${unit.old_project_id}`);
        if (!newProjectId) {
          continue; // Skip if project not migrated
        }
        
        // Check if already exists
        const existing = await realdevPool.query(
          `SELECT id FROM units 
           WHERE project_id = $1 AND unit_number = $2`,
          [newProjectId, unit.unit_number]
        );
        
        if (existing.rows.length > 0) {
          continue;
        }
        
        await realdevPool.query(
          `INSERT INTO units (
            project_id, unit_number, unit_type, floor,
            size_sqm, list_price_eur, status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            newProjectId,
            unit.unit_number,
            unit.unit_type,
            unit.floor,
            unit.size_sqm,
            unit.list_price_eur,
            unit.status || 'available',
            unit.created_at,
            unit.updated_at
          ]
        );
        
        migrated++;
      } catch (error) {
        console.error(`  ✗ Error migrating unit:`, error.message);
      }
    }
    
    console.log(`✓ Migrated ${migrated} units`);
  } catch (error) {
    console.error('Error migrating units:', error);
  }
}

async function migrateProjectUpdates() {
  console.log('\n=== Step 5: Migrating Project Updates ===');
  
  try {
    const devinvestUpdates = await devinvestPool.query(`
      SELECT pu.*, p.id as old_project_id
      FROM project_updates pu
      INNER JOIN projects p ON pu.project_id = p.id
    `);
    
    console.log(`Found ${devinvestUpdates.rows.length} project updates`);
    
    let migrated = 0;
    
    for (const update of devinvestUpdates.rows) {
      try {
        const newProjectId = userMapping.get(`project_${update.old_project_id}`);
        if (!newProjectId) {
          continue;
        }
        
        // Map created_by user if exists
        let mappedCreatedBy = null;
        if (update.created_by && userMapping.has(update.created_by)) {
          mappedCreatedBy = userMapping.get(update.created_by);
        }
        
        await realdevPool.query(
          `INSERT INTO project_updates (
            project_id, created_by, update_date, title, text,
            percent_complete_overall, schedule_status, budget_status,
            image_urls, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            newProjectId,
            mappedCreatedBy,
            update.update_date,
            update.title,
            update.text,
            update.percent_complete_overall || 0,
            update.schedule_status || 'on_track',
            update.budget_status || 'on_budget',
            update.image_urls || [],
            update.created_at
          ]
        );
        
        migrated++;
      } catch (error) {
        console.error(`  ✗ Error migrating update:`, error.message);
      }
    }
    
    console.log(`✓ Migrated ${migrated} project updates`);
  } catch (error) {
    console.error('Error migrating project updates:', error);
  }
}

async function main() {
  console.log('========================================');
  console.log('Projects Migration: DevInVest -> RealDev');
  console.log('========================================\n');
  
  try {
    // Test connections
    console.log('Testing database connections...');
    await devinvestPool.query('SELECT 1');
    console.log('✓ DevInVest database connected');
    
    await realdevPool.query('SELECT 1');
    console.log('✓ RealDev database connected\n');
    
    // Run migrations
    await mapUsers();
    const projectsMigrated = await migrateProjects();
    await migrateCapitalStack();
    await migrateUnits();
    await migrateProjectUpdates();
    
    console.log('\n========================================');
    console.log('✅ Migration Complete!');
    console.log('========================================');
    console.log(`✓ Migrated ${projectsMigrated} projects`);
    console.log('\nNext steps:');
    console.log('1. Verify projects in RealDev database');
    console.log('2. Check that developer_id mappings are correct');
    console.log('3. Test the projects in the frontend');
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await devinvestPool.end();
    await realdevPool.end();
  }
}

// Run migration
if (require.main === module) {
  main();
}

module.exports = { main };
