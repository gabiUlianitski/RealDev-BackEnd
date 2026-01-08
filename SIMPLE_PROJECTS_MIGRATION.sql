-- =====================================================
-- SIMPLE Projects Migration (No dblink required)
-- Copy-paste data manually or use CSV export/import
-- =====================================================

-- =====================================================
-- STEP 1: Export Projects from DevInVest
-- =====================================================
-- Run this in DevInVest database, copy the results

SELECT 
  'INSERT INTO projects (name, location_city, location_state, location_country, status, developer_id, start_date, planned_end_date, total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur, description, permit_id, kfw_program, esg_rating, is_public_to_investors, created_at, updated_at) VALUES (' ||
  quote_literal(name) || ', ' ||
  quote_literal(location_city) || ', ' ||
  quote_literal(location_state) || ', ' ||
  quote_literal(COALESCE(location_country, 'Germany')) || ', ' ||
  quote_literal(COALESCE(status, 'planning')) || ', ' ||
  'NULL' || ', ' ||  -- developer_id - UPDATE THIS MANUALLY!
  COALESCE(quote_literal(start_date::TEXT), 'NULL') || ', ' ||
  COALESCE(quote_literal(planned_end_date::TEXT), 'NULL') || ', ' ||
  COALESCE(total_budget_eur::TEXT, '0') || ', ' ||
  COALESCE(soft_costs_eur::TEXT, '0') || ', ' ||
  COALESCE(hard_costs_eur::TEXT, '0') || ', ' ||
  COALESCE(contingency_eur::TEXT, '0') || ', ' ||
  COALESCE(quote_literal(description), 'NULL') || ', ' ||
  COALESCE(quote_literal(permit_id), 'NULL') || ', ' ||
  COALESCE(quote_literal(kfw_program), 'NULL') || ', ' ||
  COALESCE(quote_literal(esg_rating), 'NULL') || ', ' ||
  COALESCE(is_public_to_investors::TEXT, 'false') || ', ' ||
  quote_literal(created_at::TEXT) || ', ' ||
  quote_literal(updated_at::TEXT) ||
  ');' as insert_statement
FROM projects
ORDER BY created_at;

-- =====================================================
-- STEP 2: Get User Mappings
-- =====================================================
-- Run in DevInVest database:
SELECT 
  u.id as devinvest_user_id,
  u.email,
  p.name as user_name,
  ur.role
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;

-- Run in RealDev database:
SELECT 
  u.id as realdev_user_id,
  u.email,
  p.name as user_name,
  ur.role
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;

-- Match emails and note the ID mappings

-- =====================================================
-- STEP 3: Insert Projects into RealDev
-- =====================================================
-- Copy the INSERT statements from Step 1 and run in RealDev database
-- Then update developer_id manually (see Step 4)

-- Example (replace with actual data from Step 1):
INSERT INTO projects (
  name, location_city, location_state, location_country,
  status, developer_id, start_date, planned_end_date,
  total_budget_eur, soft_costs_eur, hard_costs_eur, contingency_eur,
  description, permit_id, kfw_program, esg_rating,
  is_public_to_investors, created_at, updated_at
) VALUES
  ('Project Name 1', 'Berlin', 'Berlin', 'Germany', 'planning', NULL, '2025-01-01', '2026-12-31', 1000000, 100000, 800000, 100000, 'Description', NULL, NULL, NULL, false, '2025-01-01 10:00:00', '2025-01-01 10:00:00'),
  ('Project Name 2', 'Munich', 'Bavaria', 'Germany', 'under_construction', NULL, '2024-06-01', '2025-12-31', 2000000, 200000, 1600000, 200000, 'Description', NULL, NULL, NULL, false, '2024-06-01 10:00:00', '2024-06-01 10:00:00');

-- =====================================================
-- STEP 4: Update developer_id
-- =====================================================
-- After inserting projects, update developer_id based on your user mapping

-- Example: Update developer_id for a project
-- Replace 'project-name' and 'city' with actual values
-- Replace 'user-id-here' with RealDev user ID from Step 2

