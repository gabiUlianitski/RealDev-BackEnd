# How to Migrate Projects from DevInVest to RealDev

## 📋 Migration Script
**File:** `migrate_projects_from_devinvest.js`

## ⚙️ Configuration

### Step 1: Set Environment Variables

Create or update `.env` file in `C:\python\RealDev-BackEnd\`:

```env
# RealDev Database (already configured)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=RealDev
DB_USER=postgres
DB_PASSWORD=your_password

# DevInVest Database (add these)
DEVINVEST_DB_HOST=localhost
DEVINVEST_DB_PORT=5432
DEVINVEST_DB_NAME=DevInVest
DEVINVEST_DB_USER=postgres
DEVINVEST_DB_PASSWORD=your_password
```

**Note:** If DevInVest uses the same database server, you can use the same `DB_USER` and `DB_PASSWORD`.

## 🚀 Running the Migration

### Option 1: Using Node.js directly

```bash
cd C:\python\RealDev-BackEnd
node migrate_projects_from_devinvest.js
```

### Option 2: Using npm script (if added to package.json)

```bash
npm run migrate:projects
```

## 📊 What Gets Migrated

### 1. **Users Mapping**
- Maps users from DevInVest to RealDev by email
- If user doesn't exist in RealDev, `developer_id` will be set to NULL

### 2. **Projects**
- All project data (name, location, dates, costs, etc.)
- Maps `developer_id` to RealDev user IDs
- Skips projects that already exist (by name + location)

### 3. **Capital Stack** (if exists)
- Copies capital stack entries
- Maps to new project IDs

### 4. **Units**
- Copies all units
- Maps to new project IDs

### 5. **Project Updates**
- Copies project updates/timeline entries
- Maps users and projects

## ⚠️ Important Notes

### User Mapping
- **Users must exist in RealDev** with the same email as DevInVest
- If a user doesn't exist, the project's `developer_id` will be NULL
- You may need to create users in RealDev first, or update `developer_id` manually after migration

### Duplicate Prevention
- Script checks for existing projects by name + location
- Existing projects are skipped (not overwritten)

### Data Integrity
- Foreign keys are handled automatically
- If a referenced user/project doesn't exist, those fields are set to NULL

## 🔍 Verification

After migration, verify the data:

```sql
-- Check projects in RealDev
SELECT id, name, location_city, developer_id, created_at 
FROM projects 
ORDER BY created_at DESC;

-- Check user mappings
SELECT p.name, p.developer_id, u.email 
FROM projects p
LEFT JOIN auth.users u ON p.developer_id = u.id;

-- Check related data
SELECT COUNT(*) as units_count FROM units;
SELECT COUNT(*) as capital_stack_count FROM project_capital_stack;
SELECT COUNT(*) as updates_count FROM project_updates;
```

## 🐛 Troubleshooting

### Error: "relation 'projects' does not exist" in DevInVest
- **Solution:** Check that `DEVINVEST_DB_NAME` is correct
- Verify DevInVest database exists and has projects table

### Error: "relation 'projects' does not exist" in RealDev
- **Solution:** Run migrations first: `001_create_auth_tables.sql` and `002_create_core_tables.sql`

### Projects migrated but developer_id is NULL
- **Solution:** Users don't exist in RealDev with matching emails
- Create users in RealDev first, then re-run migration (it will skip existing projects)
- OR manually update `developer_id` after migration

### Duplicate key errors
- **Solution:** Script should skip duplicates, but if errors occur, check for conflicting data

## 📝 Manual Steps (if needed)

If automatic migration doesn't work, you can manually copy data:

1. **Export from DevInVest:**
```sql
-- In DevInVest database
COPY (SELECT * FROM projects) TO 'C:/temp/projects.csv' CSV HEADER;
```

2. **Import to RealDev:**
```sql
-- In RealDev database
-- Adjust column order and handle developer_id mapping manually
```

## ✅ After Migration

1. **Verify projects** appear in RealDev frontend
2. **Check developer assignments** - update `developer_id` if needed
3. **Test project detail pages** - ensure all tabs work
4. **Verify related data** - units, capital stack, updates

---

**Ready to migrate!** Run the script and check the output for any issues.
