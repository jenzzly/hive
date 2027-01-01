#!/usr/bin/env node
/**
 * Phase 2 role migration: tenant -> renter, admin/superAdmin ->
 * systemAdmin, visitor -> renter. Owner/renter/systemAdmin unchanged.
 * Also renames adminNotifications.sellerType tenant -> renter.
 *
 * DRY-RUN BY DEFAULT. Nothing is written without --apply.
 * Not run as part of staging; run only after the canonical-role
 * client + alias rules are deployed and smoke-tested.
 *
 * Usage (trusted ops environment, never the browser):
 *   npm i -D firebase-admin   # intentionally not a package.json dep
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     node scripts/migrate-roles.mjs                 # dry-run counts
 *   ... node scripts/migrate-roles.mjs --apply       # writes + rollback file
 *   ... node scripts/migrate-roles.mjs --rollback role-migration-rollback-<ts>.json
 *
 * Safety:
 * - --apply refuses while any `admin` doc exists unless
 *   --confirm-admin-to-system-admin is passed: admin becomes
 *   systemAdmin, which holds universal Firestore access in rules.
 *   Confirm each admin person should hold full access first.
 * - Unknown/missing roles are reported, never written.
 * - Rollback file (uid + previous role only) is written BEFORE any
 *   update. Idempotent: re-running after apply changes nothing.
 * - Set EXPECTED_FIREBASE_PROJECT_ID to guard against wrong project.
 */
import { writeFileSync, readFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const confirmAdmin = args.has('--confirm-admin-to-system-admin');
const rollbackIdx = process.argv.indexOf('--rollback');
const rollbackFile = rollbackIdx >= 0 ? process.argv[rollbackIdx + 1] : null;

const MAP = { tenant: 'renter', visitor: 'renter', admin: 'systemAdmin', superAdmin: 'systemAdmin' };
const CANONICAL = new Set(['renter', 'owner', 'systemAdmin']);

async function loadDb() {
  let admin;
  try {
    admin = (await import('firebase-admin')).default;
  } catch {
    console.error('firebase-admin is not installed. In a trusted ops checkout: npm i -D firebase-admin');
    process.exit(2);
  }
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error('Set GOOGLE_APPLICATION_CREDENTIALS to a service-account key path (ops environment only).');
    process.exit(2);
  }
  const app = admin.initializeApp({ credential: admin.credential.applicationDefault() });
  const projectId = app.options.projectId
    || JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8')).project_id;
  console.log(`Project: ${projectId}`);
  const expected = process.env.EXPECTED_FIREBASE_PROJECT_ID;
  if (expected && expected !== projectId) {
    console.error(`Refusing: EXPECTED_FIREBASE_PROJECT_ID=${expected} != ${projectId}`);
    process.exit(2);
  }
  return { admin, db: admin.firestore() };
}

async function commitInBatches(db, updates) {
  for (let i = 0; i < updates.length; i += 400) {
    const batch = db.batch();
    for (const u of updates.slice(i, i + 400)) batch.update(u.ref, u.data);
    await batch.commit();
  }
}

const { admin, db } = await loadDb();

if (rollbackFile) {
  const entries = JSON.parse(readFileSync(rollbackFile, 'utf8'));
  console.log(`Rollback: ${entries.length} entries from ${rollbackFile}`);
  if (!apply) {
    console.log('Dry-run: pass --apply with --rollback to restore previous roles.');
    process.exit(0);
  }
  await commitInBatches(db, entries.map(e => ({
    ref: db.collection(e.collection).doc(e.id),
    data: { [e.field]: e.previous },
  })));
  console.log('Rollback applied.');
  process.exit(0);
}

const users = await db.collection('users').get();
const counts = {};
const planned = [];
const unknown = [];
for (const docSnap of users.docs) {
  const role = docSnap.data().role;
  counts[String(role)] = (counts[String(role)] || 0) + 1;
  if (MAP[role]) {
    planned.push({ collection: 'users', id: docSnap.id, field: 'role', previous: role, next: MAP[role], ref: docSnap.ref });
  } else if (!CANONICAL.has(role)) {
    unknown.push({ id: docSnap.id, role: role ?? null });
  }
}
const notifs = await db.collection('adminNotifications').get();
for (const docSnap of notifs.docs) {
  const sellerType = docSnap.data().sellerType;
  if (sellerType === 'tenant') {
    planned.push({ collection: 'adminNotifications', id: docSnap.id, field: 'sellerType', previous: 'tenant', next: 'renter', ref: docSnap.ref });
  }
}

console.log(`users: ${users.size} docs, role counts:`, counts);
console.log(`adminNotifications: ${notifs.size} docs`);
console.log(`Planned changes: ${planned.length}`);
for (const p of planned) console.log(`  ${p.collection}/${p.id}: ${p.field} ${p.previous} -> ${p.next}`);
if (unknown.length) console.log('Unknown/missing roles (NOT written):', unknown);
if ((counts.admin || 0) > 0) {
  console.log(`WARNING: ${counts.admin} admin doc(s) would become systemAdmin (universal access).`);
}

if (!apply) {
  console.log('\nDry-run only. Re-run with --apply to write (rollback file first).');
  process.exit(0);
}
if ((counts.admin || 0) > 0 && !confirmAdmin) {
  console.error('Refusing --apply: pass --confirm-admin-to-system-admin after confirming those people should hold full access.');
  process.exit(2);
}
if (!planned.length) { console.log('Nothing to change.'); process.exit(0); }

const rollbackPath = `role-migration-rollback-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(rollbackPath, JSON.stringify(
  planned.map(({ collection, id, field, previous }) => ({ collection, id, field, previous })), null, 2));
console.log(`Rollback file written: ${rollbackPath}`);
await commitInBatches(db, planned.map(p => ({ ref: p.ref, data: { [p.field]: p.next } })));
console.log(`Applied ${planned.length} changes. Re-run dry-run: legacy counts must be 0.`);
void admin;
