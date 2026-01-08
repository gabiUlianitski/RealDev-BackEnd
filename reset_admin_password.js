/**
 * Reset Admin Password Script
 * This script resets the admin password using bcryptjs (same as backend)
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
});

async function resetAdminPassword() {
  const email = 'admin@realdev.de';
  const newPassword = 'admin123';

  try {
    console.log('🔐 Resetting admin password...');
    console.log(`Email: ${email}`);
    console.log(`New Password: ${newPassword}`);

    // Generate bcrypt hash (same format as backend uses)
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    console.log(`Generated hash: ${hashedPassword.substring(0, 30)}...`);

    // Check if user exists
    const checkUser = await pool.query(
      'SELECT id, email FROM auth.users WHERE LOWER(email) = LOWER($1)',
      [email]
    );

    if (checkUser.rows.length === 0) {
      console.log('❌ User not found. Creating admin user...');
      
      // Create user
      const userId = '00000000-0000-0000-0000-000000000001';
      await pool.query(
        `INSERT INTO auth.users (id, email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, $3, $4)`,
        [
          userId,
          email,
          hashedPassword,
          JSON.stringify({ name: 'Admin User', company_name: 'RealDev Platform', role: 'admin' })
        ]
      );

      // Create profile
      await pool.query(
        `INSERT INTO public.profiles (id, name, email, company_name, phone)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name, email = EXCLUDED.email, company_name = EXCLUDED.company_name, phone = EXCLUDED.phone`,
        [userId, 'Admin User', email, 'RealDev Platform', '+49 30 00000000']
      );

      // Assign admin role
      await pool.query(
        `INSERT INTO public.user_roles (user_id, role)
         VALUES ($1, $2)
         ON CONFLICT (user_id, role) DO NOTHING`,
        [userId, 'admin']
      );

      console.log('✅ Admin user created successfully!');
    } else {
      console.log('✅ User found. Updating password...');
      
      // Update password
      const result = await pool.query(
        'UPDATE auth.users SET encrypted_password = $1, updated_at = now() WHERE LOWER(email) = LOWER($2)',
        [hashedPassword, email]
      );

      console.log(`✅ Password updated successfully! (${result.rowCount} row(s) affected)`);
    }

    // Verify the password works
    console.log('\n🔍 Verifying password...');
    const verifyUser = await pool.query(
      'SELECT id, email, encrypted_password FROM auth.users WHERE LOWER(email) = LOWER($1)',
      [email]
    );

    if (verifyUser.rows.length > 0) {
      const user = verifyUser.rows[0];
      const isValid = await bcrypt.compare(newPassword, user.encrypted_password);
      
      if (isValid) {
        console.log('✅ Password verification successful!');
        console.log(`\n📋 Login Credentials:`);
        console.log(`   Email: ${email}`);
        console.log(`   Password: ${newPassword}`);
      } else {
        console.log('❌ Password verification failed!');
      }
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

resetAdminPassword();
