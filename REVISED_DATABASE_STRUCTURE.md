# Revised Database Structure for Financial Model
## Simplified Approach - Minimize Tables

---

## 🎯 Principle: Only Create Tables for True 1-to-Many Relationships

**Key Insight:** Most financial model data can be stored in the `projects` table or as JSONB columns.

---

## 📊 Revised Structure

### 1. **Extend Existing `projects` Table** (Add Financial Model Columns)

```sql
-- Add financial model columns to existing projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS financial_model_data JSONB;

-- OR add specific columns for commonly queried fields:
ALTER TABLE projects ADD COLUMN IF NOT EXISTS 
  -- Assumptions (from Assumptions sheet)
  project_start_date DATE,
  project_end_date DATE,
  acquisition_cost_eur NUMERIC(15,2),
  purchase_price_eur NUMERIC(15,2),
  net_usable_area_sqm NUMERIC(10,2),
  gross_area_sqm NUMERIC(10,2),
  construction_area_sqm NUMERIC(10,2),
  
  -- Summary metrics (calculated, frequently accessed)
  gdc_eur NUMERIC(15,2), -- Gross Development Cost
  gdv_eur NUMERIC(15,2), -- Gross Development Value
  profit_before_tax_eur NUMERIC(15,2),
  roi_percent NUMERIC(5,2),
  
  -- Store complex/nested data as JSONB
  financial_model_data JSONB; -- Stores: assumptions, timeline, calculations, sensitivity, etc.
```

**JSONB Structure Example:**
```json
{
  "assumptions": {
    "project_start_date": "2025-12-31",
    "project_end_date": "2030-12-31",
    "acquisition": {
      "purchase_price": 23000000,
      "notary_fees": 50000,
      "real_estate_tax": 30000
    },
    "construction": {
      "planning": 500000,
      "renovation": 2000000,
      "project_management": 300000
    }
  },
  "timeline": {
    "quarters": ["2025-12-31", "2026-03-31", "2026-06-30", ...],
    "cost_distribution": {
      "acquisition": [100, 0, 0, 0, ...],
      "planning": [25, 25, 25, 25, ...],
      "construction": [0, 10, 20, 30, 20, 20, 0, ...]
    }
  },
  "calculations": {
    "cash_flow": [...],
    "irr": 12.5,
    "roi": 15.3
  },
  "sensitivity": {
    "scenarios": [
      {"name": "Base", "construction_cost_var": 0, "roi": 15.3},
      {"name": "-10%", "construction_cost_var": -0.1, "roi": 18.2},
      {"name": "+10%", "construction_cost_var": 0.1, "roi": 12.1}
    ]
  }
}
```

### 2. **Only Separate Table: `project_units_financial`** (1-to-Many)

```sql
-- This is the ONLY new table needed (1-to-many relationship)
CREATE TABLE IF NOT EXISTS project_units_financial (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  
  -- Tenant/Unit identification
  tenant_number TEXT,
  tenant_name TEXT,
  postal_code TEXT,
  city TEXT,
  street TEXT,
  location TEXT,
  rooms INTEGER,
  area_sqm NUMERIC(10,2),
  
  -- Rent (input)
  cold_rent_monthly_eur NUMERIC(10,2),
  utilities_monthly_eur NUMERIC(10,2),
  other_costs_monthly_eur NUMERIC(10,2),
  
  -- Rent (calculated)
  warm_rent_monthly_eur NUMERIC(10,2), -- = cold + utilities + other
  rent_per_sqm_eur NUMERIC(10,2), -- = cold_rent / area_sqm
  
  -- Classification (calculated)
  classification TEXT, -- 'free_to_sale', 'acceptable_rent', 'to_increase_rent'
  
  -- Market data
  market_price_eur NUMERIC(15,2),
  price_per_sqm_eur NUMERIC(10,2),
  
  -- Rent increases (calculated)
  new_legally_increased_rent_eur NUMERIC(10,2),
  rent_increase_2026_2028_eur NUMERIC(10,2),
  rent_increase_2029_2031_eur NUMERIC(10,2),
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_project_units_financial_project_id ON project_units_financial(project_id);
```

