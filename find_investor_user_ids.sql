-- =====================================================
-- Find RealDev User IDs for Investors
-- Run this query first to get the user IDs, then update the SQL file
-- =====================================================

SELECT 
  id,
  email,
  raw_user_meta_data->>'name' as name,
  created_at
FROM auth.users 
WHERE email IN (
  'investor@mocap.de',
  'investor2@mocap.de',
  'investor3@mocap.de',
  'investor4@mocap.de'
)
ORDER BY email;

-- Copy the id values from the results above and replace 'USER_ID_HERE' 
-- in the 005_create_and_migrate_investors.sql file
