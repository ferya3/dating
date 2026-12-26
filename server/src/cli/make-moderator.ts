import { blind, newTotpSecret, seal } from '../crypto.ts';
import { audit, migrate, one, pool } from '../db.ts';
import { parsePhone } from '../text.ts';

const phone = parsePhone(process.argv[2] ?? '');
if (!phone) { console.error('usage: npm run make-moderator -- 0912xxxxxxx'); process.exit(1); }
await migrate();
const secret = newTotpSecret();
const u = await one(
  `insert into users (phone_enc, phone_hash, role, totp_enc) values ($1,$2,'moderator',$3)
   on conflict (phone_hash) do update set role = 'moderator', totp_enc = excluded.totp_enc, totp_last_step = 0 returning id`,
  [seal(phone, 'phone'), blind('phone', phone), seal(secret, 'totp')]);
await audit(null, 'moderator_created', u.id);
console.log(`Add this to an authenticator app now; it is not shown again:\n\notpauth://totp/Anar:moderator?secret=${secret}&issuer=Anar\n`);
await pool.end();
