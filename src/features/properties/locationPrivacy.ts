/**
 * Anti-bypass location privacy (Dev, 2 Jan 2027).
 *
 * Public/renter-non-active viewers see only the approximate area
 * (sector / neighbourhood / city). The exact address, coordinates and
 * directions unlock ONLY for the property owner, a systemAdmin, or a
 * renter with an ACTIVE contract (contracts.status == 'active') for
 * that property. An approved booking is NOT enough (strict).
 *
 * Data split:
 * - properties/{id}            public-safe: publicArea + location
 *                              (location mirrors publicArea after the
 *                              migration scrub; legacy docs may still
 *                              hold the exact text in location until
 *                              then — UI must render approxArea()).
 * - properties/{id}/private/location
 *                              exactAddress / lat / lng / directions
 *                              note. Rules: owner, systemAdmin, or
 *                              active-contract grant holder only.
 * - properties/{id}/access/{uid}
 *                              grant pointing at the contract; rules
 *                              re-check that contract is still active
 *                              on every private read, so expiry /
 *                              on_notice / archive revokes access.
 */
import type { Property } from '../../types';

/** Fields that must never sit on the public property doc. */
export const EXACT_LOCATION_FIELDS = [
  'exactAddress', 'address', 'coordinates', 'lat', 'lng',
  'latitude', 'longitude', 'ownerPhone', 'ownerWhatsApp', 'ownerEmail',
] as const;

/**
 * Derive an approximate area from a free-text exact location by
 * dropping the first comma segment (street / plot / building) when
 * more segments remain: "KG 11 Ave, Kimihurura, Kigali" ->
 * "Kimihurura, Kigali". A single segment is returned as-is (owners
 * who typed only a sector stay correct; the migration report flags
 * single-segment values for owner review because a lone street name
 * cannot be distinguished from a lone sector).
 */
export function derivePublicArea(location: string | undefined | null): string {
  const parts = (location ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  return parts.slice(1).join(', ');
}

/** The only location string public UI may render. */
export function approxArea(p: Pick<Property, 'publicArea' | 'location'>): string {
  return p.publicArea?.trim() || derivePublicArea(p.location);
}

export function directionsUrl(exact: {
  exactAddress?: string; lat?: number; lng?: number;
}): string | null {
  if (typeof exact.lat === 'number' && typeof exact.lng === 'number') {
    return `https://www.google.com/maps/dir/?api=1&destination=${exact.lat},${exact.lng}`;
  }
  if (exact.exactAddress?.trim()) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(exact.exactAddress.trim())}`;
  }
  return null;
}
