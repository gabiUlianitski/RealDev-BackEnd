-- =====================================================
-- Migration: Seed Admin User
-- Description: Creates a default admin user for testing
-- Date: 2025-01-04
-- Password: admin123
-- =====================================================

-- Create admin user
-- Password: admin123 (hashed with bcryptjs, cost factor 10)
INSERT INTO auth.users (id, email, encrypted_password, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-000000000001', 'admin@realdev.de', '$2b$10$1b50p87b2P68FBsmnrYffOq.1uCZ.X24M.cCiN0FN1JoGMXEqCega', '{"name": "Admin User", "company_name": "RealDev Platform", "role": "admin"}')
ON CONFLICT (email) DO NOTHING;

-- Create admin profile
INSERT INTO public.profiles (id, name, email, company_name, phone) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Admin User', 'admin@realdev.de', 'RealDev Platform', '+49 30 00000000')
ON CONFLICT (id) DO NOTHING;

-- Assign admin role
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-000000000001', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- =====================================================
-- Admin User Credentials:
-- Email: admin@realdev.de
-- Password: admin123
-- =====================================================
