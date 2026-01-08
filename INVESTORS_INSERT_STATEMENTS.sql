[dotenv@17.2.3] injecting env (9) from .env -- tip: ΓÜÖ∩╕Å  override existing env vars with { override: true }
-- =====================================================
-- Investor Migration: INSERT Statements from DevInVest
-- Generated: 2026-01-05T19:09:17.540Z
-- =====================================================

-- IMPORTANT: Update user_id values to match RealDev user IDs
-- Find RealDev user_id by email: SELECT id, email FROM auth.users WHERE email = '...';

-- Found 4 investors in DevInVest

-- Investor: investor@mocap.de (DevInVest profile_id: 22222222-2222-2222-2222-222222222222)
-- TODO: Find RealDev user_id for email: investor@mocap.de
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
) VALUES (
  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for investor@mocap.de
  50000000.00,
  5000000.00,
  25000000.00,
  true,
  true,
  false,
  ARRAY['Bavaria', 'Berlin', 'North Rhine-Westphalia'],
  'moderate',
  12.00,
  36,
  true,
  true,
  'Institutional investor focused on residential and commercial real estate in major German cities. ESG-focused investment strategy.',
  'Minimum 12% ROI, ESG compliant, prime locations only, experienced developers preferred',
  4.50,
  '2025-12-28T07:13:31.462Z',
  '2025-12-29T19:05:03.784Z'
)
ON CONFLICT (id) DO NOTHING;

-- Investor: investor2@mocap.de (DevInVest profile_id: 388cd611-7768-4d53-9a3e-3abbb7f72a1b)
-- TODO: Find RealDev user_id for email: investor2@mocap.de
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
) VALUES (
  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for investor2@mocap.de
  75000000.00,
  10000000.00,
  40000000.00,
  true,
  true,
  false,
  ARRAY['Frankfurt', 'Hesse', 'North Rhine-Westphalia'],
  'aggressive',
  15.00,
  24,
  true,
  false,
  'Aggressive growth investor seeking high-return opportunities in prime German locations. Quick decision making.',
  'Minimum 15% ROI, prime locations, strong development teams, clear exit strategy',
  4.20,
  '2025-12-28T07:43:41.922Z',
  '2025-12-29T19:05:03.784Z'
)
ON CONFLICT (id) DO NOTHING;

-- Investor: investor3@mocap.de (DevInVest profile_id: 47adf726-075c-41be-9f14-3c47f542768d)
-- TODO: Find RealDev user_id for email: investor3@mocap.de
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
) VALUES (
  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for investor3@mocap.de
  30000000.00,
  2000000.00,
  15000000.00,
  true,
  false,
  true,
  ARRAY['Hamburg', 'Bremen', 'Lower Saxony'],
  'conservative',
  8.00,
  48,
  true,
  true,
  'Family office focused on stable, long-term residential investments in Northern Germany. ESG-compliant only.',
  'ESG certified projects, stable returns, experienced developers, long-term partnerships',
  4.60,
  '2025-12-28T07:43:41.926Z',
  '2025-12-29T19:05:03.784Z'
)
ON CONFLICT (id) DO NOTHING;

-- Investor: investor4@mocap.de (DevInVest profile_id: 7babf003-47fb-4121-80de-66cff37421c3)
-- TODO: Find RealDev user_id for email: investor4@mocap.de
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
) VALUES (
  'USER_ID_HERE', -- TODO: Replace with RealDev user_id for investor4@mocap.de
  100000000.00,
  15000000.00,
  50000000.00,
  true,
  true,
  true,
  ARRAY['Munich', 'Berlin', 'Frankfurt', 'Hamburg'],
  'moderate',
  10.00,
  36,
  true,
  true,
  'Institutional investor with Γé¼100M allocation for German real estate. Diversified portfolio strategy.',
  'Top 7 cities, minimum Γé¼15M projects, established developers, ESG preferred',
  4.80,
  '2025-12-28T07:43:41.928Z',
  '2025-12-29T19:05:03.784Z'
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- End of INSERT statements
-- =====================================================
