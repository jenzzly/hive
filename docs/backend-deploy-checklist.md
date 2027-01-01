# Hive backend deploy checklist — indexes, party names, roles

Base: jenzzly/hive main `b717d7e`. Nothing here is deployed by
merging the PR. Each step is a separate approved action, in order.

## 1. Firestore composite indexes (17, already on main)

`firestore.indexes.json` on main already contains all 17 indexes
below (verified against main, fieldOverrides empty). The file is
**not** changed by the backend PR. What remains is creating them in
the Firebase project (hive-def63) if they are not already built:
queries using `where(party) + orderBy(createdAt)` fail with
`failed-precondition` until their index finishes building.

| # | Collection | Fields |
|---|---|---|
| 1 | properties | isPublic ascending, status ascending |
| 2 | properties | ownerId ascending, createdAt descending |
| 3 | contracts | tenantId ascending, createdAt descending |
| 4 | contracts | ownerId ascending, createdAt descending |
| 5 | maintenanceRequests | tenantId ascending, createdAt descending |
| 6 | maintenanceRequests | propertyId ascending, createdAt descending |
| 7 | bookingRequests | tenantId ascending, createdAt descending |
| 8 | bookingRequests | ownerId ascending, createdAt descending |
| 9 | rentPayments | tenantId ascending, createdAt descending |
| 10 | rentPayments | ownerId ascending, createdAt descending |
| 11 | rentPayments | propertyId ascending, createdAt descending |
| 12 | rentPayments | status ascending, createdAt descending |
| 13 | rentPayments | status ascending, currency ascending |
| 14 | reimbursementRequests | tenantId ascending, createdAt descending |
| 15 | reimbursementRequests | ownerId ascending, createdAt descending |
| 16 | units | propertyId ascending, createdAt descending |
| 17 | messages | conversationId ascending, createdAt ascending |

### Console deploy checklist (no CLI required)

- [ ] Firebase console -> hive-def63 -> Firestore Database ->
      Indexes -> Composite. Screenshot/export the existing list
      first.
- [ ] Compare against the 17 above. **Do not delete any
      console-only index** that is not in the file: it may serve a
      query this repo no longer shows, or another client. Record
      console-only indexes in the PR/run log instead; dropping one
      is a separate decision after checking query usage.
- [ ] For each of the 17 missing in console: Add index ->
      collection ID + fields in the order/direction above ->
      query scope Collection -> Create. (Or, with Firebase CLI in a
      trusted checkout: `firebase deploy --only firestore:indexes`
      — same warning: the CLI deletes console indexes absent from
      the file, so reconcile console-only indexes into the file
      first if using the CLI.)
- [ ] Wait until every index shows **Enabled** (building can take
      minutes; small data, expect fast). Do not judge query fixes
      while any index is still Building.
- [ ] Smoke-test signed in as owner and renter: dashboard lists,
      rent roll, payments, maintenance, messages thread load with
      no `failed-precondition` / permission errors in console.
- [ ] Record date, who deployed, console-only indexes found, and
      Enabled confirmation in the run log.

## 2. Rules + client (party names, canonical roles)

- [ ] Deploy `firestore.rules` first (aliases accept legacy +
      canonical roles; name fields type-checked, fill-only on
      renter edits). Emulator-test before deploy if available:
      register renter/owner OK, systemAdmin self-register denied,
      legacy tenant/superAdmin docs still read, owner unit save,
      renter payment edit on a legacy doc without names.
- [ ] Deploy client (Vercel). New registrations write
      renter/owner; new bookingRequests/contracts/rentPayments/
      maintenanceRequests/conversations stamp tenantName/ownerName.
- [ ] Smoke-test: renter booking + message, owner sees renter name
      (not `Renter <id6>`) on booking/contract/payment/maintenance/
      conversation; owner manual payment; system admin lands on
      /system-admin; /admin, /super-admin, /tenant-analytics
      redirects/aliases work.

## 3. Data scripts (dry-run first, each --apply separately approved)

Both scripts need `firebase-admin` + a service-account key in a
trusted ops environment (not a package.json dependency, never in
the browser). Set `EXPECTED_FIREBASE_PROJECT_ID=hive-def63`.

- [ ] `node scripts/backfill-party-names.mjs` — review per-collection
      patch/unresolved counts. Unresolved = user doc missing/no
      name; those stay on display fallback.
- [ ] `node scripts/backfill-party-names.mjs --apply` — keep the
      rollback file it writes; re-run dry-run, expect 0 planned.
- [ ] `node scripts/migrate-roles.mjs` — review role counts. If
      `admin` > 0, confirm each such person should hold systemAdmin
      (universal access) before applying.
- [ ] `node scripts/migrate-roles.mjs --apply`
      (+ `--confirm-admin-to-system-admin` only if admin > 0 and
      confirmed). Keep rollback file; re-run dry-run, expect
      tenant/admin/superAdmin/visitor = 0.
- [ ] After a soak period with zero legacy roles and no old
      clients: alias-removal commit (rules drop tenant/admin/
      superAdmin, registration drops tenant, normalizeUserRole
      legacy branches, AdminShell/TenantShell file renames).
