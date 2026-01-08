# 🗄️ Database Migration Guide

## ⚠️ Error: "relation 'projects' does not exist"

This error means the database tables haven't been created yet. You need to run the migration scripts.

---

## 📋 Step-by-Step Instructions

### Step 1: Open PostgreSQL Client

**Option A: pgAdmin**
1. Open pgAdmin
2. Connect to your PostgreSQL server
3. Expand "Databases"
4. Right-click on `RealDev` database
5. Select "Query Tool"

**Option B: psql Command Line**
```bash
psql -U postgres -d RealDev
```

---

### Step 2: Run Migrations in Order

#### Migration 1: Authentication Tables
**File:** `C:\python\RealDev-BackEnd\migrations\001_create_auth_tables.sql`

**What it creates:**
- `auth` schema
- `auth.users` table
- `public.profiles` table
- `public.user_roles` table
- `app_role` enum type
- Functions and triggers

**How to run:**
1. In Query Tool, click "Open File" (or File → Open)
2. Navigate to: `C:\python\RealDev-BackEnd\migrations\001_create_auth_tables.sql`
3. Click "Execute" (F5) or press F5

**Expected output:**
- Should complete without errors
- You may see "NOTICE" messages (these are fine)

---

#### Migration 2: Core Tables
**File:** `C:\python\RealDev-BackEnd\migrations\002_create_core_tables.sql`

**What it creates:**
- `projects` table ⭐ (This fixes your error!)
- `project_capital_stack` table
- `project_updates` table
- `units` table
- `investor_positions` table
- `broker_mandates` table
- All necessary enums, indexes, and triggers

**How to run:**
1. In Query Tool, click "Open File"
2. Navigate to: `C:\python\RealDev-BackEnd\migrations\002_create_core_tables.sql`
3. Click "Execute" (F5)

**Expected output:**
- Should complete without errors
- Tables created successfully

---

#### Migration 3: Create Admin User (Optional)
**File:** `C:\python\RealDev-BackEnd\create_admin_user.sql`

**What it creates:**
- Admin user: `admin@realdev.de` / `admin123`

**How to run:**
1. In Query Tool, click "Open File"
2. Navigate to: `C:\python\RealDev-BackEnd\create_admin_user.sql`
3. Click "Execute" (F5)

---

### Step 3: Verify Tables Were Created

Run this query to verify:

```sql
-- Check all tables exist
SELECT table_schema, table_name 
FROM information_schema.tables 
WHERE table_schema IN ('auth', 'public')
  AND table_name IN (
    'users', 'profiles', 'user_roles',
    'projects', 'project_capital_stack', 'project_updates',
    'units', 'investor_positions', 'broker_mandates'
  )
ORDER BY table_schema, table_name;
```

**Expected result:** Should show 9 tables

---

### Step 4: Restart Backend Server

After running migrations:

1. **Stop the backend** (Ctrl+C in backend terminal)
2. **Restart it:**
   ```bash
   cd C:\python\RealDev-BackEnd
   npm run dev
   ```

3. **Refresh your browser** - the dashboard should now load!

---

## ✅ Verification Checklist

- [ ] Migration 001 executed successfully
- [ ] Migration 002 executed successfully
- [ ] Admin user created (optional)
- [ ] Tables verified with SQL query
- [ ] Backend restarted
- [ ] Dashboard loads without errors

---

## 🐛 Troubleshooting

### Error: "relation already exists"
- **Solution:** This is fine - the migrations use `IF NOT EXISTS`, so they're safe to run multiple times
- Just continue with the next migration

### Error: "permission denied"
- **Solution:** Make sure you're connected as a user with CREATE privileges
- Try connecting as `postgres` superuser

### Error: "schema 'auth' does not exist"
- **Solution:** Make sure you ran Migration 001 first
- Migrations must be run in order

### Error: "extension 'uuid-ossp' does not exist"
- **Solution:** Run this first:
  ```sql
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  CREATE EXTENSION IF NOT EXISTS "pgcrypto";
  ```

---

## 📚 Quick Reference

**Migration Files Location:**
- `C:\python\RealDev-BackEnd\migrations\001_create_auth_tables.sql`
- `C:\python\RealDev-BackEnd\migrations\002_create_core_tables.sql`
- `C:\python\RealDev-BackEnd\create_admin_user.sql`

**Database Name:** `RealDev` (or `realdev` - match your `.env` file)

**After migrations:** Restart backend server to pick up the new tables!
