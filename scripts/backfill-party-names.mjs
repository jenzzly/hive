#!/usr/bin/env node
/**
 * Backfill denormalized tenantName / ownerName (and maintenance
 * ownerId) on legacy docs: bookingRequests, contracts, rentPayments,
 * maintenanceRequests, conversations.
 *
 * DRY-RUN BY DEFAULT. Nothing is written without --apply.
 * Not run as part of staging. New writes stamp names at creation
 * (src/services/partyNames.ts); this fills docs created before that.
 * Real existing names are never overwritten; placeholder labels
 * ("Renter a1b2c3") count as missing and are replaced.
 *
 * Usage (trusted ops environment, never the browser):
 *   npm i -D firebase-admin   # intentionally not a package.json dep
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     node scripts/backfill-party-names.mjs            # dry-run report
 *   ... node scripts/backfill-party-names.mjs --apply
 *   ... node scripts/backfill-party-names.mjs --rollback <file> --apply
 *
 * Unresolved parties (user doc missing / no name / property missing)
 * are reported and left untouched. Rollback file records previous
 * values (null = field was absent; rollback deletes it) and is
 * written BEFORE any update. Idempotent.
 * Set EXPECTED_FIREBASE_PROJECT_ID to guard against wrong project.
 */
import { writeFileSync, readFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const rollbackIdx = process.argv.indexOf('--rollback');
const rollbackFile = rollbackIdx >= 0 ? process.argv[rollbackIdx + 1] : null;
const COLLECTIONS = ['bookingRequests', 'contracts', 'rentPayments', 'maintenanceRequests', 'conversations'];
const PLACEHOLDER = /^(tenant|renter|owner) [0-9a-z]{6}$/i;
const realName = (v) => (typeof v === 'string' && v.trim() && !PLACEHOLDER.test(v.trim()) ? v.trim() : undefined);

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
  console.log(`Rollback: ${entries.length} docs from ${rollbackFile}`);
  if (!apply) {
    console.log('Dry-run: pass --apply with --rollback to restore previous values.');
    process.exit(0);
  }
  const del = admin.firestore.FieldValue.delete();
  await commitInBatches(db, entries.map(e => ({
    ref: db.collection(e.collection).doc(e.id),
    data: Object.fromEntries(Object.entries(e.previous).map(([k, v]) => [k, v === null ? del : v])),
  })));
  console.log('Rollback applied.');
  process.exit(0);
}

const [usersSnap, propsSnap] = await Promise.all([
  db.collection('users').get(),
  db.collection('properties').get(),
]);
const userNames = new Map(usersSnap.docs.map(d => [d.id, realName(d.data().name)]));
const propertyOwners = new Map(propsSnap.docs.map(d => [d.id, d.data().ownerId]));
console.log(`users: ${usersSnap.size} (${[...userNames.values()].filter(Boolean).length} with names), properties: ${propsSnap.size}`);

const planned = [];
for (const col of COLLECTIONS) {
  const snap = await db.collection(col).get();
  let missing = 0; let unresolved = 0;
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const patch = {};
    const previous = {};
    const ownerId = d.ownerId || (col === 'maintenanceRequests' ? propertyOwners.get(d.propertyId) : undefined);
    if (col === 'maintenanceRequests' && !d.ownerId && ownerId) {
      patch.ownerId = ownerId; previous.ownerId = null;
    }
    if (!realName(d.tenantName)) {
      const name = d.tenantId ? userNames.get(d.tenantId) : undefined;
      if (name) { patch.tenantName = name; previous.tenantName = d.tenantName ?? null; }
      else unresolved++;
    }
    if (!realName(d.ownerName)) {
      const name = ownerId ? userNames.get(ownerId) : undefined;
      if (name) { patch.ownerName = name; previous.ownerName = d.ownerName ?? null; }
      else unresolved++;
    }
    if (Object.keys(patch).length) {
      missing++;
      planned.push({ collection: col, id: docSnap.id, patch, previous, ref: docSnap.ref });
    }
  }
  console.log(`${col}: ${snap.size} docs, ${missing} to patch, ${unresolved} unresolved name slot(s) left untouched`);
}
for (const p of planned) console.log(`  ${p.collection}/${p.id}:`, p.patch);
console.log(`Planned doc updates: ${planned.length}`);

if (!apply) {
  console.log('\nDry-run only. Re-run with --apply to write (rollback file first).');
  process.exit(0);
}
if (!planned.length) { console.log('Nothing to change.'); process.exit(0); }
const rollbackPath = `party-names-backfill-rollback-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(rollbackPath, JSON.stringify(
  planned.map(({ collection, id, previous }) => ({ collection, id, previous })), null, 2));
console.log(`Rollback file written: ${rollbackPath}`);
await commitInBatches(db, planned.map(p => ({ ref: p.ref, data: p.patch })));
console.log(`Applied ${planned.length} doc updates. Re-run dry-run to verify 0 planned (unresolved may remain).`);
