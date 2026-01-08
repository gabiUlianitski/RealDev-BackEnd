# Investors Migration Guide

## Overview
This guide explains how to migrate investor data from DevInVest's `marketplace_investors` table to RealDev's `investors` table.

## Prerequisites

1. **Run the investors table migration first:**
   ```sql
   -- Execute migrations/005_create_investors_table.sql
   ```

2. **Ensure users exist in RealDev:**
   - Users must exist in `auth.users` table in RealDev
   - Users should have the `investor` role in `user_roles` table
   - Users are matched by email address

## Migration Methods

### Method 1: Automated Node.js Script (Recommended)

This script automatically maps users by email and inserts investor data.

1. **Navigate to the RealDev-BackEnd folder:**
   ```bash
   cd C:\python\RealDev-BackEnd
   ```

2. **Set environment variables** in `.env`:
   ```env
   # DevInVest Database
   DEVINVEST_DB_HOST=localhost
   DEVINVEST_DB_PORT=5432
   DEVINVEST_DB_NAME=devinvest
   DEVINVEST_DB_USER=postgres
   DEVINVEST_DB_PASSWORD=your_password

   # RealDev Database
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=RealDev
   DB_USER=postgres
   DB_PASSWORD=your_password
   ```

2. **Run the migration script:**
   ```bash
   node migrate_investors_from_devinvest.js
   ```

3. **The script will:**
   - Map users by email between DevInVest and RealDev
   - Copy investor data from `marketplace_investors` to `investors`
   - Skip investors that don't have matching users in RealDev
   - Skip investors that already exist in RealDev

### Method 2: Generate INSERT Statements

If you prefer to review and manually update the INSERT statements:

1. **Navigate to the RealDev-BackEnd folder:**
   ```bash
   cd C:\python\RealDev-BackEnd
   ```

2. **Generate INSERT statements:**
   ```bash
   node generate_investor_inserts.js > INVESTORS_INSERT_STATEMENTS.sql
   ```

2. **Update user IDs:**
   - Open `INVESTORS_INSERT_STATEMENTS.sql`
   - For each investor, find the RealDev user_id:
     ```sql
     SELECT id, email FROM auth.users WHERE email = 'investor@example.com';
     ```
   - Replace `'USER_ID_HERE'` with the actual RealDev user_id

3. **Execute the SQL file:**
   ```sql
   \i INVESTORS_INSERT_STATEMENTS.sql
   ```

## Field Mapping

| DevInVest (`marketplace_investors`) | RealDev (`investors`) | Notes |
|-------------------------------------|----------------------|-------|
| `profile_id` | `id` | Maps to `auth.users.id` (matched by email) |
| `investment_capacity_eur` | `investment_capacity_eur` | Direct mapping |
| `min_investment_eur` | `min_investment_eur` | Direct mapping |
| `max_investment_eur` | `max_investment_eur` | Direct mapping |
| `preferred_residential` | `preferred_residential` | Direct mapping |
| `preferred_commercial` | `preferred_commercial` | Direct mapping |
| `preferred_mixed_use` | `preferred_mixed_use` | Direct mapping |
| `geographic_preferences` | `geographic_preferences` | TEXT[] array, direct mapping |
| `risk_appetite` | `risk_appetite` | Validated enum: conservative, moderate, aggressive |
| `min_expected_roi_percent` | `min_expected_roi_percent` | Direct mapping |
| `investment_horizon_months` | `investment_horizon_months` | Direct mapping |
| `available_for_new_investments` | `available_for_new_investments` | Direct mapping |
| `esg_preference` | `esg_preference` | Direct mapping |
| `description` | `description` | Direct mapping |
| `investment_criteria` | `investment_criteria` | Direct mapping |
| `rating` | `rating` | Direct mapping (0.0 to 5.0) |

**Note:** The following fields from DevInVest are NOT migrated (they're calculated in RealDev):
- `investments_count` - Calculated from `investor_positions`
- `successful_exits` - Calculated from `investor_positions` + project status
- `total_invested_eur` - Calculated from `investor_positions`

## Verification

After migration, verify the data:

```sql
-- Check migrated investors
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

-- Count investors
SELECT COUNT(*) FROM investors;
```

## Troubleshooting

### "No user mapping found"
- **Cause:** Investor exists in DevInVest but no matching user in RealDev (by email)
- **Solution:** Create the user in RealDev first, or skip this investor

### "Already exists"
- **Cause:** Investor record already exists in RealDev
- **Solution:** This is expected - the script skips duplicates. If you want to update, delete the existing record first.

### "Invalid risk_appetite"
- **Cause:** DevInVest has a value that's not in the enum (conservative, moderate, aggressive)
- **Solution:** The script automatically defaults to 'moderate' for invalid values

## Next Steps

After migrating investors:
1. Verify investor data appears correctly in the Investors page
2. Check that investor positions are still linked correctly
3. Update any investor-specific information if needed
