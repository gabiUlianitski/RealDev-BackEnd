# Fix Database Name Issue

## Problem
PostgreSQL is case-sensitive with quoted identifiers. If your database was created as "RealDev" (with quotes), it's different from "realdev" (lowercase).

## Solution Options

### Option 1: Create lowercase database (Recommended)

```sql
-- Connect to PostgreSQL
psql -U postgres

-- Create lowercase database
CREATE DATABASE realdev;

-- Run the migration
\c realdev
\i C:/python/RealDev-BackEnd/database_setup_auth.sql
```

### Option 2: Update .env to match existing database

If your database is actually named "RealDev" (with capitals), update your `.env`:

```env
DB_NAME=RealDev
```

**Note:** You may need to quote it in the connection string. Check `src/db.js` if this doesn't work.

### Option 3: Rename existing database

```sql
-- Connect to PostgreSQL
psql -U postgres

-- Rename database to lowercase
ALTER DATABASE "RealDev" RENAME TO realdev;
```

## Quick Fix Command

Run this to create the lowercase database:

```bash
psql -U postgres -c "CREATE DATABASE realdev;"
psql -U postgres -d realdev -f C:\python\RealDev-BackEnd\database_setup_auth.sql
```

## Verify Database Name

Run this query to see exact database names:

```sql
SELECT datname FROM pg_database WHERE datistemplate = false;
```