---

## ✅ Why This Approach is Better

### Advantages:

1. **Simpler Schema:** Only 1 new table instead of 5+
2. **Easier Queries:** Most data in one place (`projects` table)
3. **Flexible:** JSONB allows schema changes without migrations
4. **Performance:** Can index JSONB fields if needed
5. **Maintainable:** Less joins, simpler code

### When to Use JSONB vs Columns:

**Use Columns for:**
- Frequently queried/filtered fields (e.g., `project_start_date`, `gdc_eur`)
- Fields used in WHERE clauses
- Fields used in JOINs
- Simple scalar values

**Use JSONB for:**
- Complex nested structures (timeline distributions, calculations arrays)
- Rarely queried data
- Data that changes structure frequently
- Arrays/lists of related data

---

## 🔄 Migration Strategy

### Option A: Add Columns + JSONB (Recommended)

```sql
-- Migration: Add financial model support to projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS 
  -- Key dates
  project_start_date DATE,
  project_end_date DATE,
  
  -- Key financial metrics (commonly queried)
  acquisition_cost_eur NUMERIC(15,2),
  purchase_price_eur NUMERIC(15,2),
  gdc_eur NUMERIC(15,2),
  gdv_eur NUMERIC(15,2),
  roi_percent NUMERIC(5,2),
  
  -- All other financial model data as JSONB
  financial_model_data JSONB DEFAULT '{}'::jsonb;

-- Create index on JSONB for common queries
CREATE INDEX IF NOT EXISTS idx_projects_financial_model_data 
  ON projects USING GIN (financial_model_data);

-- Create the units table
CREATE TABLE IF NOT EXISTS project_units_financial (
  -- ... (as shown above)
);
```

### Option B: Pure JSONB (Simplest, but less queryable)

```sql
-- Just add one JSONB column
ALTER TABLE projects ADD COLUMN IF NOT EXISTS 
  financial_model_data JSONB DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_projects_financial_model_data 
  ON projects USING GIN (financial_model_data);
```

---

## 📝 Updated API Structure

### Backend Endpoints (Simplified)

```javascript
// Get/Update financial model data
GET    /api/projects/:id/financial-model
PUT    /api/projects/:id/financial-model
PATCH  /api/projects/:id/financial-model  // Partial update

// Units CRUD (only separate table)
GET    /api/projects/:id/financial-model/units
POST   /api/projects/:id/financial-model/units
PUT    /api/projects/:id/financial-model/units/:unitId
DELETE /api/projects/:id/financial-model/units/:unitId

// Calculations (trigger recalculation)
POST   /api/projects/:id/financial-model/calculate
```

### Example API Response

```json
{
  "project_id": "uuid",
  "project_start_date": "2025-12-31",
  "project_end_date": "2030-12-31",
  "gdc_eur": 25000000,
  "gdv_eur": 30000000,
  "roi_percent": 15.3,
  "financial_model_data": {
    "assumptions": { ... },
    "timeline": { ... },
    "calculations": { ... },
    "sensitivity": { ... }
  },
  "units": [
    {
      "id": "uuid",
      "tenant_name": "John Doe",
      "area_sqm": 75.5,
      "cold_rent_monthly_eur": 850,
      ...
    }
  ]
}
```

---

## 🎯 Summary

**Final Structure:**
- ✅ **Extend `projects` table** with financial model columns + JSONB
- ✅ **One new table:** `project_units_financial` (1-to-many)
- ❌ **No separate tables** for timeline, calculations, sensitivity, etc.

**Benefits:**
- Simpler database schema
- Easier to maintain
- Flexible for future changes
- Still performant with proper indexing

---

**Recommendation:** Use Option A (columns for key fields + JSONB for complex data)
