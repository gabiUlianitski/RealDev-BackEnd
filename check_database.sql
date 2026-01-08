-- Check what databases exist and their exact names
SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname;

-- Check if realdev exists (case-insensitive check)
SELECT datname FROM pg_database WHERE LOWER(datname) = 'realdev';
