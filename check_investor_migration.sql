-- =====================================================
-- Check Investor Migration Status
-- =====================================================

-- 1. Check if investors table exists and has data
SELECT 
  COUNT(*) as total_investors,
  COUNT(CASE WHEN id::text = 'USER_ID_HERE' THEN 1 END) as placeholder_count
FROM investors;

-- 2. Find RealDev user IDs by email (for updating the SQL file)
SELECT 
  id,
  email,
  raw_user_meta_data->>'name' as name
FROM auth.users 
WHERE email IN (
  'investor@mocap.de',
  'investor2@mocap.de',
  'investor3@mocap.de',
  'investor4@mocap.de'
)
ORDER BY email;

-- 3. Check if any investors were inserted (should show 0 if user IDs weren't updated)
SELECT 
  i.id,
  p.email,
  p.name,
  i.investment_capacity_eur
FROM investors i
LEFT JOIN profiles p ON i.id = p.id
ORDER BY i.created_at;

-- 4. Check for invalid UUIDs (should show rows with 'USER_ID_HERE' if not updated)
SELECT 
  id,
  CASE 
    WHEN id::text = 'USER_ID_HERE' THEN 'PLACEHOLDER_NOT_UPDATED'
    WHEN NOT EXISTS (SELECT 1 FROM auth.users WHERE id = investors.id) THEN 'USER_NOT_FOUND'
    ELSE 'VALID'
  END as status
FROM investors;