UPDATE projects 
SET developer_id = '00000000-0000-0000-0000-000000000002'  -- Replace with RealDev user ID
WHERE name = 'Project Name' 
  AND location_city = 'City';

-- Or update all projects for a specific developer:
UPDATE projects p
SET developer_id = (
  SELECT id FROM auth.users 
  WHERE email = 'developer@realdev.de'  -- Replace with actual email
)
WHERE EXISTS (
  SELECT 1 FROM dblink(
    'dbname=devinvest host=localhost port=5432 user=postgres password=931139931Gu',
    'SELECT p2.name, p2.location_city, u.email FROM projects p2 INNER JOIN auth.users u ON p2.developer_id = u.id'
  ) AS devinvest_data(name TEXT, city TEXT, email TEXT)
  WHERE devinvest_data.name = p.name 
    AND devinvest_data.city = p.location_city
    AND devinvest_data.email = 'developer@realdev.de'  -- Match email
);

-- =====================================================
-- STEP 5: Migrate Units (Optional)
-- =====================================================
-- Export from DevInVest:
SELECT 
  'INSERT INTO units (project_id, unit_number, unit_type, floor, size_sqm, list_price_eur, status, created_at, updated_at) VALUES (' ||
  '(SELECT id FROM projects WHERE name = ' || quote_literal(p.name) || ' LIMIT 1), ' ||
  quote_literal(u.unit_number) || ', ' ||
  quote_literal(u.unit_type) || ', ' ||
  COALESCE(u.floor::TEXT, 'NULL') || ', ' ||
  COALESCE(u.size_sqm::TEXT, '0') || ', ' ||
  COALESCE(u.list_price_eur::TEXT, '0') || ', ' ||
  quote_literal(COALESCE(u.status, 'available')) || ', ' ||
  quote_literal(u.created_at::TEXT) || ', ' ||
  quote_literal(u.updated_at::TEXT) ||
  ');' as insert_statement
FROM units u
INNER JOIN projects p ON u.project_id = p.id
ORDER BY p.name, u.unit_number;

-- Copy the INSERT statements and run in RealDev database

-- =====================================================
-- STEP 6: Migrate Capital Stack (Optional)
-- =====================================================
-- Only if capital_stack table exists in DevInVest

-- Export from DevInVest:
SELECT 
  'INSERT INTO project_capital_stack (project_id, type, provider_name, committed_amount_eur, drawn_amount_eur, interest_rate, maturity_date, notes, created_at, updated_at) VALUES (' ||
  '(SELECT id FROM projects WHERE name = ' || quote_literal(p.name) || ' LIMIT 1), ' ||
  quote_literal(cs.type) || ', ' ||
  quote_literal(cs.provider_name) || ', ' ||
  COALESCE(cs.committed_amount_eur::TEXT, '0') || ', ' ||
  COALESCE(cs.drawn_amount_eur::TEXT, '0') || ', ' ||
  COALESCE(cs.interest_rate::TEXT, 'NULL') || ', ' ||
  COALESCE(quote_literal(cs.maturity_date::TEXT), 'NULL') || ', ' ||
  COALESCE(quote_literal(cs.notes), 'NULL') || ', ' ||
  quote_literal(cs.created_at::TEXT) || ', ' ||
  quote_literal(cs.updated_at::TEXT) ||
  ');' as insert_statement
FROM capital_stack cs
INNER JOIN projects p ON cs.project_id = p.id
ORDER BY p.name;

-- Copy the INSERT statements and run in RealDev database

-- =====================================================
-- VERIFICATION
-- =====================================================

-- Check projects
SELECT COUNT(*) as total_projects FROM projects;

-- Check projects without developer_id
SELECT COUNT(*) as projects_without_developer 
FROM projects 
WHERE developer_id IS NULL;

-- List projects needing developer_id update
SELECT 
  id,
  name,
  location_city,
  'UPDATE projects SET developer_id = ''<user-id>'' WHERE id = ''' || id || ''';' as update_query
FROM projects
WHERE developer_id IS NULL;
