-- =====================================================
-- Migration: Add Financial Model Support
-- Description: Extends projects table with financial model data and creates units table
-- Date: 2025-01-04
-- Dependencies: Requires migrations 001 and 002 to be run first
-- =====================================================

-- =====================================================
-- EXTEND PROJECTS TABLE
-- =====================================================

-- Add key financial model columns to projects table
-- These are frequently queried fields, so we store them as columns for better performance

ALTER TABLE public.projects 
  ADD COLUMN IF NOT EXISTS project_start_date DATE,
  ADD COLUMN IF NOT EXISTS project_end_date DATE,
  ADD COLUMN IF NOT EXISTS acquisition_cost_eur NUMERIC(15,2),
  ADD COLUMN IF NOT EXISTS purchase_price_eur NUMERIC(15,2),
  ADD COLUMN IF NOT EXISTS net_usable_area_sqm NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS gross_area_sqm NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS construction_area_sqm NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS gdc_eur NUMERIC(15,2), -- Gross Development Cost
  ADD COLUMN IF NOT EXISTS gdv_eur NUMERIC(15,2), -- Gross Development Value
  ADD COLUMN IF NOT EXISTS profit_before_tax_eur NUMERIC(15,2),
  ADD COLUMN IF NOT EXISTS roi_percent NUMERIC(5,2), -- Return on Investment percentage
  ADD COLUMN IF NOT EXISTS financial_model_data JSONB DEFAULT '{}'::jsonb;

-- Add comment explaining the JSONB column structure
COMMENT ON COLUMN public.projects.financial_model_data IS 
'Stores complex financial model data as JSONB. Structure:
{
  "assumptions": {
    "acquisition": {...},
    "construction": {...},
    "financing": {...}
  },
  "timeline": {
    "quarters": ["2025-12-31", ...],
    "cost_distribution": {...}
  },
  "calculations": {
    "cash_flow": [...],
    "irr": 12.5
  },
  "sensitivity": {
    "scenarios": [...]
  }
}';

-- Create GIN index on JSONB column for efficient querying
CREATE INDEX IF NOT EXISTS idx_projects_financial_model_data 
  ON public.projects USING GIN (financial_model_data);

-- Create indexes on frequently queried financial columns
CREATE INDEX IF NOT EXISTS idx_projects_gdc_eur ON public.projects(gdc_eur) WHERE gdc_eur IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_projects_roi_percent ON public.projects(roi_percent) WHERE roi_percent IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_projects_project_start_date ON public.projects(project_start_date) WHERE project_start_date IS NOT NULL;

-- =====================================================
-- CREATE PROJECT UNITS FINANCIAL TABLE
-- =====================================================
-- This is the ONLY new table needed (1-to-many relationship: project -> units)

