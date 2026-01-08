-- =====================================================
-- Create Developer User
-- =====================================================
-- This script creates a developer user for testing
-- Email: developer@realdev.de
-- Password: developer123
-- =====================================================

-- Create developer user in auth.users
INSERT INTO auth.users (
  id,
  email,
  encrypted_password,
  raw_user_meta_data,
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  'developer@realdev.de',
  crypt('developer123', gen_salt('bf')),
  '{"name": "Developer User", "company_name": "RealDev Development", "phone": "+49 123 456789"}'::jsonb,
  now(),
  now()
)
ON CONFLICT (email) DO NOTHING
RETURNING id;

-- Get the user ID (if we just created it)
DO $$
DECLARE
  dev_user_id UUID;
BEGIN
  -- Get the user ID
  SELECT id INTO dev_user_id
  FROM auth.users
  WHERE email = 'developer@realdev.de';

  -- Create developer profile
  INSERT INTO public.profiles (id, name, email, company_name, phone)
  VALUES (
    dev_user_id,
    'Developer User',
    'developer@realdev.de',
    'RealDev Development',
    '+49 123 456789'
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    company_name = EXCLUDED.company_name,
    phone = EXCLUDED.phone,
    updated_at = now();

  -- Assign developer role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (dev_user_id, 'developer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RAISE NOTICE 'Developer user created/updated with ID: %', dev_user_id;
END $$;

-- Verify the user was created
SELECT 
  u.id,
  u.email,
  p.name,
  p.company_name,
  ur.role
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE u.email = 'developer@realdev.de';
