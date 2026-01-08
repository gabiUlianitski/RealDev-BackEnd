-- =====================================================
-- Complete Investors Migration
-- This file contains:
--   1. CREATE TABLE statement for investors
--   2. INSERT statements for all investors from DevInVest
-- Generated:
2026-01-05T19:17:27.477Z
-- =====================================================

-- IMPORTANT: Before running this file, ensure:
--   1. Users exist in RealDev auth.users table (matched by email)
--   2. Users have the investor role in user_roles table
--   3. Update user_id values in INSERT statements to match RealDev user IDs
--
-- To find RealDev user_id by email:
--   SELECT id, email FROM auth.users WHERE email = 'investor@example.com';

-- =====================================================
-- PART 1: CREATE TABLE
-- =====================================================

-- =====================================================
-- Migration: Create Investors Table
-- Description: Creates a dedicated table for investor-specific information
-- Date: 2025-01-XX
-- =====================================================

-- Create risk_appetite enum if it doesn't exist
DO $$ BEGIN
  CREATE TYPE public.risk_appetite AS ENUM ('conservative', 'moderate', 'aggressive');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Create investors table
CREATE TABLE IF NOT EXISTS public.investors (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Investment capacity and limits
  investment_capacity_eur NUMERIC(15,2) DEFAULT 0,
  min_investment_eur NUMERIC(15,2) DEFAULT 0,
  max_investment_eur NUMERIC(15,2) DEFAULT 0,
  
  -- Property type preferences
  preferred_residential BOOLEAN DEFAULT false,
  preferred_commercial BOOLEAN DEFAULT false,
  preferred_mixed_use BOOLEAN DEFAULT false,
  
  -- Geographic preferences (stored as JSONB array)
  geographic_preferences TEXT[] DEFAULT ARRAY[]::TEXT[],
  
  -- Investment criteria
  risk_appetite public.risk_appetite DEFAULT 'moderate',
  min_expected_roi_percent NUMERIC(5,2),
  investment_horizon_months INTEGER,
  
  -- Availability and preferences
  available_for_new_investments BOOLEAN DEFAULT true,
  esg_preference BOOLEAN DEFAULT false,
  
  -- Additional information
  description TEXT,
  investment_criteria TEXT,
  
  -- Rating (calculated or manually set)
  rating NUMERIC(3,1) DEFAULT 0.0 CHECK (rating >= 0 AND rating <= 5.0),
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for common queries
CREATE INDEX IF NOT EXISTS idx_investors_available ON public.investors(available_for_new_investments);
CREATE INDEX IF NOT EXISTS idx_investors_risk_appetite ON public.investors(risk_appetite);
CREATE INDEX IF NOT EXISTS idx_investors_rating ON public.investors(rating DESC);

-- Add updated_at trigger
DROP TRIGGER IF EXISTS update_investors_updated_at ON public.investors;
CREATE TRIGGER update_investors_updated_at
  BEFORE UPDATE ON public.investors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.investors IS 'Investor-specific information: capacity, preferences, criteria, and investment profile';

-- =====================================================
-- NOTE: To migrate investor data from DevInVest:
-- =====================================================
-- 
-- Option 1: Use the automated Node.js script:
--   node migrate_investors_from_devinvest.js
-- 
-- Option 2: Generate INSERT statements:
--   node generate_investor_inserts.js > INVESTORS_INSERT_STATEMENTS.sql
--   Then update user_id values and execute the SQL file
-- 
-- See RUN_INVESTORS_MIGRATION.md for detailed instructions.
--


-- =====================================================
-- PART 2: INSERT INVESTOR DATA
-- =====================================================

-- Insert investor data for Investor@realdev.de
-- This uses a subquery to automatically find the user ID by email
-- If the investor already exists, it will update the record
INSERT INTO investors (
  id,
  investment_capacity_eur,
  min_investment_eur,
  max_investment_eur,
  preferred_residential,
  preferred_commercial,
  preferred_mixed_use,
  geographic_preferences,
  risk_appetite,
  min_expected_roi_percent,
  investment_horizon_months,
  available_for_new_investments,
  esg_preference,
  description,
  investment_criteria,
  rating,
  created_at,
  updated_at
)
SELECT 
  u.id,
  50000000.00,  -- investment_capacity_eur
  5000000.00,   -- min_investment_eur
  25000000.00,  -- max_investment_eur
  true,         -- preferred_residential
  true,         -- preferred_commercial
  false,        -- preferred_mixed_use
  ARRAY['Bavaria', 'Berlin', 'North Rhine-Westphalia'],  -- geographic_preferences
  'moderate'::public.risk_appetite,  -- risk_appetite
  12.00,        -- min_expected_roi_percent
  36,           -- investment_horizon_months
  true,         -- available_for_new_investments
  true,         -- esg_preference
  'Institutional investor focused on residential and commercial real estate in major German cities. ESG-focused investment strategy.',  -- description
  'Minimum 12% ROI, ESG compliant, prime locations only, experienced developers preferred',  -- investment_criteria
  4.50,         -- rating
  now(),        -- created_at (only used if inserting new record)
  now()         -- updated_at
FROM auth.users u
WHERE LOWER(u.email) = LOWER('Investor@realdev.de')
ON CONFLICT (id) DO UPDATE SET
  investment_capacity_eur = EXCLUDED.investment_capacity_eur,
  min_investment_eur = EXCLUDED.min_investment_eur,
  max_investment_eur = EXCLUDED.max_investment_eur,
  preferred_residential = EXCLUDED.preferred_residential,
  preferred_commercial = EXCLUDED.preferred_commercial,
  preferred_mixed_use = EXCLUDED.preferred_mixed_use,
  geographic_preferences = EXCLUDED.geographic_preferences,
  risk_appetite = EXCLUDED.risk_appetite,
  min_expected_roi_percent = EXCLUDED.min_expected_roi_percent,
  investment_horizon_months = EXCLUDED.investment_horizon_months,
  available_for_new_investments = EXCLUDED.available_for_new_investments,
  esg_preference = EXCLUDED.esg_preference,
  description = EXCLUDED.description,
  investment_criteria = EXCLUDED.investment_criteria,
  rating = EXCLUDED.rating,
  updated_at = now();

-- =====================================================
-- End of Migration
-- =====================================================

-- Verification queries:
-- SELECT COUNT(*) FROM investors;
-- SELECT i.id, p.email, p.name, i.investment_capacity_eur FROM investors i JOIN profiles p ON i.id = p.id;
