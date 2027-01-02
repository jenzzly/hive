#!/usr/bin/env node
/**
 * Unit tests for the owner public-page save payload builders
 * (src/features/owner-public/payloads.ts + src/utils/db.ts).
 *
 * Regression: 2 Jan 2027, live main 6d1e574 — legacy owner saving
 * Settings defaults (slug `janvier`, accent `#255db6`, no
 * headline/cover/logo/socials) got Firestore `invalid-argument`
 * twice and no publicProfiles mirror, because nested undefined
 * optionals reached updateDoc. These tests pin the exact payloads
 * for that owner, plus create/update/deleteField, accent hex,
 * rules-whitelist/size validation, and recursive undefined
 * stripping.
 *
 * Run: npm run test:owner-payloads
 * Compiles the three pure TS modules to a temp dir with the repo's
 * TypeScript (no Firebase, no network), then asserts in Node.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(path.join(tmpdir(), 'hive-payload-test-'));
try {
  execFileSync(process.execPath, [
    path.join(root, 'node_modules/typescript/bin/tsc'),
    'src/features/owner-public/payloads.ts',
    '--outDir', out, '--module', 'commonjs', '--target', 'es2020',
    '--moduleResolution', 'node', '--skipLibCheck', '--strict',
  ], { cwd: root, stdio: 'inherit' });
} catch {
  console.error('tsc compile of payload modules failed');
  process.exit(1);
}
const require = createRequire(import.meta.url);
const payloads = require(path.join(out, 'features/owner-public/payloads.js'));
const presets = require(path.join(out, 'features/owner-public/presets.js'));
const db = require(path.join(out, 'utils/db.js'));
const {
  buildOwnerSettingsWrite, buildPrivateContactPayload,
  buildPublicProfilePayload, PUBLIC_PROFILE_KEYS,
} = payloads;
const { resolvePublicPage, deriveOwnerSlug } = presets;
const { cleanData, stripUndefined } = db;

// Class instances, like real FieldValue sentinels: stripUndefined
// must preserve them by identity, not clone them as plain maps.
class FakeFieldValue { constructor(kind) { this.kind = kind; } }
const DELETE = new FakeFieldValue('deleteField');
const TS = new FakeFieldValue('serverTimestamp');
const sentinels = { deleteFieldValue: DELETE, updatedAtValue: TS };

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}
function assertNoUndefined(value, at = '$') {
  assert.notEqual(value, undefined, `undefined at ${at}`);
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoUndefined(v, `${at}[${i}]`));
  } else if (value && typeof value === 'object'
    && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [k, v] of Object.entries(value)) {
      assertNoUndefined(v, `${at}.${k}`);
    }
  }
}
function assertNoSentinel(value, at = '$') {
  assert.notEqual(value, DELETE, `deleteField sentinel at ${at}`);
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoSentinel(v, `${at}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoSentinel(v, `${at}.${k}`);
    }
  }
}

// The exact legacy owner from the live failure: no slug fields, no
// publicPage, legacy primaryColor #255db6, legacy WhatsApp link.
const legacyUser = {
  name: 'Janvier Byiringiro',
  location: undefined,
  photoURL: undefined,
  services: undefined,
  ownerSettings: {
    enabled: false,
    slug: '',
    displayName: '',
    bio: '',
    template: 'residential',
    primaryColor: '#255db6',
    socialLinks: { whatsapp: '+250788000000' },
  },
};
const legacyPage = resolvePublicPage(legacyUser.ownerSettings, legacyUser);

test('legacy defaults resolve to slug janvier + accent #255db6', () => {
  assert.equal(deriveOwnerSlug(legacyUser), 'janvier');
  assert.equal(legacyPage.accentColor, '#255db6');
  // These are the undefineds that used to reach Firestore:
  assert.equal(legacyPage.headline, undefined);
  assert.equal(legacyPage.coverImage, undefined);
  assert.equal(legacyPage.socialLinks.facebook, undefined);
});

test('users write (Settings step 1) has no undefined at any depth', () => {
  const write = buildOwnerSettingsWrite({
    existing: legacyUser.ownerSettings,
    enabled: true,
    slug: 'janvier',
    displayName: 'Janvier Byiringiro',
    bio: '',
    page: {
      ...legacyPage,
      headline: undefined, location: undefined,
      coverImage: undefined, logoImage: undefined,
      services: [], areas: [],
    },
  });
  assertNoUndefined(write);
  assert.equal(write.publicSlug, 'janvier');
  assert.equal(write.ownerSettings.primaryColor, '#255db6');
  assert.equal(write.ownerSettings.publicPage.accentColor, '#255db6');
  assert.ok(!('headerImage' in write.ownerSettings));
  assert.ok(!('profileImage' in write.ownerSettings));
  assert.ok(!('headline' in write.ownerSettings.publicPage));
  assert.ok(!('coverImage' in write.ownerSettings.publicPage));
  assert.deepEqual(write.ownerSettings.socialLinks, {});
  assert.deepEqual(write.ownerSettings.publicPage.socialLinks, {});
  // Legacy WhatsApp must not survive into the canonical copy
  // (Settings seeds it into private/contact first).
  assert.ok(!JSON.stringify(write).includes('788000000'));
});

test('mirror CREATE payload: whitelist keys, no deleteField, no undefined', () => {
  const payload = buildPublicProfilePayload({
    uid: 'uid-janvier', slug: 'janvier', enabled: true,
    displayName: 'Janvier Byiringiro', bio: '', memberSince: undefined,
    contact: { whatsapp: '+250788000000' }, page: legacyPage,
  }, { isCreate: true, sentinels });
  assertNoUndefined(payload);
  assertNoSentinel(payload);
  for (const key of Object.keys(payload)) {
    assert.ok(PUBLIC_PROFILE_KEYS.includes(key), `non-whitelist key ${key}`);
  }
  assert.equal(payload.slug, 'janvier');
  assert.equal(payload.ownerId, 'uid-janvier');
  assert.equal(payload.enabled, true);
  assert.equal(payload.publicPage.accentColor, '#255db6');
  assert.equal(payload.publicPage.showPhone, false);
  assert.equal(payload.publicPage.showWhatsApp, false);
  assert.equal(payload.publicPage.showEmail, false);
  assert.equal(payload.updatedAt, TS);
  assert.deepEqual(payload.services, []);
  assert.deepEqual(payload.areas, []);
  for (const absent of ['headline', 'bio', 'location', 'coverImage',
    'logoImage', 'memberSince', 'phone', 'whatsapp', 'email',
    'socialLinks', 'verified', 'reviews', 'responseLabel']) {
    assert.ok(!(absent in payload), `${absent} must be absent on create`);
  }
});

test('mirror UPDATE payload: dotted accent delete, legacy scrub, platform preserved', () => {
  const payload = buildPublicProfilePayload({
    uid: 'uid-janvier', slug: 'janvier', enabled: true,
    displayName: 'Janvier', bio: '',
    page: { ...legacyPage, accentColor: undefined },
  }, {
    isCreate: false, sentinels,
    existingKeys: ['slug', 'ownerId', 'verified', 'reviews',
      'responseLabel', 'phone', 'legacyJunk', 'bad.key'],
    existingPublicPageKeys: ['theme', 'accentColor', 'socialLinks'],
  });
  assertNoUndefined(payload);
  assert.equal(payload['publicPage.accentColor'], DELETE);
  assert.ok(!('publicPage' in payload), 'no nested map on update');
  assert.equal(payload.socialLinks, DELETE);
  assert.equal(payload.phone, DELETE);
  assert.equal(payload.whatsapp, DELETE);
  assert.equal(payload.email, DELETE);
  assert.equal(payload.headline, DELETE);
  assert.equal(payload.legacyJunk, DELETE);
  assert.equal(payload['publicPage.socialLinks'], DELETE);
  assert.ok(!('verified' in payload));
  assert.ok(!('reviews' in payload));
  assert.ok(!('responseLabel' in payload));
  assert.ok(!('bad.key' in payload), 'dotted legacy key not a field path');
});

test('accent hex validation: valid normalized, invalid omitted/deleted', () => {
  const base = {
    uid: 'u', slug: 'janvier', enabled: true, displayName: 'J',
    contact: {},
  };
  const upper = buildPublicProfilePayload(
    { ...base, page: { ...legacyPage, accentColor: '#255DB6' } },
    { isCreate: true, sentinels });
  assert.equal(upper.publicPage.accentColor, '#255db6');
  for (const bad of ['red', '#12345', '#255db6ff', '255db6', '', undefined]) {
    const created = buildPublicProfilePayload(
      { ...base, page: { ...legacyPage, accentColor: bad } },
      { isCreate: true, sentinels });
    assert.ok(!('accentColor' in created.publicPage), `accent ${bad}`);
    const updated = buildPublicProfilePayload(
      { ...base, page: { ...legacyPage, accentColor: bad } },
      { isCreate: false, sentinels });
    assert.equal(updated['publicPage.accentColor'], DELETE);
  }
});

test('rules sizes/enums: caps, list limits, invalid enums fall back', () => {
  const payload = buildPublicProfilePayload({
    uid: 'u', slug: 'janvier', enabled: true,
    displayName: 'x'.repeat(100), bio: 'y'.repeat(2000),
    memberSince: 12345, // non-string must not reach Firestore
    contact: {},
    page: {
      ...legacyPage,
      theme: 'neon', layout: 'weird', font: 'comic',
      buttonRadius: 'blob',
      headline: 'h'.repeat(200), location: 'l'.repeat(200),
      coverImage: 'javascript:alert(1)',
      logoImage: 'https://example.com/logo.png',
      services: Array.from({ length: 20 }, (_, i) => ` svc${i} `)
        .concat([undefined, '', 42]),
      areas: ['Kigali', undefined, ''],
    },
  }, { isCreate: true, sentinels });
  assertNoUndefined(payload);
  assert.equal(payload.displayName.length, 80);
  assert.equal(payload.bio.length, 1200);
  assert.equal(payload.headline.length, 120);
  assert.equal(payload.location.length, 80);
  assert.ok(payload.services.length <= 12);
  assert.ok(payload.services.every(s => typeof s === 'string' && s.length <= 60));
  assert.deepEqual(payload.areas, ['Kigali']);
  assert.equal(payload.publicPage.theme, 'violet');
  assert.equal(payload.publicPage.layout, 'classic');
  assert.equal(payload.publicPage.font, 'inter');
  assert.equal(payload.publicPage.buttonRadius, 'pill');
  assert.ok(!('coverImage' in payload));
  assert.equal(payload.logoImage, 'https://example.com/logo.png');
  assert.ok(!('memberSince' in payload));
});

test('private contact: omit empties on create, delete on update', () => {
  const created = buildPrivateContactPayload(
    { phone: undefined, whatsapp: ' +250788000000 ', email: '' },
    false, sentinels);
  assertNoUndefined(created);
  assertNoSentinel(created);
  assert.deepEqual(created, { whatsapp: '+250788000000' });
  assert.deepEqual(
    buildPrivateContactPayload({}, false, sentinels), {});
  const updated = buildPrivateContactPayload(
    { phone: '', whatsapp: '+250788000000' }, true, sentinels);
  assert.equal(updated.phone, DELETE);
  assert.equal(updated.email, DELETE);
  assert.equal(updated.whatsapp, '+250788000000');
});

test('cleanData/stripUndefined recurse and preserve sentinels/null/Date', () => {
  const date = new Date(0);
  const sentinel = new FakeFieldValue('arrayUnion');
  const cleaned = cleanData({
    a: undefined,
    nested: { b: undefined, c: { d: undefined, e: 1 }, f: {} },
    list: [1, undefined, { g: undefined, h: 2 }, undefined],
    keepNull: null,
    when: date,
    stamp: sentinel,
  });
  assertNoUndefined(cleaned);
  assert.deepEqual(cleaned.nested, { c: { e: 1 }, f: {} });
  assert.deepEqual(cleaned.list, [1, { h: 2 }]);
  assert.equal(cleaned.keepNull, null);
  assert.equal(cleaned.when, date);
  assert.equal(cleaned.stamp, sentinel);
  assert.equal(stripUndefined(undefined), undefined);
  assert.equal(stripUndefined(0), 0);
});

test('clearing cover/accent removes legacy mirrors from users write', () => {
  const write = buildOwnerSettingsWrite({
    existing: {
      ...legacyUser.ownerSettings,
      headerImage: 'https://example.com/old.jpg',
      profileImage: 'https://example.com/old.png',
    },
    enabled: true, slug: 'janvier', displayName: 'Janvier', bio: '',
    page: { ...legacyPage, accentColor: undefined },
  });
  assertNoUndefined(write);
  assert.ok(!('headerImage' in write.ownerSettings));
  assert.ok(!('profileImage' in write.ownerSettings));
  assert.ok(!('primaryColor' in write.ownerSettings));
});

rmSync(out, { recursive: true, force: true });
console.log(`\n${passed}/9 payload tests passed`);
