# 🎯 Next Steps - Complete Setup Guide

## Overview
This guide will walk you through setting up the RealDev project database and getting everything running.

---

## 📋 Step-by-Step Instructions

### Step 1: Create the Database

1. **Open PostgreSQL** (pgAdmin or psql command line)

2. **Create the database** (if it doesn't exist):
   ```sql
   CREATE DATABASE "RealDev";
   ```
   ⚠️ **Important**: Use `"RealDev"` (with quotes) to preserve case sensitivity, or use `realdev` (lowercase) consistently.

3. **Connect to the database** you just created

---

### Step 2: Run Database Migrations

You need to run **TWO migration scripts in order**:

#### Migration 1: Authentication Tables
```sql
-- Run this file:
C:\python\RealDev-BackEnd\migrations\001_create_auth_tables.sql
```

**What it creates:**
- `auth` schema
- `auth.users` table (for login credentials)
- `public.profiles` table (user profiles)
- `public.user_roles` table (role assignments)
- `app_role` enum type
- Functions and triggers

**How to run:**
- **Option A (pgAdmin)**: Right-click on database → Query Tool → Open file → Execute
- **Option B (psql)**:
  ```bash
  psql -U postgres -d RealDev -f "C:\python\RealDev-BackEnd\migrations\001_create_auth_tables.sql"
  ```

#### Migration 2: Core Tables
```sql
-- Run this file:
C:\python\RealDev-BackEnd\migrations\002_create_core_tables.sql
```

**What it creates:**
- `projects` table
- `project_capital_stack` table
- `project_updates` table
- `units` table
- `investor_positions` table
- `broker_mandates` table
- All necessary enums, indexes, and triggers

**How to run:**
- Same as Migration 1, but use `002_create_core_tables.sql`

---

### Step 3: Verify Database Setup

Run this query to verify everything was created:

```sql
-- Check tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema IN ('auth', 'public')
ORDER BY table_schema, table_name;

-- Should show:
-- auth.users
-- public.profiles
-- public.user_roles
-- public.projects
-- public.project_capital_stack
-- public.project_updates
-- public.units
-- public.investor_positions
-- public.broker_mandates

-- Check enums exist
SELECT typname 
FROM pg_type 
WHERE typtype = 'e' 
ORDER BY typname;

-- Should show: app_role, project_status, schedule_status, budget_status, etc.
```

---

### Step 4: Configure Backend Environment

1. **Navigate to backend folder:**
   ```bash
   cd C:\python\RealDev-BackEnd
   ```

2. **Check if `.env` file exists:**
   ```bash
   # If .env doesn't exist, copy from .env.example
   copy .env.example .env
   ```

3. **Edit `.env` file** with your database credentials:
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=RealDev
   DB_USER=postgres
   DB_PASSWORD=your_password_here
   
   JWT_SECRET=your_secret_key_here_change_this_in_production
   JWT_EXPIRES_IN=7d
   
   PORT=3001
   FRONTEND_URL=http://localhost:5173
   ```

   ⚠️ **Important**: Make sure `DB_NAME` matches your database name exactly (case-sensitive: `RealDev` or `realdev`)

---

### Step 5: Install Backend Dependencies

```bash
cd C:\python\RealDev-BackEnd
npm install
```

---

### Step 6: Start Backend Server

```bash
npm run dev
```

**Expected output:**
```
🚀 RealDev Backend running on http://localhost:3001
📊 Database: RealDev@localhost:5432
🌐 Frontend URL: http://localhost:5173
```

**If you see errors:**
- Check database connection (Step 4)
- Verify PostgreSQL is running
- Check database name matches `.env` file

---

### Step 7: Configure Frontend Environment

1. **Navigate to frontend folder:**
   ```bash
   cd C:\python\RealDev-FrontEnd
   ```

2. **Check if `.env` file exists:**
   ```bash
   # If .env doesn't exist, copy from .env.example
   copy .env.example .env
   ```

3. **Edit `.env` file:**
   ```env
   VITE_API_URL=http://localhost:3001/api
   ```

---

### Step 8: Install Frontend Dependencies

```bash
cd C:\python\RealDev-FrontEnd
npm install
```

---

### Step 9: Start Frontend Server

```bash
npm run dev
```

**Expected output:**
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

---

### Step 10: Test the Application

1. **Open browser:** http://localhost:5173

2. **Navigate to login:** http://localhost:5173/auth

3. **Create a test user:**
   - Click "Sign Up"
   - Enter email, password, name
   - Select a role (admin, developer, or investor)
   - Submit

4. **Login** with your new account

5. **Verify role-based access:**
   - **Admin**: Should see Dashboard, Users, Investors
   - **Developer**: Should see Dashboard, My Projects, Investors, Brokers
   - **Investor**: Should see Dashboard, Portfolio, My Projects

---

## 🔍 Troubleshooting

### Database Connection Error
```
❌ Database connection failed: database "realdev" does not exist
```

**Solution:**
- Check database name in `.env` matches actual database name
- PostgreSQL is case-sensitive: `RealDev` ≠ `realdev`
- Update `.env` to match exactly

### Migration Errors
```
ERROR: type "app_role" already exists
```

**Solution:**
- This is normal if you're re-running migrations
- The scripts use `CREATE TYPE IF NOT EXISTS` - safe to ignore
- Continue with the migration

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::3001
```

**Solution:**
- Change `PORT` in backend `.env` to a different port (e.g., 3002)
- Or stop the process using port 3001

### Frontend Can't Connect to Backend
```
Failed to fetch
```

**Solution:**
- Verify backend is running on port 3001
- Check `VITE_API_URL` in frontend `.env` matches backend port
- Check CORS settings in backend

---

## ✅ Checklist

- [ ] Database `RealDev` created
- [ ] Migration 001 (auth tables) executed successfully
- [ ] Migration 002 (core tables) executed successfully
- [ ] Backend `.env` configured
- [ ] Backend dependencies installed (`npm install`)
- [ ] Backend server running (`npm run dev`)
- [ ] Frontend `.env` configured
- [ ] Frontend dependencies installed (`npm install`)
- [ ] Frontend server running (`npm run dev`)
- [ ] Test user created and logged in
- [ ] Role-based navigation working correctly

---

## 📚 Additional Resources

- **Backend Setup**: See `RealDev-BackEnd/START_HERE.md`
- **Frontend Setup**: See `RealDev-FrontEnd/START_HERE.md`
- **Migration Details**: See `RealDev-FrontEnd/MIGRATION_COMPLETE.md`
- **Removed Features**: See `RealDev-FrontEnd/REMOVED_FEATURES.md`

---

## 🎉 You're Done!

Once all steps are complete, you should have:
- ✅ Database with all tables and enums
- ✅ Backend API running on port 3001
- ✅ Frontend app running on port 5173
- ✅ Role-based access control working
- ✅ All migrated pages accessible per role

**Next:** Start testing the application and creating projects/investments!
