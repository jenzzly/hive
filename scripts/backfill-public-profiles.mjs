#!/usr/bin/env node
/**
 * Backfill owner publicSlug + publicProfiles mirror (2 Jan 2027).
 *
 * Why: live firestore.rules only allow publicProfiles/{slug}
 * create/update when slug == users/{uid}.publicSlug. Legacy owners
 * (e.g. /p/janvier) have no publicSlug and no mirror, so the
 * customizer save failed and the public page stayed unpublished.
 * The client now claims-then-publishes on save; this script heals
 * existing owners without waiting for each to re-save.
 *
 * For every role=='owner' user with ownerSettings.enabled, or an
 * existing slug field, it derives the slug in client order
 * (publicSlug > ownerSlug > ownerSettings.slug > first name token),
 * then on --apply:
 *   1) users/{uid}.publicSlug = slug        (the claim)
 *   2) publicProfiles/{slug} = sanitized mirror (merge; platform
 *      verified/reviews/responseLabel preserved; contact/socials
 *      scrubbed; enabled mirrors ownerSettings.enabled)
 * Collisions (two owners deriving one slug, or a mirror owned by
 * someone else) are REVIEW lines and are skipped, never overwritten.
 *
 *   node scripts/backfill-public-profiles.mjs            # dry-run
 *   node scripts/backfill-public-profiles.mjs --slug=janvier
 *   node scripts/backfill-public-profiles.mjs --apply
 *   node scripts/backfill-public-profiles.mjs --rollback <file> --apply
 *
 * DRY-RUN BY DEFAULT. Rollback file (previous publicSlug + mirror)
 * is written BEFORE any write. Idempotent: a second run plans zero
 * changes. Trusted ops environment only; firebase-admin is not a
 * package dep.
 *   npm i -D firebase-admin
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/key.json \
 *     EXPECTED_FIREBASE_PROJECT_ID=hive-def63 \
 *     node scripts/backfill-public-profiles.mjs
 */
