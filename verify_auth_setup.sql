-- =====================================================
-- Verification Script: Authentication Tables Setup
-- Run this after database_setup_auth.sql to verify everything was created
-- =====================================================

-- 1. Check if schema exists
SELECT 
    schema_name,
    'Schema exists' as status
FROM information_schema.schemata 
WHERE schema_name = 'auth';

-- 2. Check if tables exist
SELECT 
    table_schema,
    table_name,
    'Table exists' as status
FROM information_schema.tables 
WHERE table_schema IN ('auth', 'public') 
  AND table_name IN ('users', 'profiles', 'user_roles')
ORDER BY table_schema, table_name;

-- 3. Check if enum exists
SELECT 
    typname as enum_name,
    array_agg(enumlabel ORDER BY enumsortorder) as enum_values
FROM pg_type t
JOIN pg_enum e ON t.oid = e.enumtypid
WHERE typname = 'app_role'
GROUP BY typname;

-- 4. Check if functions exist
SELECT 
    routine_schema,
    routine_name,
    routine_type,
    'Function exists' as status
FROM information_schema.routines 
WHERE routine_schema IN ('auth', 'public') 
  AND routine_name IN ('uid', 'has_role', 'get_user_role', 'update_updated_at_column')
ORDER BY routine_schema, routine_name;

-- 5. Check if triggers exist
SELECT 
    trigger_schema,
    trigger_name,
    event_object_table,
    'Trigger exists' as status
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND trigger_name = 'update_profiles_updated_at';

-- 6. Check if indexes exist
SELECT 
    schemaname,
    tablename,
    indexname,
    'Index exists' as status
FROM pg_indexes
WHERE schemaname IN ('auth', 'public')
  AND indexname IN (
    'idx_user_roles_user_id',
    'idx_user_roles_role',
    'idx_profiles_email',
    'idx_auth_users_email'
  )
ORDER BY schemaname, tablename, indexname;

-- 7. Check table structures
SELECT 
    table_schema,
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema IN ('auth', 'public')
  AND table_name IN ('users', 'profiles', 'user_roles')
ORDER BY table_schema, table_name, ordinal_position;

-- 8. Summary
SELECT 
    'Summary' as check_type,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') as auth_users_table,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') as profiles_table,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_roles') as user_roles_table,
    (SELECT COUNT(*) FROM pg_type WHERE typname = 'app_role') as app_role_enum,
    (SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = 'auth' AND routine_name = 'uid') as auth_uid_function,
    (SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_name = 'update_profiles_updated_at') as profiles_trigger;