CREATE TABLE IF NOT EXISTS public.project_units_financial (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  
  -- Tenant/Unit identification
  tenant_number TEXT,
  tenant_name TEXT,
  postal_code TEXT,
  city TEXT,
  street TEXT,
  location TEXT, -- Location within building (e.g., "Ground floor", "Apartment 3B")
  rooms INTEGER,
  area_sqm NUMERIC(10,2) NOT NULL,
  
  -- Rent (input fields)
  cold_rent_monthly_eur NUMERIC(10,2) DEFAULT 0,
  utilities_monthly_eur NUMERIC(10,2) DEFAULT 0,
  other_costs_monthly_eur NUMERIC(10,2) DEFAULT 0,
  
  -- Rent (calculated fields - can be computed on insert/update)
  warm_rent_monthly_eur NUMERIC(10,2) DEFAULT 0, -- = cold_rent + utilities + other_costs
  rent_per_sqm_eur NUMERIC(10,2) DEFAULT 0, -- = cold_rent / area_sqm
  
  -- Classification (calculated based on rent thresholds)
  classification TEXT, -- 'free_to_sale', 'acceptable_rent', 'to_increase_rent'
  
  -- Market data
  market_price_eur NUMERIC(15,2),
  price_per_sqm_eur NUMERIC(10,2), -- = market_price / area_sqm
  
  -- Rent increases (calculated projections)
  new_legally_increased_rent_eur NUMERIC(10,2),
  rent_increase_2026_2028_eur NUMERIC(10,2), -- 15% increase projection
  rent_increase_2029_2031_eur NUMERIC(10,2), -- 15% increase projection
  
  -- Additional metadata (flexible JSONB for any extra fields)
  metadata JSONB DEFAULT '{}'::jsonb,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================
-- INDEXES FOR PROJECT UNITS FINANCIAL
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_project_units_financial_project_id 
  ON public.project_units_financial(project_id);

CREATE INDEX IF NOT EXISTS idx_project_units_financial_tenant_number 
  ON public.project_units_financial(tenant_number) WHERE tenant_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_units_financial_classification 
  ON public.project_units_financial(classification) WHERE classification IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_units_financial_metadata 
  ON public.project_units_financial USING GIN (metadata);

-- =====================================================
-- TRIGGERS FOR UPDATED_AT
-- =====================================================

-- Add updated_at trigger for project_units_financial
DROP TRIGGER IF EXISTS update_project_units_financial_updated_at ON public.project_units_financial;
CREATE TRIGGER update_project_units_financial_updated_at
  BEFORE UPDATE ON public.project_units_financial
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- FUNCTIONS FOR CALCULATED FIELDS (Optional - can be done in application layer)
-- =====================================================

-- Function to calculate warm rent (can be called on insert/update)
CREATE OR REPLACE FUNCTION public.calculate_warm_rent(
  cold_rent NUMERIC,
  utilities NUMERIC,
  other_costs NUMERIC
) RETURNS NUMERIC AS $$
BEGIN
  RETURN COALESCE(cold_rent, 0) + COALESCE(utilities, 0) + COALESCE(other_costs, 0);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to calculate rent per sqm
CREATE OR REPLACE FUNCTION public.calculate_rent_per_sqm(
  rent NUMERIC,
  area_sqm NUMERIC
) RETURNS NUMERIC AS $$
BEGIN
  IF area_sqm IS NULL OR area_sqm = 0 THEN
    RETURN 0;
  END IF;
  RETURN COALESCE(rent, 0) / area_sqm;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to classify unit based on rent per sqm
-- Threshold: 9 EUR/sqm * 0.95 = 8.55 EUR/sqm (from Excel formula: N2/9>=0.95)
CREATE OR REPLACE FUNCTION public.classify_unit(
  rent_per_sqm NUMERIC,
  cold_rent NUMERIC
) RETURNS TEXT AS $$
BEGIN
  IF cold_rent IS NULL OR cold_rent = 0 THEN
    RETURN 'free_to_sale';
  ELSIF rent_per_sqm >= 8.55 THEN -- 9 * 0.95
    RETURN 'acceptable_rent';
  ELSE
    RETURN 'to_increase_rent';
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Trigger to auto-calculate fields on insert/update (optional)
CREATE OR REPLACE FUNCTION public.update_project_unit_calculations()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate warm rent
  NEW.warm_rent_monthly_eur := public.calculate_warm_rent(
    NEW.cold_rent_monthly_eur,
    NEW.utilities_monthly_eur,
    NEW.other_costs_monthly_eur
  );
  
  -- Calculate rent per sqm
  NEW.rent_per_sqm_eur := public.calculate_rent_per_sqm(
    NEW.cold_rent_monthly_eur,
    NEW.area_sqm
  );
  
  -- Classify unit
  NEW.classification := public.classify_unit(
    NEW.rent_per_sqm_eur,
    NEW.cold_rent_monthly_eur
  );
  
  -- Calculate price per sqm if market price exists
  IF NEW.market_price_eur IS NOT NULL AND NEW.area_sqm > 0 THEN
    NEW.price_per_sqm_eur := NEW.market_price_eur / NEW.area_sqm;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger
DROP TRIGGER IF EXISTS trigger_update_project_unit_calculations ON public.project_units_financial;
CREATE TRIGGER trigger_update_project_unit_calculations
  BEFORE INSERT OR UPDATE ON public.project_units_financial
  FOR EACH ROW EXECUTE FUNCTION public.update_project_unit_calculations();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE public.project_units_financial IS 'Financial data for individual units/tenants in a project (1-to-many relationship with projects)';
COMMENT ON COLUMN public.project_units_financial.classification IS 'Unit classification: free_to_sale (no rent), acceptable_rent (>=8.55 EUR/sqm), to_increase_rent (<8.55 EUR/sqm)';
COMMENT ON COLUMN public.project_units_financial.rent_increase_2026_2028_eur IS 'Projected rent with 15% increase for period 2026-2028';
COMMENT ON COLUMN public.project_units_financial.rent_increase_2029_2031_eur IS 'Projected rent with 15% increase for period 2029-2031';

-- =====================================================
-- VERIFICATION QUERIES (Run these after migration to verify)
-- =====================================================

-- Check if columns were added
-- SELECT column_name, data_type 
-- FROM information_schema.columns 
-- WHERE table_schema = 'public' 
--   AND table_name = 'projects' 
--   AND column_name IN ('financial_model_data', 'gdc_eur', 'roi_percent');

-- Check if table was created
-- SELECT table_name 
-- FROM information_schema.tables 
-- WHERE table_schema = 'public' 
--   AND table_name = 'project_units_financial';

-- Check if indexes were created
-- SELECT indexname 
-- FROM pg_indexes 
-- WHERE schemaname = 'public' 
--   AND tablename IN ('projects', 'project_units_financial');
