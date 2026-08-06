import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';

const [emailInput, password] = process.argv.slice(2);
const email = emailInput?.trim().toLowerCase();
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Usage: DATABASE_URL=... node scripts/create-admin.mjs admin@example.com <password>');
if (!password || password.length < 12) throw new Error('The administrator password must contain at least 12 characters.');

const sql = neon(process.env.DATABASE_URL);
const exists = await sql('SELECT id FROM users WHERE email = $1', [email]);
if (exists.length) throw new Error('This email already exists. Promote it manually after verifying its owner.');

const passwordHash = await bcrypt.hash(password, 12);
await sql(
  `INSERT INTO users (id, email, display_name, password_hash, role_id)
   SELECT $1, $2, $3, $4, id FROM roles WHERE name = 'admin'`,
  [crypto.randomUUID(), email, '管理员', passwordHash],
);
console.log(`Administrator created for ${email}.`);
