-- =====================================================
-- Manual Projects Migration: DevInVest -> RealDev
-- Run these queries in pgAdmin, one section at a time
-- =====================================================

-- =====================================================
-- STEP 1: Map Users (Get user ID mappings)
-- =====================================================
-- Run this in DevInVest database to see user emails
-- Then manually note which RealDev users match

-- In DevInVest database:
SELECT 
  u.id as devinvest_user_id,
  u.email,
  p.name,
  ur.role
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;

-- In RealDev database, check matching users:
SELECT 
  u.id as realdev_user_id,
  u.email,
  p.name,
  ur.role
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;

-- =====================================================
-- STEP 2: Migrate Projects
-- =====================================================
-- Option A: If both databases are on same server (use dblink or direct copy)
-- Option B: Export from DevInVest, then import to RealDev

-- STEP 2A: Export Projects from DevInVest (run in DevInVest database)
-- Copy the results and save them

SELECT 
  name, 
  location_city, 
  location_state, 
  location_country,
  status, 
  developer_id,  -- Note: This will need to be mapped!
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
ORDER BY created_at;

-- STEP 2B: Insert into RealDev (run in RealDev database)
-- Replace developer_id values with RealDev user IDs from Step 1
-- Replace NULL with actual RealDev user ID, or use NULL if user doesn't exist

INSERT INTO projects (
  name, 
  location_city, 
  location_state, 
  location_country,
  status, 
  developer_id,  -- MAP THIS to RealDev user_id!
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
)
SELECT 
  name, 
  location_city, 
  location_state, 
  COALESCE(location_country, 'Germany'),
  COALESCE(status, 'planning'),
  NULL,  -- developer_id - UPDATE THIS MANUALLY after migration!
  start_date, 
  planned_end_date, 
  actual_end_date,
  COALESCE(total_budget_eur, 0), 
  COALESCE(soft_costs_eur, 0), 
  COALESCE(hard_costs_eur, 0), 
  COALESCE(contingency_eur, 0),
  description, 
  permit_id, 
  kfw_program, 
  esg_rating,
  COALESCE(is_public_to_investors, false),
  created_at, 
  updated_at
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT name, location_city, location_state, location_country, status, developer_id, start_date, planned_end_date, actual_end_date, total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur, description, permit_id, kfw_program, esg_rating, is_public_to_investors, created_at, updated_at FROM projects'
) AS devinvest_projects(
  name TEXT,
  location_city TEXT,
  location_state TEXT,
  location_country TEXT,
  status TEXT,
  developer_id UUID,
  start_date DATE,
  planned_end_date DATE,
  actual_end_date DATE,
  total_budget_eur NUMERIC,
  soft_costs_eur NUMERIC,
  hard_costs_eur NUMERIC,
  contingency_eur NUMERIC,
  description TEXT,
  permit_id TEXT,
  kfw_program TEXT,
  esg_rating TEXT,
  is_public_to_investors BOOLEAN,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
ON CONFLICT DO NOTHING;  -- Skip if project already exists

-- =====================================================
-- ALTERNATIVE: Simple INSERT (if you copy data manually)
-- =====================================================
-- If dblink doesn't work, export to CSV and use this:

-- Example INSERT (replace values with actual data):
INSERT INTO projects (
  name, location_city, location_state, location_country,
  status, developer_id, start_date, planned_end_date,
  total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur,
  description, permit_id, kfw_program, esg_rating,
  is_public_to_investors, created_at, updated_at
) VALUES
  ('Project Name 1', 'Berlin', 'Berlin', 'Germany', 'planning', NULL, '2025-01-01', '2026-12-31', 1000000, 100000, 800000, 100000, 'Description', NULL, NULL, NULL, false, NOW(), NOW()),
  ('Project Name 2', 'Munich', 'Bavaria', 'Germany', 'under_construction', NULL, '2024-06-01', '2025-12-31', 2000000, 200000, 1600000, 200000, 'Description', NULL, NULL, NULL, false, NOW(), NOW())
ON CONFLICT DO NOTHING;

-- =====================================================
-- STEP 3: Map developer_id (Update projects with correct user IDs)
-- =====================================================
-- After inserting projects, update developer_id based on email matching

-- First, create a temporary mapping table
CREATE TEMP TABLE user_email_mapping AS
SELECT 
  devinvest.id as devinvest_user_id,
  devinvest.email,
  realdev.id as realdev_user_id
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT id, email FROM auth.users'
) AS devinvest(id UUID, email TEXT)
INNER JOIN auth.users realdev ON devinvest.email = realdev.email;