import { writeFileSync, readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const args = new Set(argv);
const apply = args.has('--apply');
const rollbackIdx = argv.indexOf('--rollback');
const rollbackFile = rollbackIdx >= 0 ? argv[rollbackIdx + 1] : null;
const onlySlug = (argv.find(a => a.startsWith('--slug=')) || '').slice(7) || null;
const onlyUid = (argv.find(a => a.startsWith('--uid=')) || '').slice(6) || null;

// --- slug / page derivation: keep in sync with
// src/features/owner-public/presets.ts (cleanSlug/deriveOwnerSlug/
// resolvePublicPage defaults) and publicProfileService payload.
function cleanSlug(v) {
  return String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
}
function deriveSlug(u) {
  return cleanSlug(u.publicSlug) || cleanSlug(u.ownerSlug)
    || cleanSlug(u.ownerSettings?.slug)
    || cleanSlug(String(u.name ?? '').trim().split(/\s+/)[0]);
}
function safeUrl(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try { const u = new URL(s); return u.protocol === 'https:' ? u.toString() : ''; }
  catch { return ''; }
}
function cleanList(v, max = 12) {
  return Array.isArray(v)
    ? v.filter(x => typeof x === 'string').map(x => x.trim().slice(0, 60))
        .filter(Boolean).slice(0, max)
    : [];
}
const THEMES = ['violet', 'emerald', 'navy', 'sunset', 'mono', 'sand'];
const LAYOUTS = ['classic', 'gallery', 'minimal', 'bold'];
const FONTS = ['inter', 'serif', 'rounded'];
function mirrorFor(uid, u, slug, FV) {
  const s = u.ownerSettings ?? {};
  const p = s.publicPage ?? {};
  const accent = /^#[0-9a-fA-F]{6}$/.test(p.accentColor ?? s.primaryColor ?? '')
    ? String(p.accentColor ?? s.primaryColor).toLowerCase() : null;
  const created = u.createdAt?.toDate?.()?.toISOString?.()
    ?? (typeof u.createdAt === 'string' ? u.createdAt : null);
  const m = {
    slug,
    ownerId: uid,
    enabled: !!s.enabled,
    displayName: String(s.displayName || u.name || 'Owner').slice(0, 80),
    services: cleanList(p.services ?? u.services),
    areas: cleanList(p.areas),
    publicPage: {
      theme: THEMES.includes(p.theme) ? p.theme : 'violet',
      layout: LAYOUTS.includes(p.layout) ? p.layout : 'classic',
      font: FONTS.includes(p.font) ? p.font : 'inter',
      buttonRadius: ['pill', 'rounded', 'square'].includes(p.buttonRadius)
        ? p.buttonRadius : 'pill',
      showPhone: false, showWhatsApp: false, showEmail: false,
      showStats: p.showStats ?? true,
      showListings: p.showListings ?? true,
      ...(accent ? { accentColor: accent } : {}),
    },
    // Anti-bypass scrub of any legacy mirror contact/socials.
    socialLinks: FV.delete(), phone: FV.delete(),
    whatsapp: FV.delete(), email: FV.delete(),
    updatedAt: FV.serverTimestamp(),
  };
  const optional = {
    headline: p.headline?.trim().slice(0, 120),
    bio: s.bio?.trim().slice(0, 1200),
    location: (p.location?.trim() || u.location || '').slice(0, 80) || undefined,
    coverImage: safeUrl(p.coverImage ?? s.headerImage) || undefined,
    logoImage: safeUrl(p.logoImage ?? s.profileImage ?? u.photoURL) || undefined,
    memberSince: created || undefined,
  };
  for (const [k, v] of Object.entries(optional)) m[k] = v || FV.delete();
  return m;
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
  console.log(`Rollback: ${saved.owners.length} owners`);
  if (!apply) { console.log('Dry-run only; pass --apply to restore.'); process.exit(0); }
  for (const o of saved.owners) {
    await db.doc(`users/${o.uid}`).set(
      { publicSlug: o.hadPublicSlug ? o.beforePublicSlug : FV.delete() },
      { merge: true });
    if (o.hadMirror) await db.doc(`publicProfiles/${o.slug}`).set(o.beforeMirror, { merge: false });
    else await db.doc(`publicProfiles/${o.slug}`).delete().catch(() => {});
  }
  console.log('Rollback applied.');
  process.exit(0);
}

const [users, profiles] = await Promise.all([
  db.collection('users').where('role', '==', 'owner').get(),
  db.collection('publicProfiles').get(),
]);
const mirrorBySlug = new Map(profiles.docs.map(d => [d.id, d.data()]));

const plan = [], review = [], claimedBy = new Map();
for (const doc of users.docs) {
  const u = doc.data();
  if (onlyUid && doc.id !== onlyUid) continue;
  const hasSlugField = !!(u.publicSlug || u.ownerSlug || u.ownerSettings?.slug);
  if (!u.ownerSettings?.enabled && !hasSlugField) continue; // no page intended
  const slug = deriveSlug(u);
  if (onlySlug && slug !== onlySlug) continue;
  if (!slug) { review.push(`${doc.id}: enabled page but no derivable slug (name="${u.name ?? ''}")`); continue; }
  if (claimedBy.has(slug) && claimedBy.get(slug) !== doc.id) {
    review.push(`${doc.id}: slug "${slug}" also derived for ${claimedBy.get(slug)} — resolve manually, skipped`);
    continue;
  }
  claimedBy.set(slug, doc.id);
  const mirror = mirrorBySlug.get(slug);
  if (mirror && mirror.ownerId !== doc.id) {
    review.push(`${doc.id}: publicProfiles/${slug} owned by ${mirror.ownerId} — skipped, not overwritten`);
    continue;
  }
  const needsClaim = u.publicSlug !== slug;
  const needsMirror = !mirror
    || mirror.enabled !== !!u.ownerSettings?.enabled
    || mirror.ownerId !== doc.id
    || 'phone' in mirror || 'whatsapp' in mirror
    || 'email' in mirror || 'socialLinks' in mirror;
  if (!needsClaim && !needsMirror) continue; // already healed
  plan.push({ uid: doc.id, slug, user: u, needsClaim, needsMirror,
    hadPublicSlug: 'publicSlug' in u, beforePublicSlug: u.publicSlug ?? null,
    hadMirror: !!mirror, beforeMirror: mirror ?? null });
}

console.log(`Owners scanned: ${users.size}; mirrors existing: ${profiles.size}`);
console.log(`To backfill: ${plan.length} (claim: ${plan.filter(p => p.needsClaim).length}, mirror: ${plan.filter(p => p.needsMirror).length})`);
for (const p of plan) {
  console.log(`  /p/${p.slug}  uid=${p.uid} enabled=${!!p.user.ownerSettings?.enabled}`
    + `${p.needsClaim ? ` claim:${p.beforePublicSlug ?? '(none)'}->${p.slug}` : ''}`
    + `${p.needsMirror ? (p.hadMirror ? ' mirror:update' : ' mirror:create') : ''}`);
}
for (const r of review) console.log(`REVIEW ${r}`);
if (!apply) { console.log('Dry-run only. Re-run with --apply to write.'); process.exit(0); }
if (!plan.length) { console.log('Nothing to do.'); process.exit(0); }

const rollbackPath = `public-profiles-rollback-${Date.now()}.json`;
writeFileSync(rollbackPath, JSON.stringify({ owners: plan.map(p => ({
  uid: p.uid, slug: p.slug, hadPublicSlug: p.hadPublicSlug,
  beforePublicSlug: p.beforePublicSlug, hadMirror: p.hadMirror,
  beforeMirror: p.beforeMirror,
})) }, null, 2));
console.log(`Rollback file: ${rollbackPath}`);

for (const p of plan) {
  // Claim first, then mirror — same order the client/rules require.
  if (p.needsClaim) {
    await db.doc(`users/${p.uid}`).set({ publicSlug: p.slug }, { merge: true });
  }
  await db.doc(`publicProfiles/${p.slug}`)
    .set(mirrorFor(p.uid, p.user, p.slug, FV), { merge: true });
  console.log(`  done /p/${p.slug}`);
}
console.log(`Backfilled ${plan.length} owner(s). Verify signed-out: /p/<slug> for each enabled page.`);
