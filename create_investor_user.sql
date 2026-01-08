-- =====================================================
-- Create/Update Investor User for RealDev
-- This script creates the investor user with a known password
-- =====================================================
-- Email: Investor@realdev.de
-- Password: investor123
-- =====================================================

-- Step 1: Create/Update the user in auth.users table
-- Password: investor123 (hashed with bcrypt, cost factor 10)
INSERT INTO auth.users (id, email, encrypted_password, raw_user_meta_data) 
VALUES (
  gen_random_uuid(),
  'Investor@realdev.de',
  crypt('investor123', gen_salt('bf')), -- Using PostgreSQL crypt function
  '{"name": "Investor User", "company_name": "RealDev Investments", "role": "investor"}'::jsonb
)
ON CONFLICT (email) DO UPDATE
SET 
  encrypted_password = crypt('investor123', gen_salt('bf')),
  raw_user_meta_data = EXCLUDED.raw_user_meta_data,
  updated_at = now();

-- Step 2: Get the user ID (needed for profile and role)
DO $$
DECLARE
  investor_user_id UUID;
BEGIN
  -- Get the user ID
  SELECT id INTO investor_user_id
  FROM auth.users
  WHERE LOWER(email) = LOWER('Investor@realdev.de');

  -- Step 3: Create/Update the profile
  INSERT INTO public.profiles (id, name, email, company_name, phone)
  VALUES (
    investor_user_id,
    'Investor User',
    'Investor@realdev.de',
    'RealDev Investments',
    '+49 30 00000001'
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    company_name = EXCLUDED.company_name,
    phone = EXCLUDED.phone,
    updated_at = now();

  -- Step 4: Assign investor role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (investor_user_id, 'investor')
  ON CONFLICT (user_id, role) DO NOTHING;

  RAISE NOTICE 'Investor user created/updated with ID: %', investor_user_id;
END $$;

-- Step 5: Verify the investor user was created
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
WHERE LOWER(u.email) = LOWER('Investor@realdev.de');

-- =====================================================
-- Investor User Credentials:
-- Email: Investor@realdev.de
-- Password: investor123
-- =====================================================
