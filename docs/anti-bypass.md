# Anti-bypass: exact location & direct contact (2 Jan 2027)

Dev's rule: **directions only for active tenants**; nobody contacts
the owner behind the platform to avoid commission.

## Who sees what

| Viewer | Area (sector/city) | Exact address / pin / directions | Owner phone/WhatsApp/email/socials |
|---|---|---|---|
| Signed-out / renter, no active contract | yes, approximate only | **no** — locked panel (EN/FR/RW), CTA message/book via Terraviser | **no** |
| Booking approved (no active contract) | yes | **no** (strict) | **no** |
| Renter, contract `active` for that property | yes | yes | no (platform messages) |
| Contract `on_notice`/`expired`/`archived` | yes | **no** (revoked) | no |
| Property owner / systemAdmin | yes | yes | own data only |

## Data split

- `properties/{id}` — public-safe only: `publicArea`, `location`
  (mirrors `publicArea`), `ownerName`. Rules reject writes that add
  or change `exactAddress/address/coordinates/lat/lng/latitude/
  longitude/ownerPhone/ownerWhatsApp/ownerEmail` (deleting legacy
  values is allowed).
- `properties/{id}/private/location` — `{exactAddress, lat, lng,
  directionsNote}`. Read: owner, systemAdmin, or active-contract
  grant holder. Write: owner/systemAdmin.
- `properties/{id}/access/{tenantId}` — grant `{contractId, ...}`
  written when a contract activates (client `contractService` +
  migration backfill). Rules cannot query `contracts`, so the grant
  names the contract and rules **re-read it on every private read**:
  status must still be `active` with matching tenant/property.
  A forged or stale grant unlocks nothing.
- `publicProfiles/{slug}` — direct contact and social links are
  never published; rules reject `phone/whatsapp/email/socialLinks`
  and require the legacy `show*` toggles false. Publishing scrubs
  legacy values. Owner contact values stay in
  `users/{uid}/private/contact` (owner/systemAdmin only).
- `users/{uid}` — no longer readable by other signed-in users (it
  carries email + legacy `socialLinks.whatsapp`). Display names are
  denormalized (`property.ownerName`, conversation/contract
  partyNames). Side effect: client-side EmailJS notifications to
  owners stop firing (no readable owner email); in-app messages and
  booking requests are the notification path until a server-side
  notifier exists. Legacy `/p/:slug` pages without a published
  mirror now read as not-found for other users — owner re-saves in
  Settings to publish the mirror.

## Client gating

- Cards and owner-page listings: approximate area text only, no
  maps link for any viewer.
- Property detail: approximate area + locked explanation; entitled
  viewers get exact address, directions note, and a Google Maps
  directions link (coordinates preferred, else exact address).
- Contact panel sends a platform conversation message; booking is
  unchanged. No `tel:`/`wa.me/`/`mailto:` owner links anywhere.
- `propertyService` splits exact fields into the private subdoc on
  create/update and strips exact fields from every normalized
  property object. Owner forms have separate public-area and
  private exact-address fields.

## Backward compatibility

- Pre-migration docs: exact text may still sit in `location`.
  New UI renders `approxArea()` (stored `publicArea`, else
  `location` minus its first comma segment) and shows the legacy
  exact text only to entitled viewers. This is UI gating only —
  the value is still client-readable until the scrub phase.
- Old clients keep working through phase 1 (`location` untouched);
  after scrub they display the approximate area, which is correct
  public behaviour.
- Single-segment locations (e.g. only "Kimihurura") are treated as
  area and flagged `REVIEW` by the migration for owner confirmation.

## Deploy order

1. Merge client + `firestore.rules` together (rules first is safe:
   new subcollections are additive; the users-read tightening and
   publicProfiles contact ban need the new client, which no longer
   depends on either).
2. `node scripts/migrate-private-location.mjs` — dry-run; review
   `REVIEW` lines with owners.
3. `--apply` — copy exact to private, set `publicArea`, create
   active-contract grants, scrub publicProfiles contact/socials.
4. Verify live: signed-out + non-active renter see area only and
   the locked panel; active tenant, owner, systemAdmin see exact
   address + directions; owner public page has no direct contact.
5. `--apply --scrub` — replace `location` with `publicArea`, delete
   exact fields from public docs. This is the step that removes the
   client-side data leak; do not skip it.
6. Rollback if needed: `--rollback <file> --apply` (restores public
   docs/profiles; grants remain but unlock nothing without private
   docs). Reverting rules alone re-exposes owner docs — don't.

Not covered: photos/EXIF, description text owners type exact
addresses into, unit titles, or off-platform contact after a
contract is active. Those need moderation/copy checks, not rules.
