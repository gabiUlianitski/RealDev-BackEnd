# Excel Financial Model Implementation Plan
## Finmodel Gaggenau.xlsx Analysis & Implementation Strategy

---

## 📊 Executive Summary

**Excel File:** `Finmodel Gaggenau.xlsx`  
**Total Sheets:** 9  
**Total Input Fields:** ~3,398  
**Total Calculated Fields:** ~10,491  
**Complexity:** High - Real estate financial modeling with complex calculations

---

## 📋 Sheet-by-Sheet Analysis

### 1. **Lists** (Reference Data)
- **Purpose:** Timeline generation (quarterly dates)
- **Input Fields:** 2 (Start date)
- **Calculated Fields:** 36 (Date sequences using EDATE)
- **Implementation:** Simple date picker + auto-generate quarterly timeline

### 2. **Assumptions** (Core Input Sheet)
- **Purpose:** Main input form for project assumptions
- **Input Fields:** 104
- **Calculated Fields:** 127
- **Key Inputs:**
  - Project start/end dates
  - Acquisition costs
  - Construction costs breakdown
  - Area calculations (net usable, gross, etc.)
  - Financing assumptions
- **Implementation:** Multi-section form with validation

### 3. **Timeline** (Cost Timeline)
- **Purpose:** Quarterly cost distribution over project timeline
- **Input Fields:** 21 (Distribution percentages)
- **Calculated Fields:** 2,735 (Complex time-series calculations)
- **Key Features:**
  - Quarterly periods (Q1, Q2, Q3, Q4)
  - Cost allocation across phases
  - Date-based calculations
- **Implementation:** Timeline grid/table with percentage inputs

### 4. **Tenant List** (Unit/Resident Data)
- **Purpose:** Individual unit/tenant information
- **Input Fields:** 1,419
- **Calculated Fields:** 887
- **Key Fields:**
  - Tenant number, name, location
  - Unit size (sqm), rooms
  - Rent (cold, warm, utilities)
  - Rent per sqm calculations
  - Classification (free to sale, acceptable rent, to increase)
  - Market price lookups
- **Implementation:** Data table with CRUD operations

### 5. **Mietzuschuss** (Rent Subsidy)
- **Purpose:** Rent subsidy calculations and projections
- **Input Fields:** 1,613
- **Calculated Fields:** 2,149
- **Key Features:**
  - Current rent tracking
  - 15% rent increase projections (2026-2028, 2029-2031)
  - Subsidy calculations
  - Market price comparisons
- **Implementation:** Similar to Tenant List but focused on subsidies

### 6. **Rent Breakdown** (Summary View)
- **Purpose:** Aggregated rent income by category
- **Input Fields:** 17
- **Calculated Fields:** 109
- **Key Categories:**
  - Current cold rent (Living units, Parking)
  - New accrued rent
  - Subsidy calculations
  - Cash flow from sold units
- **Implementation:** Summary cards/tables

### 7. **Calculations** (Financial Calculations)
- **Purpose:** Core financial calculations and cash flows
- **Input Fields:** 32
- **Calculated Fields:** 4,295 (Most complex sheet!)
- **Key Sections:**
  - Investment phase (acquisition, planning, construction)
  - Operational phase (rental income, expenses)
  - Cash flow projections
  - IRR calculations
  - Bank repayment schedules
- **Implementation:** Read-only calculated view with input controls

### 8. **Sensitivity** (Scenario Analysis)
- **Purpose:** What-if analysis for different scenarios
- **Input Fields:** 154 (Scenario parameters)
- **Calculated Fields:** 36
- **Key Scenarios:**
  - Construction cost variations (-10%, -5%, 0%, +10%, +20%)
  - Impact on GDC, GDV, ROI
- **Implementation:** Scenario builder with sliders/inputs

### 9. **Summary** (Dashboard View)
- **Purpose:** High-level project financial summary
- **Input Fields:** 36
- **Calculated Fields:** 117
- **Key Metrics:**
  - Gross Development Cost (GDC)
  - Gross Development Value (GDV)
  - Profit before tax / ROI
  - Investor returns
  - Per sqm calculations
- **Implementation:** Dashboard with KPI cards

---

## 🗄️ Database Structure Recommendations

### ⚠️ REVISED APPROACH (Simplified - See REVISED_DATABASE_STRUCTURE.md)

**Key Principle:** Only create tables for true 1-to-many relationships. Most data can be stored in the `projects` table.

**Final Structure:**
- Extend `projects` table with financial model columns + JSONB
- Only 1 new table: `project_units_financial` (for tenants/units - 1-to-many)

### Option 1: Normalized Tables (Original - Too Complex)

