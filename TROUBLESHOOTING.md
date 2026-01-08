# Troubleshooting Guide

## Common Issues and Solutions

### 1. "Request timeout - server took too long to respond"

**Problem:** Frontend can't connect to backend API.

**Solutions:**

#### Check if Backend is Running
```bash
# Check if port 3001 is in use
netstat -ano | findstr :3001
```

#### Start the Backend Server
```bash
cd C:\python\RealDev-BackEnd
npm run dev
```

**Expected output:**
```
🚀 RealDev Backend running on http://localhost:3001
📊 Database: RealDev@localhost:5432
🌐 Frontend URL: http://localhost:5173
```

#### Verify Backend is Responding
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Should return: {"status":"ok","timestamp":"...","database":"RealDev","port":3001}
```

#### Check Frontend API Configuration
- Verify `.env` file exists in `RealDev-FrontEnd` folder
- Check `VITE_API_URL` is set to `http://localhost:3001/api`
- Or verify `src/config/api.ts` has correct default port (3001)

---

### 2. Database Connection Error

**Problem:** Backend can't connect to PostgreSQL database.

**Error:** `❌ Database connection failed: database "realdev" does not exist`

**Solutions:**

#### Check Database Name
- PostgreSQL is case-sensitive
- Verify database name in `.env` matches actual database name
- Common issue: `realdev` vs `RealDev`

#### Update `.env` File
```env
DB_NAME=RealDev  # Match exact case of your database
```

#### Verify Database Exists
```sql
-- In pgAdmin or psql
SELECT datname FROM pg_database WHERE datname LIKE '%realdev%';
```

---

### 3. Port Already in Use

**Error:** `Error: listen EADDRINUSE: address already in use :::3001`

**Solutions:**

#### Find Process Using Port
```bash
netstat -ano | findstr :3001
# Note the PID (last column)

# Kill the process
taskkill /PID <PID> /F
```

#### Use Different Port
Update `.env` file:
```env
PORT=3002
```

Then update frontend `.env`:
```env
VITE_API_URL=http://localhost:3002/api
```

---

### 4. Frontend Can't Start

**Error:** `'vite' is not recognized as an internal or external command`

**Solutions:**

#### Install Dependencies
```bash
cd C:\python\RealDev-FrontEnd
npm install
```

#### Check Node Modules
If `npm install` fails, copy from DevInVest:
```bash
robocopy "C:\python\DevInVest\node_modules" "C:\python\RealDev-FrontEnd\node_modules" /E /COPY:DAT /R:1 /W:1
```

---

### 5. Missing Components/Hooks

**Error:** `Failed to resolve import "@/components/..."`

**Solutions:**

#### Copy Missing Files
Most missing components can be copied from DevInVest:
```bash
# Example: Copy missing component
Copy-Item "C:\python\DevInVest\src\components\ui\component.tsx" "C:\python\RealDev-FrontEnd\src\components\ui\component.tsx"
```

#### Check Migration Status
Ensure all migrations have been run:
1. `001_create_auth_tables.sql`
2. `002_create_core_tables.sql`

---

### 6. Login Fails / Invalid Credentials

**Problem:** Can't log in with admin credentials.

**Solutions:**

#### Verify Admin User Exists
```sql
SELECT p.email, p.name, ur.role 
FROM profiles p
JOIN user_roles ur ON p.id = ur.user_id
WHERE ur.role = 'admin';
```

#### Create Admin User
Run the SQL script:
```sql
-- Execute: C:\python\RealDev-BackEnd\create_admin_user.sql
```

#### Check Password Hash
If password doesn't work, regenerate hash:
```bash
cd C:\python\RealDev-BackEnd
node -e "const bcrypt = require('bcryptjs'); console.log(bcrypt.hashSync('your_password', 10));"
```

---

### 7. CORS Errors

**Error:** `Access to fetch at 'http://localhost:3001/api/...' from origin 'http://localhost:5173' has been blocked by CORS policy`

**Solutions:**

#### Check Backend CORS Configuration
Verify `src/index.js` has CORS enabled:
```javascript
app.use(cors({
  origin: config.server.frontendUrl,
  credentials: true
}));
```

#### Update Frontend URL in Backend Config
Check `config.js` or `.env`:
```env
FRONTEND_URL=http://localhost:5173
```

---

## Quick Health Check

Run these commands to verify everything is set up:

```bash
# 1. Check backend is running
curl http://localhost:3001/api/health

# 2. Check frontend is running
curl http://localhost:5173

# 3. Check database connection (from backend folder)
node -e "const pool = require('./src/db'); pool.query('SELECT NOW()', (err, res) => { if (err) console.error('DB Error:', err.message); else console.log('DB OK:', res.rows[0]); pool.end(); });"
```

---

## Still Having Issues?

1. Check backend console for error messages
2. Check browser console (F12) for frontend errors
3. Verify all environment variables are set correctly
4. Ensure PostgreSQL is running
5. Check firewall isn't blocking ports 3001 or 5173
