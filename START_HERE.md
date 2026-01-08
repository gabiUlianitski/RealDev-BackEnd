# 🚀 How to Start RealDev BackEnd

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Step 1: Install Dependencies

```bash
cd C:\python\RealDev-BackEnd
npm install
```

Required packages:
- express
- pg (PostgreSQL client)
- bcryptjs (password hashing)
- jsonwebtoken (JWT tokens)
- cors
- dotenv (environment variables)
- multer (file uploads)

## Step 2: Setup Database

### Option A: Run the SQL Script
```bash
psql -U postgres -d realdev -f database_setup_auth.sql
```

### Option B: Use pgAdmin or any PostgreSQL client
1. Open `database_setup_auth.sql`
2. Connect to your `realdev` database
3. Execute the script

## Step 3: Configure Environment Variables

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your database credentials
# DB_NAME=realdev
# DB_USER=postgres
# DB_PASSWORD=your_password
# PORT=3001
```

## Step 4: Create Server Entry Point

If `src/index.js` doesn't exist, create it:

```javascript
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const config = require('../config');

const app = express();

// Middleware
app.use(cors({
  origin: config.server.frontendUrl,
  credentials: true
}));
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
const PORT = config.server.port;
app.listen(PORT, () => {
  console.log(`🚀 RealDev Backend running on http://localhost:${PORT}`);
  console.log(`📊 Database: ${config.db.database}@${config.db.host}:${config.db.port}`);
});
```

## Step 5: Start the Server

```bash
npm run dev
# or
npm start
```

The backend will start on `http://localhost:3001` (or the port in your .env)

## Verify It's Working

```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Should return: {"status":"ok","timestamp":"..."}
```

## Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server (same as start for now)

## Troubleshooting

### Database Connection Error
- Check PostgreSQL is running
- Verify database credentials in `.env`
- Ensure database `realdev` exists: `CREATE DATABASE realdev;`

### Port Already in Use
- Change `PORT` in `.env` to a different port
- Or stop the process using port 3001

### Module Not Found
- Run `npm install` again
- Check `package.json` has all dependencies

## Next Steps

1. Start the frontend (see RealDev-FrontEnd/START_HERE.md)
2. Test the login page at http://localhost:8081/auth
3. Create a test user account
