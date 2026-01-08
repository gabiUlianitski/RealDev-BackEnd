# Database Setup Instructions - Authentication Tables

## Quick Start

Run the SQL script on your RealDev PostgreSQL database:

```bash
psql -U postgres -d realdev -f database_setup_auth.sql
```

Or using pgAdmin or any PostgreSQL client, execute the contents of `database_setup_auth.sql`.

## What This Script Creates

### 1. Extensions
- `uuid-ossp` - For UUID generation
- `pgcrypto` - For password encryption (bcrypt)

### 2. Schema
- `auth` - Authentication schema

### 3. Tables
- `auth.users` - User accounts table
- `public.profiles` - User profiles table
- `public.user_roles` - User role assignments table

### 4. Enum Types
- `public.app_role` - User roles: 'developer', 'investor', 'broker', 'admin'

### 5. Functions
- `auth.uid()` - Get current user ID (for RLS)
- `public.has_role(user_id, role)` - Check if user has a specific role
- `public.get_user_role(user_id)` - Get user's primary role
- `public.update_updated_at_column()` - Trigger function for updated_at

### 6. Triggers
- `update_profiles_updated_at` - Auto-update updated_at on profiles table

### 7. Indexes
- Indexes on foreign keys and frequently queried columns

## Verification

After running the script, verify the objects were created:

```sql
-- Check tables
SELECT table_schema, table_name 
FROM information_schema.tables 
WHERE table_schema IN ('auth', 'public') 
  AND table_name IN ('users', 'profiles', 'user_roles')
ORDER BY table_schema, table_name;

-- Check enum
SELECT typname, typtype 
FROM pg_type 
WHERE typname = 'app_role';

-- Check functions
SELECT routine_schema, routine_name 
FROM information_schema.routines 
WHERE routine_schema IN ('auth', 'public') 
  AND routine_name IN ('uid', 'has_role', 'get_user_role', 'update_updated_at_column')
ORDER BY routine_schema, routine_name;
```

## Table Structures

### auth.users
```sql
- id (UUID, Primary Key)
- email (TEXT, Unique, Not Null)
- encrypted_password (TEXT, Not Null)
- raw_user_meta_data (JSONB, Default '{}')
- created_at (TIMESTAMPTZ)
- updated_at (TIMESTAMPTZ)
```

### public.profiles
```sql
- id (UUID, Primary Key, FK to auth.users)
- name (TEXT, Not Null)
- email (TEXT, Not Null)
- company_name (TEXT, Nullable)
- phone (TEXT, Nullable)
- created_at (TIMESTAMPTZ)
- updated_at (TIMESTAMPTZ)
```

### public.user_roles
```sql
- id (UUID, Primary Key)
- user_id (UUID, FK to auth.users, Not Null)
- role (app_role enum, Not Null)
- created_at (TIMESTAMPTZ)
- Unique constraint: (user_id, role)
```

## Notes

- The script uses `IF NOT EXISTS` and `DO $$ BEGIN ... EXCEPTION ... END $$` blocks to make it safe to run multiple times
- All tables use UUIDs as primary keys
- Foreign keys have `ON DELETE CASCADE` to maintain referential integrity
- The `auth.uid()` function mimics Supabase's auth.uid() for compatibility

## Troubleshooting

If you get permission errors:
```sql
-- Grant necessary permissions
GRANT USAGE ON SCHEMA auth TO your_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA auth TO your_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA auth TO your_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO your_user;
```

If extensions fail to create:
```sql
-- You may need superuser privileges
-- Or ask your DBA to create the extensions:
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```