```sql
-- Main project financial model table
CREATE TABLE project_financial_model (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  -- Assumptions
  project_start_date DATE,
  project_end_date DATE,
  acquisition_cost_eur NUMERIC(15,2),
  purchase_price_eur NUMERIC(15,2),
  net_usable_area_sqm NUMERIC(10,2),
  gross_area_sqm NUMERIC(10,2),
  construction_area_sqm NUMERIC(10,2),
  
  -- Timeline settings
  timeline_quarters JSONB, -- Array of quarterly dates
  
  -- Financial summary (calculated)
  gdc_eur NUMERIC(15,2),
  gdv_eur NUMERIC(15,2),
  profit_before_tax_eur NUMERIC(15,2),
  roi_percent NUMERIC(5,2),
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tenant/Unit data
CREATE TABLE project_units_financial (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  tenant_number TEXT,
  tenant_name TEXT,
  postal_code TEXT,
  city TEXT,
  street TEXT,
  location TEXT,
  rooms INTEGER,
  area_sqm NUMERIC(10,2),
  
  -- Rent
  cold_rent_monthly_eur NUMERIC(10,2),
  utilities_monthly_eur NUMERIC(10,2),
  other_costs_monthly_eur NUMERIC(10,2),
  warm_rent_monthly_eur NUMERIC(10,2), -- calculated
  
  -- Rent per sqm
  rent_per_sqm_eur NUMERIC(10,2), -- calculated
  
  -- Classification
  classification TEXT, -- 'free_to_sale', 'acceptable_rent', 'to_increase_rent'
  
  -- Market data
  market_price_eur NUMERIC(15,2),
  price_per_sqm_eur NUMERIC(10,2),
  
  -- Rent increases
  new_legally_increased_rent_eur NUMERIC(10,2),
  rent_increase_2026_2028_eur NUMERIC(10,2),
  rent_increase_2029_2031_eur NUMERIC(10,2),
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Timeline cost distribution
CREATE TABLE project_timeline_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  cost_category TEXT NOT NULL, -- 'acquisition', 'planning', 'construction', etc.
  quarter_date DATE NOT NULL,
  percentage NUMERIC(5,2), -- Distribution percentage
  amount_eur NUMERIC(15,2), -- calculated
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Financial calculations (stored for audit/history)
CREATE TABLE project_calculations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  calculation_type TEXT NOT NULL, -- 'cash_flow', 'irr', 'roi', etc.
  period_date DATE,
  value_eur NUMERIC(15,2),
  metadata JSONB, -- Additional calculation details
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Sensitivity scenarios
CREATE TABLE project_sensitivity_scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  scenario_name TEXT NOT NULL,
  construction_cost_variation NUMERIC(5,2), -- -0.1, -0.05, 0, 0.1, 0.2
  gdc_eur NUMERIC(15,2),
  gdv_eur NUMERIC(15,2),
  roi_percent NUMERIC(5,2),
  
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Option 2: JSONB Storage (Faster to implement, less queryable)

```sql
ALTER TABLE projects ADD COLUMN financial_model JSONB;
-- Store entire model as JSON for flexibility
```

**Recommendation:** Use Option 1 (Normalized) for better queryability and data integrity.

---

## 🎨 Frontend Implementation Structure

### Multi-Step Form Wizard (9 Steps)

```
Step 1: Project Basics (Assumptions - Basic Info)
  - Project name, dates
  - Location
  - Area calculations

Step 2: Acquisition & Costs (Assumptions - Financial)
  - Purchase price
  - Acquisition costs breakdown
  - Planning costs
  - Construction costs

Step 3: Timeline Setup (Timeline)
  - Quarterly timeline generation
  - Cost distribution percentages
  - Phase definitions

Step 4: Units/Tenants (Tenant List)
  - Add/edit/delete units
  - Bulk import option
  - Unit details (size, rent, location)

Step 5: Rent Subsidies (Mietzuschuss)
  - Current rent tracking
  - Rent increase projections
  - Subsidy calculations

Step 6: Rent Summary (Rent Breakdown)
  - Review aggregated rent data
  - Adjustments if needed

Step 7: Financial Calculations (Calculations - Read-only with controls)
  - Display calculated cash flows
  - IRR, ROI displays
  - Investment phase summary
  - Operational phase summary

Step 8: Sensitivity Analysis (Sensitivity)
  - Scenario builder
  - Construction cost variations
  - Impact visualization

Step 9: Summary & Review (Summary)
  - Final review of all inputs
  - Key metrics dashboard
  - Save project
