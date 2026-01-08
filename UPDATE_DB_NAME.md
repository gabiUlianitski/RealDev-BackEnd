# How to Update Database Name in .env File

## Location
The `.env` file is located at:
```
C:\python\RealDev-BackEnd\.env
```

## Steps

### 1. Open the .env file
You can edit it with:
- Notepad
- VS Code
- Any text editor

### 2. Find the DB_NAME line
Look for this line:
```env
DB_NAME=realdev
```

### 3. Change it to match your database
Update it to:
```env
DB_NAME=RealDev
```

### 4. Save the file

### 5. Restart your backend server
```bash
# Stop the server (Ctrl+C)
# Then restart:
npm run dev
```

## Complete .env Example

After updating, your `.env` should look like this:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=RealDev
DB_USER=postgres
DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=realdev-local-dev-secret-key-change-in-production
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=3001
FRONTEND_URL=http://localhost:8081
```

## Quick Edit Command (PowerShell)

If you want to update it quickly via PowerShell:

```powershell
cd C:\python\RealDev-BackEnd
(Get-Content .env) -replace 'DB_NAME=realdev', 'DB_NAME=RealDev' | Set-Content .env
```

## Verify It Worked

After updating and restarting, you should see:
```
✅ Database connected at: [timestamp]
```

Instead of the error message.
