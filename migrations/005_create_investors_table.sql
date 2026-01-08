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
