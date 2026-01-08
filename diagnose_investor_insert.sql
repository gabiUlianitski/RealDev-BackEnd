-- =====================================================
-- Diagnose Investor Insert Issue
-- =====================================================

-- 1. Check if the user exists in auth.users
SELECT 
  'User Check' as check_type,
  id,
  email,
  LOWER(email) as email_lower,
  created_at
FROM auth.users 
WHERE LOWER(email) LIKE '%investor%'
ORDER BY email;

-- 2. Check if investor record already exists
SELECT 
  'Existing Investor Check' as check_type,
  i.id,
  p.email,
  i.investment_capacity_eur,
  i.created_at
FROM investors i
LEFT JOIN profiles p ON i.id = p.id
ORDER BY i.created_at;

-- 3. Test the subquery that should find the user
SELECT 
  'Subquery Test' as check_type,
  u.id,
  u.email
FROM auth.users u
WHERE LOWER(u.email) = LOWER('Investor@realdev.de');

-- 4. Check if investor exists for that user
SELECT 
  'Investor Exists Check' as check_type,
  i.id,
  p.email,
  CASE 
    WHEN i.id IS NOT NULL THEN 'Investor record EXISTS - this is why INSERT 0 0'
    ELSE 'Investor record DOES NOT EXIST'
  END as status
FROM auth.users u
LEFT JOIN investors i ON u.id = i.id
LEFT JOIN profiles p ON u.id = p.id
WHERE LOWER(u.email) = LOWER('Investor@realdev.de');
