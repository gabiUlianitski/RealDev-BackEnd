# How to Run Investors Migration

## Single SQL File Migration

I've created a complete SQL file that contains everything you need:

**File:** `005_create_and_migrate_investors.sql`

This file includes:
1. ✅ CREATE TABLE statement for the `investors` table
2. ✅ INSERT statements for all investors from DevInVest

## Steps to Run:

### Step 1: Update User IDs in the SQL File

Before running, you need to update the `user_id` values in the INSERT statements.

1. **Open the file:** `005_create_and_migrate_investors.sql`

2. **For each investor**, find the RealDev user_id:
   ```sql
   -- In your RealDev database, run:
   SELECT id, email FROM auth.users WHERE email = 'investor@example.com';
   ```

3. **Replace `'USER_ID_HERE'`** with the actual RealDev user_id in each INSERT statement.

   Example:
   ```sql
   -- Before:
   'USER_ID_HERE', -- TODO: Replace with RealDev user_id for investor@example.com
   
   -- After (if user_id is '123e4567-e89b-12d3-a456-426614174000'):
   '123e4567-e89b-12d3-a456-426614174000', -- RealDev user_id for investor@example.com
   ```

### Step 2: Run the SQL File

Execute the file in your PostgreSQL database (using pgAdmin, psql, or your preferred tool):

**Option A: Using pgAdmin**
1. Open pgAdmin
2. Connect to your RealDev database
3. Right-click on the database → Query Tool
4. Open the file `005_create_and_migrate_investors.sql`
5. Click Execute (F5)

**Option B: Using psql command line**
```bash
psql -U postgres -d RealDev -f 005_create_and_migrate_investors.sql
```

### Step 3: Verify

After running, verify the migration:

```sql
-- Check how many investors were migrated
SELECT COUNT(*) FROM investors;

-- View all migrated investors
SELECT 
  i.id,
  p.email,
  p.name,
  i.investment_capacity_eur,
  i.risk_appetite,
  i.rating
FROM investors i
JOIN profiles p ON i.id = p.id
ORDER BY p.email;
```

## Important Notes:

- The file uses `ON CONFLICT (id) DO NOTHING` so it's safe to run multiple times
- If a user doesn't exist in RealDev, the INSERT will fail (foreign key constraint)
- Make sure users have the `investor` role in the `user_roles` table

## Troubleshooting:

**Error: "relation 'investors' does not exist"**
- The CREATE TABLE part didn't run. Make sure you run the entire file, not just the INSERT statements.

**Error: "foreign key constraint violation"**
- The user_id doesn't exist in `auth.users`. Create the user first or skip that INSERT statement.

**Error: "duplicate key value violates unique constraint"**
- The investor already exists. This is fine - the `ON CONFLICT DO NOTHING` will skip it.