```

---

## 🔧 Technical Implementation Details

### Backend API Endpoints Needed

```
POST   /api/projects/:id/financial-model/assumptions
GET    /api/projects/:id/financial-model/assumptions
PUT    /api/projects/:id/financial-model/assumptions

POST   /api/projects/:id/financial-model/timeline
GET    /api/projects/:id/financial-model/timeline

GET    /api/projects/:id/financial-model/units
POST   /api/projects/:id/financial-model/units
PUT    /api/projects/:id/financial-model/units/:unitId
DELETE /api/projects/:id/financial-model/units/:unitId
POST   /api/projects/:id/financial-model/units/bulk-import

GET    /api/projects/:id/financial-model/rent-breakdown
GET    /api/projects/:id/financial-model/calculations
POST   /api/projects/:id/financial-model/calculations/recalculate

GET    /api/projects/:id/financial-model/sensitivity
POST   /api/projects/:id/financial-model/sensitivity/scenarios

GET    /api/projects/:id/financial-model/summary
```

### Calculation Engine

Create a separate calculation service that:
1. Reads input data from database
2. Performs Excel-equivalent calculations
3. Stores results back to database
4. Can be triggered on-demand or on data changes

**Key Calculations:**
- Quarterly date generation (EDATE functions)
- Rent per sqm calculations
- Classification logic (rent thresholds)
- Cash flow projections
- IRR calculations (use financial library)
- ROI calculations
- Sensitivity scenario calculations

### Frontend Components Needed

1. **MultiStepWizard** - Container component
2. **AssumptionsForm** - Input form with sections
3. **TimelineGrid** - Interactive timeline with percentage inputs
4. **UnitsTable** - Data table with CRUD
5. **RentBreakdownCards** - Summary cards
6. **CalculationsView** - Read-only calculated values
7. **SensitivityBuilder** - Scenario builder
8. **SummaryDashboard** - Final review dashboard

---

## 📝 Input Fields Categorization

### Critical Inputs (Required)
- Project start/end dates
- Purchase price
- Area measurements
- Basic unit data

### Important Inputs (Recommended)
- Detailed cost breakdowns
- Timeline distributions
- Rent details per unit

### Optional Inputs
- Sensitivity scenarios
- Detailed tenant information
- Advanced calculations

---

## 🚀 Implementation Phases

### Phase 1: Core Structure (Week 1-2)
- [ ] Database schema creation
- [ ] Basic API endpoints
- [ ] Multi-step wizard shell
- [ ] Assumptions form (Step 1-2)

### Phase 2: Data Entry (Week 3-4)
- [ ] Timeline setup (Step 3)
- [ ] Units/Tenants CRUD (Step 4)
- [ ] Rent subsidies (Step 5)
- [ ] Rent breakdown (Step 6)

### Phase 3: Calculations (Week 5-6)
- [ ] Calculation engine implementation
- [ ] Financial calculations view (Step 7)
- [ ] Sensitivity analysis (Step 8)
- [ ] Summary dashboard (Step 9)

### Phase 4: Polish & Testing (Week 7-8)
- [ ] Validation & error handling
- [ ] Performance optimization
- [ ] Testing & bug fixes
- [ ] Documentation

---

## ⚠️ Challenges & Considerations

1. **Complex Calculations:** Many interdependent formulas - need robust calculation engine
2. **Data Volume:** 3,398+ input fields - need smart UI/UX to avoid overwhelming users
3. **Performance:** 10,491+ calculations - consider caching and background processing
4. **Excel Compatibility:** Users may want to export/import from Excel - consider ExcelJS library
5. **Validation:** Complex business rules (e.g., rent classification thresholds)
6. **Versioning:** Users may want to save multiple versions/scenarios

---

## 📚 Recommended Libraries

- **Frontend:**
  - `react-hook-form` - Form management
  - `react-table` or `@tanstack/react-table` - Data tables
  - `recharts` or `chart.js` - Charts/visualizations
  - `date-fns` - Date calculations
  - `exceljs` - Excel import/export

- **Backend:**
  - `financial` or `financejs` - Financial calculations (IRR, NPV)
  - `exceljs` - Excel parsing/generation
  - `pg` - PostgreSQL (already in use)

---

## 🎯 Next Steps

1. **Review this plan** with stakeholders
2. **Prioritize features** - which sheets are most critical?
3. **Create database migration** for financial model tables
4. **Start with Phase 1** - Core structure
5. **Iterate** based on user feedback

---

## 📄 Files Generated

- `excel_analysis.json` - Detailed field-by-field analysis
- `EXCEL_IMPLEMENTATION_PLAN.md` - This document

---

**Last Updated:** 2025-01-04  
**Analyzed By:** AI Assistant  
**Excel File:** `Finmodel Gaggenau.xlsx`
