#!/usr/bin/env node
/**
 * Anti-bypass location migration (Dev, 2 Jan 2027).
 *
 * Moves exact location data off the public-readable property doc:
 *   properties/{id}.location (legacy exact free-text) and any
 *   exactAddress/address/coordinates/lat/lng/owner* fields
 *     -> properties/{id}/private/location {exactAddress, lat, lng}
 *   properties/{id}.publicArea = derived approximate area
 *     (drop first comma segment; single-segment values are flagged
 *      for owner review — a lone street cannot be told from a sector)
 * Creates properties/{id}/access/{tenantId} grants for every ACTIVE
 * contract, and scrubs phone/whatsapp/email/socialLinks from
 * publicProfiles mirrors.
 *
 * PHASES (deploy order in docs/anti-bypass.md):
 *   node scripts/migrate-private-location.mjs            # dry-run report
 *   ... --apply        # copy exact->private, set publicArea,
 *                      # grants, scrub publicProfiles. Public doc
 *                      # still holds legacy location (old clients OK).
 *   ... --apply --scrub# additionally replace location with
 *                      # publicArea and delete exact fields from the
 *                      # public doc. Run ONLY after the anti-bypass
 *                      # client + rules are live and verified.
 *   ... --rollback <file>
 *
 * DRY-RUN BY DEFAULT. Rollback file (previous public fields +
 * private doc existence) is written BEFORE any write. Idempotent.
 * Trusted ops environment only; firebase-admin is not a package dep.
 *   npm i -D firebase-admin
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/key.json \
 *     EXPECTED_FIREBASE_PROJECT_ID=hive-def63 \
 *     node scripts/migrate-private-location.mjs
 */
