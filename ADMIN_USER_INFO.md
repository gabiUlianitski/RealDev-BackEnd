# Admin User Credentials

## Default Admin User

After running the seed migration (`003_seed_admin_user.sql`), you can log in with:

**Email:** `admin@realdev.de`  
**Password:** `admin123`

---

## How to Create the Admin User

### Option 1: Run the Seed Migration (Recommended)

1. **Run the migration script:**
   ```sql
   -- In pgAdmin or psql, execute:
   C:\python\RealDev-BackEnd\migrations\003_seed_admin_user.sql
   ```

2. **Verify the user was created:**
   ```sql
   SELECT p.email, p.name, ur.role 
   FROM profiles p
   JOIN user_roles ur ON p.id = ur.user_id
   WHERE ur.role = 'admin';
   ```

3. **Login at:** http://localhost:5173/auth

---

### Option 2: Create Admin User via Sign Up

1. **Go to:** http://localhost:5173/auth
2. **Click "Sign Up"**
3. **Fill in the form:**
   - Email: `admin@realdev.de` (or any email)
   - Password: `admin123` (or your preferred password)
   - Name: `Admin User`
   - Company: `RealDev Platform`
   - Role: Select `admin` from dropdown
4. **Submit**

**Note:** If the signup form doesn't allow selecting "admin" role, you'll need to:
- Sign up as any role first
- Then manually update the role in the database:
  ```sql
  UPDATE user_roles 
  SET role = 'admin' 
  WHERE user_id = (SELECT id FROM auth.users WHERE email = 'your_email@example.com');
  ```

---

### Option 3: Create Admin User via Admin API (if you have another admin)

If you already have an admin user, you can create new admin users via the API:

```bash
POST http://localhost:3001/api/admin/users
Authorization: Bearer <your_admin_token>

{
  "email": "admin@realdev.de",
  "password": "admin123",
  "name": "Admin User",
  "company_name": "RealDev Platform",
  "role": "admin"
}
```

---

## Changing the Admin Password

If you want to change the admin password:

1. **Generate a new password hash:**
   ```bash
   cd C:\python\RealDev-BackEnd
   node -e "const bcrypt = require('bcryptjs'); console.log(bcrypt.hashSync('your_new_password', 10));"
   ```

2. **Update in database:**
   ```sql
   UPDATE auth.users 
   SET encrypted_password = '<new_hash_here>'
   WHERE email = 'admin@realdev.de';
   ```

---

## Security Note

⚠️ **Important:** The default password `admin123` is for development/testing only.  
**Change it immediately in production!**
