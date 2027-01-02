/**
 * Firestore write sanitizer.
 *
 * Firestore throws `invalid-argument` ("Unsupported field value:
 * undefined") for an undefined value ANYWHERE in a write payload,
 * nested maps and arrays included — this app does not set
 * `ignoreUndefinedProperties`. The previous cleanData stripped only
 * top-level keys, so the owner Settings save (2 Jan 2027, live main
 * 6d1e574) failed twice with invalid-argument and never reached the
 * publicProfiles mirror: `ownerSettings.headerImage/profileImage`
 * and `ownerSettings.publicPage.{headline,location,coverImage,
 * logoImage}` / `socialLinks.*` were explicitly undefined for a
 * legacy owner on defaults, one level below cleanData's reach.
 *
 * stripUndefined therefore recurses through plain objects and
 * arrays. It preserves, by identity, everything that is not a plain
 * object/array: null, Date, and Firestore class instances such as
 * Timestamp, GeoPoint, DocumentReference and the FieldValue
 * sentinels (serverTimestamp() / deleteField() / arrayUnion()).
 * Undefined array elements are dropped (Firestore arrays cannot
 * hold undefined either). An object that becomes empty stays `{}`
 * so map-replace writes (updateDoc with a nested map) still clear
 * the stored map instead of silently keeping it.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function stripUndefined<T>(value: T, seen = new WeakSet<object>()): T {
  if (Array.isArray(value)) {
    if (seen.has(value)) return value;
    seen.add(value);
    return value
      .filter(item => item !== undefined)
      .map(item => stripUndefined(item, seen)) as T;
  }
  if (isPlainObject(value)) {
    if (seen.has(value)) return value;
    seen.add(value);
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) result[key] = stripUndefined(val, seen);
    }
    return result as T;
  }
  return value;
}

/**
 * Filters out undefined values from an object, recursively.
 * Useful for Firestore which throws errors when encountering
 * "undefined" at any depth.
 */
export function cleanData<T extends object>(data: T): T {
  return stripUndefined(data);
}
