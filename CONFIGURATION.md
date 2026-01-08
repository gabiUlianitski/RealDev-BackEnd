# Configuration Guide - RealDev BackEnd

## Environment Variables

All configuration is done via environment variables. Copy `.env.example` to `.env` and update with your values.

### Setup

1. **Copy the example environment file:**
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` with your settings**

### Configuration Options

#### Database Configuration
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=realdev
DB_USER=postgres
DB_PASSWORD=your_password
```

#### JWT Configuration
```env
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d
```

#### Server Configuration
```env
PORT=3001
FRONTEND_URL=http://localhost:8081
```

### Loading Environment Variables

#### Option 1: Using dotenv (Recommended)
Install dotenv:
```bash
npm install dotenv
```

Update your server entry point (e.g., `src/index.js`):
```javascript
require('dotenv').config();
// ... rest of your code
```

#### Option 2: Using .env file with node
```bash
node -r dotenv/config src/index.js
```

#### Option 3: Export variables before running
```bash
export PORT=3001
export DB_NAME=realdev
npm start
```

### Default Values

If environment variables are not set, the following defaults are used:

- **DB_HOST**: `localhost`
- **DB_PORT**: `5432`
- **DB_NAME**: `realdev`
- **DB_USER**: `postgres`
- **DB_PASSWORD**: `` (empty - must be set)
- **JWT_SECRET**: `realdev-local-dev-secret-key-change-in-production`
- **JWT_EXPIRES_IN**: `7d`
- **PORT**: `3001`
- **FRONTEND_URL**: `http://localhost:8081`

### Production Checklist

- [ ] Change `JWT_SECRET` to a strong, random secret
- [ ] Update `DB_PASSWORD` with production database password
- [ ] Set `DB_HOST` to production database host
- [ ] Set `DB_NAME` to production database name
- [ ] Update `FRONTEND_URL` to production frontend URL
- [ ] Ensure `.env` is in `.gitignore` (never commit secrets!)

### Security Notes

1. **Never commit `.env` files** - Add to `.gitignore`
2. **Use strong JWT secrets** in production (at least 32 characters)
3. **Use different secrets** for development and production
4. **Rotate secrets** periodically in production
