-- =====================================================
-- Find RealDev Investor User ID
-- =====================================================

SELECT 
  id,
  email,
  raw_user_meta_data->>'name' as name,
  created_at
FROM auth.users 
WHERE LOWER(email) = LOWER('Investor@realdev.de');

-- Copy the id value from the result above and use it in the migration file
