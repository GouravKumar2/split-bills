// Creates the tables and 3 demo users. Run with: npm run seed
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const USERS = [
  { name: 'Amit', email: 'amit@example.com' },
  { name: 'Riya', email: 'riya@example.com' },
  { name: 'Karan', email: 'karan@example.com' },
];
const PASSWORD = 'password123'; // demo only

async function seed() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);

  const hash = await bcrypt.hash(PASSWORD, 10);
  for (const u of USERS) {
    await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)',
      [u.name, u.email, hash]
    );
  }
  console.log('Database ready. Demo users (password: ' + PASSWORD + '):');
  USERS.forEach((u) => console.log('  ' + u.email));
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
