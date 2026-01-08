require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Connect to DevInVest database
const devinvestPool = new Pool({
  host: process.env.DEVINVEST_DB_HOST || 'localhost',
  port: parseInt(process.env.DEVINVEST_DB_PORT || '5432'),
  database: process.env.DEVINVEST_DB_NAME || 'devinvest',
  user: process.env.DEVINVEST_DB_USER || 'postgres',
  password: process.env.DEVINVEST_DB_PASSWORD || process.env.DB_PASSWORD || '',
});

async function generateProjectInserts() {
  try {
    console.log('Connecting to DevInVest database...');
    
    // Fetch all projects
    const projectsResult = await devinvestPool.query(`
      SELECT 
        name, 
        location_city, 
        location_state, 
        location_country,
        status, 
        developer_id,
        start_date, 
        planned_end_date, 
        actual_end_date,
        total_budget_eur, 
        soft_costs_eur, 
        hard_costs_eur, 
        contingency_eur,
        description, 
        permit_id, 
        kfw_program, 
        esg_rating,
        is_public_to_investors,
        created_at, 
        updated_at
      FROM projects
      ORDER BY created_at
    `);

    const projects = projectsResult.rows;
    console.log(`Found ${projects.length} projects to migrate`);

    // Generate INSERT statements
    const inserts = [];
    inserts.push('-- =====================================================');
    inserts.push('-- Generated INSERT statements for projects migration');
    inserts.push(`-- Generated: ${new Date().toISOString()}`);
    inserts.push(`-- Total projects: ${projects.length}`);
    inserts.push('-- =====================================================\n');
    inserts.push('-- IMPORTANT: Update developer_id after inserting!');
    inserts.push('-- Run Step 2 queries to get user mappings first.\n');

    projects.forEach((project, index) => {
      const values = [
        escapeString(project.name),
        escapeString(project.location_city || ''),
        escapeString(project.location_state || ''),
        escapeString(project.location_country || 'Germany'),
        escapeString(project.status || 'planning'),
        'NULL', // developer_id - will be updated manually
        formatDate(project.start_date),
        formatDate(project.planned_end_date),
        formatDate(project.actual_end_date),
        formatNumber(project.total_budget_eur),
        formatNumber(project.soft_costs_eur),
        formatNumber(project.hard_costs_eur),
        formatNumber(project.contingency_eur),
        escapeString(project.description),
        escapeString(project.permit_id),
        escapeString(project.kfw_program),
        escapeString(project.esg_rating),
        project.is_public_to_investors ? 'true' : 'false',
        formatTimestamp(project.created_at),
        formatTimestamp(project.updated_at),
      ];

      inserts.push(`INSERT INTO projects (
  name, location_city, location_state, location_country,
  status, developer_id, start_date, planned_end_date, actual_end_date,
  total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur,
  description, permit_id, kfw_program, esg_rating,
  is_public_to_investors, created_at, updated_at
) VALUES (
  ${values.join(',\n  ')}
);\n`);
    });

    // Add user mapping queries
    inserts.push('\n-- =====================================================');
    inserts.push('-- STEP 2: Get User Mappings');
    inserts.push('-- =====================================================\n');
    inserts.push('-- Run this in DevInVest database:');
    inserts.push('SELECT u.id as devinvest_user_id, u.email, p.name, ur.role');
    inserts.push('FROM auth.users u');
    inserts.push('LEFT JOIN public.profiles p ON u.id = p.id');
    inserts.push('LEFT JOIN public.user_roles ur ON u.id = ur.user_id');
    inserts.push('ORDER BY u.email;\n');
    inserts.push('-- Run this in RealDev database:');
    inserts.push('SELECT u.id as realdev_user_id, u.email, p.name, ur.role');
    inserts.push('FROM auth.users u');
    inserts.push('LEFT JOIN public.profiles p ON u.id = p.id');
    inserts.push('LEFT JOIN public.user_roles ur ON u.id = ur.user_id');
    inserts.push('ORDER BY u.email;\n');

    // Add UPDATE statements template
    inserts.push('-- =====================================================');
    inserts.push('-- STEP 3: Update developer_id');
    inserts.push('-- =====================================================');
    inserts.push('-- After inserting projects, update developer_id:');
    inserts.push('-- Example:');
    inserts.push("-- UPDATE projects SET developer_id = '00000000-0000-0000-0000-000000000002'");
    inserts.push("-- WHERE name = 'Project Name' AND location_city = 'City';\n");

    // Add verification query
    inserts.push('-- =====================================================');
    inserts.push('-- VERIFICATION');
    inserts.push('-- =====================================================');
    inserts.push('SELECT COUNT(*) as total_projects FROM projects;');
    inserts.push('SELECT COUNT(*) as projects_without_developer FROM projects WHERE developer_id IS NULL;\n');

    const output = inserts.join('\n');
    
    // Write to file
    const outputPath = path.join(__dirname, 'PROJECTS_INSERT_STATEMENTS.sql');
    fs.writeFileSync(outputPath, output, 'utf8');
    
    console.log(`\n✅ Generated ${projects.length} INSERT statements`);
    console.log(`📄 Saved to: ${outputPath}`);
    console.log('\nNext steps:');
    console.log('1. Open PROJECTS_INSERT_STATEMENTS.sql');
    console.log('2. Copy all INSERT statements');
    console.log('3. Run them in RealDev database');
    console.log('4. Run Step 2 queries to get user mappings');
    console.log('5. Update developer_id using Step 3 queries');

  } catch (error) {
    console.error('Error generating INSERT statements:', error);
    process.exit(1);
  } finally {
    await devinvestPool.end();
  }
}

function escapeString(value) {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

function formatDate(value) {
  if (!value) return 'NULL';
  const date = new Date(value);
  return `'${date.toISOString().split('T')[0]}'`;
}

function formatNumber(value) {
  if (value === null || value === undefined) {
    return '0';
  }
  return String(value);
}

function formatTimestamp(value) {
  if (!value) return 'NULL';
  const date = new Date(value);
  return `'${date.toISOString()}'`;
}

// Run the script
generateProjectInserts();
