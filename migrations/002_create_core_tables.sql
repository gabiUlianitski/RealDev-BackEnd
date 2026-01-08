-- =====================================================
-- Migration: Create Core Tables for Role-Based Pages
-- Description: Creates projects, project_capital_stack, project_updates, units, investor_positions, broker_mandates
-- Date: 2025-01-04
-- Note: Does NOT include project_bids, marketplace_investors, marketplace_brokers (removed per requirements)
-- =====================================================

-- =====================================================
-- ENUMS (Verify they exist, create if not)
-- =====================================================

-- Project status enum (should already exist, but verify)
DO $$ BEGIN
  CREATE TYPE public.project_status AS ENUM ('planning', 'permitted', 'fundraising', 'under_construction', 'completed', 'sold');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Schedule status enum
DO $$ BEGIN
  CREATE TYPE public.schedule_status AS ENUM ('on_track', 'delayed', 'critical');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Budget status enum
DO $$ BEGIN
  CREATE TYPE public.budget_status AS ENUM ('on_budget', 'over_budget', 'under_budget');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Capital type enum
DO $$ BEGIN
  CREATE TYPE public.capital_type AS ENUM ('equity', 'mezzanine_debt', 'senior_debt');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Unit type enum
DO $$ BEGIN
  CREATE TYPE public.unit_type AS ENUM ('apartment', 'retail', 'office', 'parking');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Unit status enum
DO $$ BEGIN
  CREATE TYPE public.unit_status AS ENUM ('available', 'reserved', 'sold');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Instrument type enum
DO $$ BEGIN
  CREATE TYPE public.instrument_type AS ENUM ('equity', 'loan', 'tokenized_share');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Broker scope enum
DO $$ BEGIN
  CREATE TYPE public.broker_scope AS ENUM ('sell_units', 'raise_equity', 'raise_debt');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =====================================================
-- TABLES
-- =====================================================

-- Projects table
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location_city TEXT NOT NULL,
  location_state TEXT NOT NULL,
  location_country TEXT NOT NULL DEFAULT 'Germany',
  status public.project_status NOT NULL DEFAULT 'planning',
  developer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  start_date DATE,
  planned_end_date DATE,
  actual_end_date DATE,
  total_budget_eur NUMERIC(15,2) DEFAULT 0,
  soft_costs_eur NUMERIC(15,2) DEFAULT 0,
  hard_costs_eur NUMERIC(15,2) DEFAULT 0,
  contingency_eur NUMERIC(15,2) DEFAULT 0,
  description TEXT,
  permit_id TEXT,
  kfw_program TEXT,
  esg_rating TEXT,
  is_public_to_investors BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Project capital stack table
CREATE TABLE IF NOT EXISTS public.project_capital_stack (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  type public.capital_type NOT NULL,
  provider_name TEXT NOT NULL,
  committed_amount_eur NUMERIC(15,2) NOT NULL DEFAULT 0,
  drawn_amount_eur NUMERIC(15,2) NOT NULL DEFAULT 0,
  interest_rate NUMERIC(5,2),
  maturity_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Project updates table
CREATE TABLE IF NOT EXISTS public.project_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  update_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL,
  text TEXT,
  percent_complete_overall INTEGER DEFAULT 0 CHECK (percent_complete_overall >= 0 AND percent_complete_overall <= 100),
  schedule_status public.schedule_status DEFAULT 'on_track',
  budget_status public.budget_status DEFAULT 'on_budget',
  image_urls TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Units table
CREATE TABLE IF NOT EXISTS public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  unit_number TEXT NOT NULL,
  unit_type public.unit_type NOT NULL,
  floor INTEGER,
  size_sqm NUMERIC(10,2),
  list_price_eur NUMERIC(15,2),
  status public.unit_status NOT NULL DEFAULT 'available',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Investor positions table (for tracking investments, NOT bids)
CREATE TABLE IF NOT EXISTS public.investor_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  invested_amount_eur NUMERIC(15,2) NOT NULL DEFAULT 0,
  instrument_type public.instrument_type NOT NULL,
  expected_irr NUMERIC(5,2),
  expected_exit_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (investor_id, project_id)
);

-- Broker mandates table
CREATE TABLE IF NOT EXISTS public.broker_mandates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  broker_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  scope public.broker_scope NOT NULL,
  commission_structure TEXT,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_exclusive BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================
-- INDEXES (for performance)
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_projects_developer_id ON public.projects(developer_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_project_capital_stack_project_id ON public.project_capital_stack(project_id);
CREATE INDEX IF NOT EXISTS idx_project_updates_project_id ON public.project_updates(project_id);
CREATE INDEX IF NOT EXISTS idx_units_project_id ON public.units(project_id);
CREATE INDEX IF NOT EXISTS idx_investor_positions_investor_id ON public.investor_positions(investor_id);
CREATE INDEX IF NOT EXISTS idx_investor_positions_project_id ON public.investor_positions(project_id);
CREATE INDEX IF NOT EXISTS idx_broker_mandates_broker_id ON public.broker_mandates(broker_id);
CREATE INDEX IF NOT EXISTS idx_broker_mandates_project_id ON public.broker_mandates(project_id);

-- =====================================================
-- TRIGGERS (for updated_at)
-- =====================================================

-- Ensure update_updated_at_column function exists (should already exist from auth migration)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
DROP TRIGGER IF EXISTS update_projects_updated_at ON public.projects;
CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_project_capital_stack_updated_at ON public.project_capital_stack;
CREATE TRIGGER update_project_capital_stack_updated_at
  BEFORE UPDATE ON public.project_capital_stack
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_units_updated_at ON public.units;
CREATE TRIGGER update_units_updated_at
  BEFORE UPDATE ON public.units
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_investor_positions_updated_at ON public.investor_positions;
CREATE TRIGGER update_investor_positions_updated_at
  BEFORE UPDATE ON public.investor_positions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_broker_mandates_updated_at ON public.broker_mandates;
CREATE TRIGGER update_broker_mandates_updated_at
  BEFORE UPDATE ON public.broker_mandates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE public.projects IS 'Construction projects managed by developers';
COMMENT ON TABLE public.project_capital_stack IS 'Capital structure for projects (equity, debt)';
COMMENT ON TABLE public.project_updates IS 'Progress updates for projects';
COMMENT ON TABLE public.units IS 'Units/units within projects (apartments, retail, office, parking)';
COMMENT ON TABLE public.investor_positions IS 'Investor positions/investments in projects (NOT bids)';
COMMENT ON TABLE public.broker_mandates IS 'Broker assignments to projects';