import { writeFileSync, readFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const scrub = args.has('--scrub');
const rollbackIdx = process.argv.indexOf('--rollback');
const rollbackFile = rollbackIdx >= 0 ? process.argv[rollbackIdx + 1] : null;
if (scrub && !apply) { console.error('--scrub requires --apply'); process.exit(2); }

const EXACT_FIELDS = ['exactAddress', 'address', 'coordinates', 'lat', 'lng',
  'latitude', 'longitude', 'ownerPhone', 'ownerWhatsApp', 'ownerEmail'];

function derivePublicArea(location) {
  const parts = String(location ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : parts.slice(1).join(', ');
}
function exactFrom(data) {
  const out = {};
  if (data.exactAddress) out.exactAddress = String(data.exactAddress);
  else if (data.address?.street) {
    out.exactAddress = [data.address.street, data.address.city,
      data.address.state, data.address.country].filter(Boolean).join(', ');
  } else if (data.location && data.location !== derivePublicArea(data.location)) {
    out.exactAddress = String(data.location);
  }
  const lat = data.lat ?? data.latitude ?? data.coordinates?.lat ?? data.address?.coordinates?.lat;
  const lng = data.lng ?? data.longitude ?? data.coordinates?.lng ?? data.address?.coordinates?.lng;
  if (typeof lat === 'number') out.lat = lat;
  if (typeof lng === 'number') out.lng = lng;
  return out;
}

async function loadDb() {
  let admin;
  try { admin = (await import('firebase-admin')).default; }
  catch { console.error('firebase-admin not installed: npm i -D firebase-admin (ops checkout)'); process.exit(2); }
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error('Set GOOGLE_APPLICATION_CREDENTIALS (ops environment only).'); process.exit(2);
  }
  const app = admin.initializeApp({ credential: admin.credential.applicationDefault() });
  const projectId = app.options.projectId
    || JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8')).project_id;
  console.log(`Project: ${projectId}`);
  const expected = process.env.EXPECTED_FIREBASE_PROJECT_ID;
  if (expected && expected !== projectId) {
    console.error(`Refusing: EXPECTED_FIREBASE_PROJECT_ID=${expected} != ${projectId}`); process.exit(2);
  }
  return { admin, db: admin.firestore() };
}

const { admin, db } = await loadDb();
const FV = admin.firestore.FieldValue;

if (rollbackFile) {
  const saved = JSON.parse(readFileSync(rollbackFile, 'utf8'));
  console.log(`Rollback: ${saved.properties.length} properties, ${saved.publicProfiles.length} profiles`);
  if (!apply) { console.log('Dry-run only; pass --apply to restore.'); process.exit(0); }
  for (const p of saved.properties) {
    await db.doc(`properties/${p.id}`).set(p.before, { merge: false });
    if (!p.hadPrivate) await db.doc(`properties/${p.id}/private/location`).delete().catch(() => {});
  }
  for (const p of saved.publicProfiles) {
    await db.doc(`publicProfiles/${p.id}`).set(p.before, { merge: false });
  }
  console.log('Rollback applied. Access grants left in place (harmless without private docs).');
  process.exit(0);
}

const props = await db.collection('properties').get();
const contracts = await db.collection('contracts').where('status', '==', 'active').get();
const profiles = await db.collection('publicProfiles').get();

const plan = { properties: [], grants: [], profiles: [], review: [] };
for (const doc of props.docs) {
  const d = doc.data();
  const publicArea = d.publicArea || derivePublicArea(d.location);
  const exact = exactFrom(d);
  const hasExactOnPublic = EXACT_FIELDS.some(f => f in d)
    || (d.location && d.location !== publicArea);
  if (d.location && !String(d.location).includes(',')) {
    plan.review.push(`${doc.id}: single-segment location "${d.location}" — confirm it is an area, not a street`);
  }
  if (!publicArea && !Object.keys(exact).length) continue;
  plan.properties.push({ id: doc.id, before: d, publicArea, exact, hasExactOnPublic });
}
for (const doc of contracts.docs) {
  const c = doc.data();
  if (c.propertyId && c.tenantId) {
    plan.grants.push({ propertyId: c.propertyId, tenantId: c.tenantId, contractId: doc.id });
  }
}
for (const doc of profiles.docs) {
  const d = doc.data();
  if ('phone' in d || 'whatsapp' in d || 'email' in d || 'socialLinks' in d
      || d.publicPage?.showPhone || d.publicPage?.showWhatsApp || d.publicPage?.showEmail) {
    plan.profiles.push({ id: doc.id, before: d });
  }
}

console.log(`Properties to update: ${plan.properties.length} (exact-on-public: ${plan.properties.filter(p => p.hasExactOnPublic).length})`);
console.log(`Active-contract access grants: ${plan.grants.length}`);
console.log(`Public profiles to scrub contact/socials: ${plan.profiles.length}`);
for (const r of plan.review) console.log(`REVIEW ${r}`);
if (!apply) { console.log('Dry-run only. Re-run with --apply (add --scrub only in phase 2).'); process.exit(0); }

const rollback = {
  properties: [], publicProfiles: plan.profiles.map(p => ({ id: p.id, before: p.before })),
};
for (const p of plan.properties) {
  const priv = await db.doc(`properties/${p.id}/private/location`).get();
  rollback.properties.push({ id: p.id, before: p.before, hadPrivate: priv.exists });
}
const rollbackPath = `private-location-rollback-${Date.now()}.json`;
writeFileSync(rollbackPath, JSON.stringify(rollback, null, 2));
console.log(`Rollback file: ${rollbackPath}`);

for (const p of plan.properties) {
  if (Object.keys(p.exact).length) {
    await db.doc(`properties/${p.id}/private/location`)
      .set({ ...p.exact, updatedAt: FV.serverTimestamp() }, { merge: true });
  }
  const update = { publicArea: p.publicArea };
  if (scrub) {
    update.location = p.publicArea;
    for (const f of EXACT_FIELDS) update[f] = FV.delete();
  }
  await db.doc(`properties/${p.id}`).update(update);
}
for (const g of plan.grants) {
  await db.doc(`properties/${g.propertyId}/access/${g.tenantId}`).set({
    contractId: g.contractId, propertyId: g.propertyId,
    tenantId: g.tenantId, updatedAt: FV.serverTimestamp(),
  });
}
for (const p of plan.profiles) {
  await db.doc(`publicProfiles/${p.id}`).update({
    phone: FV.delete(), whatsapp: FV.delete(), email: FV.delete(),
    socialLinks: FV.delete(),
    'publicPage.showPhone': false, 'publicPage.showWhatsApp': false,
    'publicPage.showEmail': false,
  });
}
console.log(`Applied${scrub ? ' + scrubbed' : ''}. Verify: signed-out listing shows area only; active tenant sees exact + directions.`);
