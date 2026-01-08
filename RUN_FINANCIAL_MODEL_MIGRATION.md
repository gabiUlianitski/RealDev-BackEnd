# How to Run Financial Model Migration

## 📋 Migration File
**File:** `migrations/004_add_financial_model.sql`

## ✅ Prerequisites
Make sure you've already run:
- ✅ `001_create_auth_tables.sql`
- ✅ `002_create_core_tables.sql`
- ✅ `003_seed_admin_user.sql` (optional)

## 🚀 Steps to Run

### Step 1: Open pgAdmin
1. Open pgAdmin
2. Connect to your PostgreSQL server
3. Expand **Databases** → **RealDev**

### Step 2: Open Query Tool
1. Right-click on **RealDev** database
2. Select **Query Tool**

### Step 3: Open Migration File
1. In Query Tool, click **File** → **Open** (or press `Ctrl+O`)
2. Navigate to: `C:\python\RealDev-BackEnd\migrations\004_add_financial_model.sql`
3. Click **Open**

### Step 4: Execute Migration
1. Click **Execute** button (or press `F5`)
2. Wait for completion
3. Check the **Messages** tab for any errors

### Step 5: Verify (Optional)
Run these queries to verify everything was created:

```sql
-- Check if columns were added to projects table
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'projects' 
  AND column_name IN ('financial_model_data', 'gdc_eur', 'roi_percent', 'project_start_date');

-- Check if project_units_financial table was created
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name = 'project_units_financial';

-- Check if indexes were created
SELECT indexname 
FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename IN ('projects', 'project_units_financial')
ORDER BY tablename, indexname;
```

## 📊 What This Migration Does

### 1. Extends `projects` Table
Adds columns for:
- Key dates (`project_start_date`, `project_end_date`)
- Financial metrics (`gdc_eur`, `gdv_eur`, `roi_percent`)
- Area measurements (`net_usable_area_sqm`, `gross_area_sqm`, etc.)
- JSONB column (`financial_model_data`) for complex nested data

### 2. Creates `project_units_financial` Table
New table for storing unit/tenant financial data (1-to-many relationship)

### 3. Creates Indexes
- GIN index on JSONB column for efficient queries
- Indexes on frequently queried columns
- Indexes on foreign keys

### 4. Creates Functions & Triggers
- Auto-calculation functions for rent, classification, etc.
- Trigger to auto-update calculated fields on insert/update

## ⚠️ Notes

- **Idempotent:** Safe to run multiple times (uses `IF NOT EXISTS`)
- **Backward Compatible:** Doesn't break existing functionality
- **Optional Triggers:** Calculated fields can also be computed in application layer

## 🔄 After Migration

1. **Restart Backend Server** (if running)
2. **Update API Routes** to use new columns/table
3. **Update Frontend** to use new financial model structure

## ❓ Troubleshooting

### Error: "relation 'projects' does not exist"
- **Solution:** Run `002_create_core_tables.sql` first

### Error: "function 'update_updated_at_column' does not exist"
- **Solution:** Run `002_create_core_tables.sql` first (it creates this function)

### Error: "permission denied"
- **Solution:** Make sure you're connected as a user with CREATE privileges (use `postgres` superuser)

## 📝 Next Steps

After running this migration:
1. Update backend API routes to handle financial model data
2. Create frontend forms for financial model input
3. Implement calculation engine for Excel formulas
