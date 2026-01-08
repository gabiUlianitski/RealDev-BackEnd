-- =====================================================
-- Create Admin User for RealDev
-- Run this script directly in your PostgreSQL database
-- =====================================================

-- Admin User Credentials:
-- Email: admin@realdev.de
-- Password: admin123

-- Step 1: Create the user in auth.users table
INSERT INTO auth.users (id, email, encrypted_password, raw_user_meta_data) 
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'admin@realdev.de',
  '$2b$10$1b50p87b2P68FBsmnrYffOq.1uCZ.X24M.cCiN0FN1JoGMXEqCega', -- Password: admin123
  '{"name": "Admin User", "company_name": "RealDev Platform", "role": "admin"}'::jsonb
)
ON CONFLICT (email) DO UPDATE
SET encrypted_password = EXCLUDED.encrypted_password;

-- Step 2: Create the profile
INSERT INTO public.profiles (id, name, email, company_name, phone)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Admin User',
  'admin@realdev.de',
  'RealDev Platform',
  '+49 30 00000000'
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    email = EXCLUDED.email,
    company_name = EXCLUDED.company_name,
    phone = EXCLUDED.phone;

-- Step 3: Assign admin role
INSERT INTO public.user_roles (user_id, role)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'admin'
)
ON CONFLICT (user_id, role) DO NOTHING;

-- Verify the admin user was created
SELECT 
  p.email,
  p.name,
  p.company_name,
  ur.role,
  u.created_at
FROM public.profiles p
JOIN auth.users u ON p.id = u.id
JOIN public.user_roles ur ON u.id = ur.user_id
WHERE ur.role = 'admin';

-- Expected output:
-- email              | name        | company_name      | role  | created_at
-- -------------------+-------------+-------------------+-------+-------------------
-- admin@realdev.de   | Admin User  | RealDev Platform | admin | 2025-01-04 ...
