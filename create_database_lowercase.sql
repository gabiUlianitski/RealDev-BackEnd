-- Create lowercase database for RealDev
-- This ensures compatibility with the application configuration

-- Drop database if exists (be careful in production!)
DROP DATABASE IF EXISTS realdev;

-- Create lowercase database
CREATE DATABASE realdev;

-- Connect to the new database
\c realdev

-- Now run the auth tables migration
-- This file should be run separately: database_setup_auth.sql
