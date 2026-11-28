// Sets the password of dashboard accounts (admin, coordinator, staff) directly in the database the
// backend uses (backend/.env). For demos and for a locked-out admin. Logs those accounts out.
//
//   npm run set-password -- <password> <email> [email…]   specific accounts
//   npm run set-password -- <password> --all              every dashboard account
//
// Citizens are never touched (they log in by phone and have no password).
import { hashPassword, normalizeEmail, PASSWORD_MIN } from '../src/auth.ts';
import { store } from '../src/store.ts';

const [password, ...targets] = process.argv.slice(2);
if (!password || targets.length === 0) {
  console.error('usage: npm run set-password -- <password> <email> [email…] | --all');
  process.exit(1);
}
if (password.length < PASSWORD_MIN) {
  console.error(`password must be at least ${PASSWORD_MIN} characters`);
  process.exit(1);
}

await store.init();
console.log(`db: ${store.describe}`);
const accounts = (await store.listUsers()).filter((u) => u.role !== 'citizen');
const all = targets.includes('--all');
const wanted = new Set(targets.filter((t) => t !== '--all').map(normalizeEmail));
const chosen = all ? accounts : accounts.filter((u) => wanted.has(u.email));

const passwordHash = await hashPassword(password);
for (const u of chosen) {
  await store.updateUser({ ...u, passwordHash });
  await store.deleteSessionsForUser(u.id);
  console.log(`  ✓ ${u.email} [${u.role}${u.directorate ? `, ${u.directorate}` : ''}]`);
}
for (const email of wanted) {
  if (!accounts.some((u) => u.email === email)) console.log(`  ✗ ${email}: no such dashboard account (run \`npm run seed\` for the demo accounts)`);
}
console.log(chosen.length ? `password set for ${chosen.length} account(s); they were logged out` : 'no account changed');
await store.close();
