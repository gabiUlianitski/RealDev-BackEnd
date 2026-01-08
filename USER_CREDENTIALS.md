# RealDev User Credentials

## Summary

All passwords are stored in the database (`auth.users.encrypted_password` column) as encrypted/hashed values (bcrypt). You cannot see the actual passwords by querying the database - they are one-way encrypted.

## Default Users

### 1. Admin User
- **Email:** `admin@realdev.de`
- **Password:** `admin123`
- **Role:** `admin`
- **Created by:** `migrations/003_seed_admin_user.sql` or `create_admin_user.sql`

### 2. Developer User
- **Email:** `developer@realdev.de`
- **Password:** `developer123`
- **Role:** `developer`
- **Created by:** `create_developer_user.sql`

### 3. Investor User
- **Email:** `Investor@realdev.de`
- **Password:** `investor123` (if created via `create_investor_user.sql`)
- **Role:** `investor`
- **Created by:** `create_investor_user.sql` (or manually via signup form)

## How to Check Users in Database

Run this SQL query to see all users and verify passwords are set:

```sql
SELECT 
  u.email,
  CASE 
    WHEN u.encrypted_password IS NOT NULL AND LENGTH(u.encrypted_password) > 0 
    THEN 'Password SET' 
    ELSE 'No password' 
  END as password_status,
  ur.role,
  p.name
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
ORDER BY u.email;
```

## How to Create/Reset Passwords

### Option 1: Use the SQL Scripts
Run the appropriate SQL file:
- `create_admin_user.sql` - Creates admin user
- `create_developer_user.sql` - Creates developer user
- `create_investor_user.sql` - Creates investor user

### Option 2: Reset Password via SQL (if user exists)

**For PostgreSQL crypt() function:**
```sql
UPDATE auth.users 
SET encrypted_password = crypt('new_password', gen_salt('bf'))
WHERE email = 'Investor@realdev.de';
```

**For bcryptjs (Node.js) hash:**
```bash
# Generate hash
cd C:\python\RealDev-BackEnd
node -e "const bcrypt = require('bcryptjs'); console.log(bcrypt.hashSync('new_password', 10));"
```

Then update in database:
```sql
UPDATE auth.users 
SET encrypted_password = '<generated_hash_here>'
WHERE email = 'Investor@realdev.de';
```

## Important Notes

1. **Passwords are encrypted:** The database stores hashed passwords, not plain text. You cannot "read" the password from the database.

2. **Case sensitivity:** Email addresses are case-insensitive in queries, but passwords are case-sensitive.

3. **If you forgot a password:** You need to reset it using one of the methods above. There's no way to "recover" the original password from the hash.

4. **Security:** These default passwords (`admin123`, `developer123`, `investor123`) are for development/testing only. **Change them in production!**

## Troubleshooting

**Problem:** Can't login with investor user
- **Solution:** Run `create_investor_user.sql` to create/set the password

**Problem:** User exists but password doesn't work
- **Solution:** Reset the password using Option 2 above

**Problem:** Want to verify password is set
- **Solution:** Run `check_user_passwords.sql` to see all users and their password status