-- Update projects with mapped developer_id
UPDATE projects p
SET developer_id = uem.realdev_user_id
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT id, developer_id FROM projects'
) AS devinvest_projects(id UUID, developer_id UUID)
INNER JOIN user_email_mapping uem ON devinvest_projects.developer_id = uem.devinvest_user_id
WHERE p.name = (SELECT name FROM dblink('dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu', 
  'SELECT id, name FROM projects WHERE id = ''' || devinvest_projects.id || '''') AS t(id UUID, name TEXT));

-- =====================================================
-- SIMPLER APPROACH: Manual UPDATE statements
-- =====================================================
-- If the above is too complex, manually update developer_id:

-- Example: Update project developer_id
-- First, find the RealDev user ID:
SELECT id, email FROM auth.users WHERE email = 'developer@realdev.de';

-- Then update projects:
UPDATE projects 
SET developer_id = '00000000-0000-0000-0000-000000000002'  -- Replace with actual RealDev user ID
WHERE name = 'Project Name' 
  AND location_city = 'City';

-- =====================================================
-- STEP 4: Migrate Capital Stack (if exists in DevInVest)
-- =====================================================

-- Check if capital_stack table exists in DevInVest:
-- Run in DevInVest database:
SELECT COUNT(*) FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'capital_stack';

-- If exists, migrate (you'll need to map project_id):
INSERT INTO project_capital_stack (
  project_id,  -- MAP THIS to RealDev project_id!
  type,
  provider_name,
  committed_amount_eur,
  drawn_amount_eur,
  interest_rate,
  maturity_date,
  notes,
  created_at,
  updated_at
)
SELECT 
  -- Map project_id: You need to match DevInVest project name/location to RealDev project_id
  (SELECT id FROM projects WHERE name = devinvest_cs.project_name LIMIT 1) as project_id,
  devinvest_cs.type,
  devinvest_cs.provider_name,
  devinvest_cs.committed_amount_eur,
  devinvest_cs.drawn_amount_eur,
  devinvest_cs.interest_rate,
  devinvest_cs.maturity_date,
  devinvest_cs.notes,
  devinvest_cs.created_at,
  devinvest_cs.updated_at
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT cs.*, p.name as project_name FROM capital_stack cs INNER JOIN projects p ON cs.project_id = p.id'
) AS devinvest_cs(
  id UUID,
  project_id UUID,
  type TEXT,
  provider_name TEXT,
  committed_amount_eur NUMERIC,
  drawn_amount_eur NUMERIC,
  interest_rate NUMERIC,
  maturity_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  project_name TEXT
)
WHERE EXISTS (
  SELECT 1 FROM projects WHERE name = devinvest_cs.project_name
);

-- =====================================================
-- STEP 5: Migrate Units
-- =====================================================

INSERT INTO units (
  project_id,  -- MAP THIS to RealDev project_id!
  unit_number,
  unit_type,
  floor,
  size_sqm,
  list_price_eur,
  status,
  created_at,
  updated_at
)
SELECT 
  (SELECT id FROM projects WHERE name = devinvest_units.project_name LIMIT 1) as project_id,
  devinvest_units.unit_number,
  devinvest_units.unit_type,
  devinvest_units.floor,
  devinvest_units.size_sqm,
  devinvest_units.list_price_eur,
  COALESCE(devinvest_units.status, 'available'),
  devinvest_units.created_at,
  devinvest_units.updated_at
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT u.*, p.name as project_name FROM units u INNER JOIN projects p ON u.project_id = p.id'
) AS devinvest_units(
  id UUID,
  project_id UUID,
  unit_number TEXT,
  unit_type TEXT,
  floor INTEGER,
  size_sqm NUMERIC,
  list_price_eur NUMERIC,
  status TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  project_name TEXT
)
WHERE EXISTS (
  SELECT 1 FROM projects WHERE name = devinvest_units.project_name
)
ON CONFLICT DO NOTHING;

-- =====================================================
-- STEP 6: Migrate Project Updates
-- =====================================================

INSERT INTO project_updates (
  project_id,  -- MAP THIS to RealDev project_id!
  created_by,  -- MAP THIS to RealDev user_id (or NULL)
  update_date,
  title,
  text,
  percent_complete_overall,
  schedule_status,
  budget_status,
  image_urls,
  created_at
)
SELECT 
  (SELECT id FROM projects WHERE name = devinvest_updates.project_name LIMIT 1) as project_id,
  NULL,  -- created_by - update manually if needed
  devinvest_updates.update_date,
  devinvest_updates.title,
  devinvest_updates.text,
  COALESCE(devinvest_updates.percent_complete_overall, 0),
  COALESCE(devinvest_updates.schedule_status, 'on_track'),
  COALESCE(devinvest_updates.budget_status, 'on_budget'),
  COALESCE(devinvest_updates.image_urls, ARRAY[]::TEXT[]),
  devinvest_updates.created_at
FROM dblink(
  'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
  'SELECT pu.*, p.name as project_name FROM project_updates pu INNER JOIN projects p ON pu.project_id = p.id'
) AS devinvest_updates(
  id UUID,
  project_id UUID,
  created_by UUID,
  update_date DATE,
  title TEXT,
  text TEXT,
  percent_complete_overall INTEGER,
  schedule_status TEXT,
  budget_status TEXT,
  image_urls TEXT[],
  created_at TIMESTAMPTZ,
  project_name TEXT
)
WHERE EXISTS (
  SELECT 1 FROM projects WHERE name = devinvest_updates.project_name
);

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Check migrated projects
SELECT 
  id, 
  name, 
  location_city, 
  developer_id,
  status,
  created_at
FROM projects
ORDER BY created_at DESC;

-- Check projects without developer_id (need manual mapping)
SELECT 
  id,
  name,
  location_city,
  'UPDATE projects SET developer_id = ''<user_id>'' WHERE id = ''' || id || ''';' as update_query
FROM projects
WHERE developer_id IS NULL;

-- Count related data
SELECT 
  (SELECT COUNT(*) FROM projects) as projects_count,
  (SELECT COUNT(*) FROM units) as units_count,
  (SELECT COUNT(*) FROM project_capital_stack) as capital_stack_count,
  (SELECT COUNT(*) FROM project_updates) as updates_count;
