-- =====================================================
-- Check User Passwords in Database
-- =====================================================
-- This script checks which users exist and their email addresses
-- Note: Passwords are encrypted (hashed) so we can't see the actual passwords
-- =====================================================

-- Check all users and their roles
SELECT 
  u.id,
  u.email,
  CASE 
    WHEN u.encrypted_password IS NOT NULL AND LENGTH(u.encrypted_password) > 0 
    THEN 'Password SET (encrypted)' 
    ELSE 'No password set' 
  END as password_status,
  ur.role,
  p.name,
  p.company_name,
  u.created_at
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;

-- Specifically check for the three main users
SELECT 
  'Admin User' as user_type,
  u.email,
  CASE 
    WHEN u.encrypted_password IS NOT NULL AND LENGTH(u.encrypted_password) > 0 
    THEN 'Password SET' 
    ELSE 'No password' 
  END as password_status,
  ur.role
FROM auth.users u
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE LOWER(u.email) = LOWER('admin@realdev.de')

UNION ALL

SELECT 
  'Developer User' as user_type,
  u.email,
  CASE 
    WHEN u.encrypted_password IS NOT NULL AND LENGTH(u.encrypted_password) > 0 
    THEN 'Password SET' 
    ELSE 'No password' 
  END as password_status,
  ur.role
FROM auth.users u
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE LOWER(u.email) = LOWER('developer@realdev.de')

UNION ALL

SELECT 
  'Investor User' as user_type,
  u.email,
  CASE 
    WHEN u.encrypted_password IS NOT NULL AND LENGTH(u.encrypted_password) > 0 
    THEN 'Password SET' 
    ELSE 'No password' 
  END as password_status,
  ur.role
FROM auth.users u
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE LOWER(u.email) = LOWER('Investor@realdev.de');
