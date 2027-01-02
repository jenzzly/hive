/**
 * Canonical roles (Phase 2, Dev 31 Dec 2026): renter / owner / systemAdmin.
 * Legacy docs may still hold tenant / admin / superAdmin / visitor until
 * scripts/migrate-roles.mjs is run (dry-run by default, not run yet).
 * Normalize at every user-read boundary; write only canonical values.
 * Firestore rules keep legacy aliases during the transition.
 * Field names (tenantId, unreadTenant, ...) are NOT renamed: they are
 * data identifiers, not role values.
 */
export type UserRole = 'renter' | 'owner' | 'systemAdmin';
export type LegacyUserRole = 'visitor' | 'tenant' | 'admin' | 'superAdmin';
export const USER_ROLES: UserRole[] = ['renter', 'owner', 'systemAdmin'];
export const ROLE_LABELS: Record<UserRole, string> = {
  renter: 'Renter', owner: 'Owner', systemAdmin: 'System admin',
};
export function normalizeUserRole(role: unknown): UserRole {
  if (role === 'owner') return 'owner';
  if (role === 'systemAdmin' || role === 'superAdmin' || role === 'admin') return 'systemAdmin';
  // tenant, renter, visitor, missing/unknown: least-privileged role.
  return 'renter';
}
export function isSystemAdminRole(role: unknown): boolean {
  return normalizeUserRole(role) === 'systemAdmin'
    && (role === 'systemAdmin' || role === 'superAdmin' || role === 'admin');
}

/** Denormalized party display names. Optional: legacy docs lack them and
 *  readers must fall back (see services/partyNames display helpers).
 *  Written at creation because rules do not let an owner read renter
 *  user docs (and vice versa for owner docs is allowed, renter is not). */
export interface PartyNames {
  tenantName?: string;
  ownerName?: string;
}
export type Language = 'en' | 'fr' | 'rw';
export type Currency = 'USD' | 'RWF';
export type OwnerTemplate = 'commercial' | 'residential' | 'both';

export interface OwnerPublicSettings {
  enabled: boolean;
  slug: string;
  displayName: string;
  bio: string;
  template: OwnerTemplate;
  headerImage?: string;
  profileImage?: string;
  socialLinks?: {
    whatsapp?: string;
    facebook?: string;
    instagram?: string;
    twitter?: string;
    website?: string;
  };
  fontFamily?: string;
  primaryColor?: string;
  /** Customizable public page (2 Jan 2027). Canonical owner copy;
   * a sanitized mirror is published to publicProfiles/{slug} so
   * signed-out visitors never read the users doc. Contact VALUES
   * (phone/WhatsApp/email) live in users/{uid}/private/contact,
   * never here — only the show/hide toggles below. */
  publicPage?: OwnerPublicPageSettings;
}

export type PublicPageTheme = 'violet' | 'emerald' | 'navy' | 'sunset' | 'mono' | 'sand';
export type PublicPageLayout = 'classic' | 'gallery' | 'minimal' | 'bold';
export type PublicPageFont = 'inter' | 'serif' | 'rounded';
export type PublicPageButtonRadius = 'pill' | 'rounded' | 'square';

export interface OwnerPublicPageSettings {
  theme: PublicPageTheme;
  layout: PublicPageLayout;
  /** Hex accent overriding the theme preset, e.g. "#6d28d9". */
  accentColor?: string;
  font: PublicPageFont;
  buttonRadius: PublicPageButtonRadius;
  headline?: string;
  location?: string;
  coverImage?: string;
  logoImage?: string;
  services?: string[];
  areas?: string[];
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    website?: string;
  };
  showPhone: boolean;
  showWhatsApp: boolean;
  showEmail: boolean;
  showStats: boolean;
  showListings: boolean;
}

/** Sanitized public mirror doc: publicProfiles/{slug}.
 * Public-readable only while enabled. Contains contact values ONLY
 * when the owner toggled them on (enforced again in firestore.rules).
 * verified / reviews / responseLabel are platform-set (systemAdmin);
 * owner writes cannot create or change them (rules). */
export interface PublicProfile {
  slug: string;
  ownerId: string;
  enabled: boolean;
  displayName: string;
  headline?: string;
  bio?: string;
  location?: string;
  coverImage?: string;
  logoImage?: string;
  memberSince?: string;
  services?: string[];
  areas?: string[];
  /** @deprecated Anti-bypass (2 Jan 2027): direct owner contact and
   * socials are no longer published or rendered; contact goes
   * through platform messages/booking. Kept optional only so legacy
   * mirror docs still type-check until the scrub migration runs. */
  socialLinks?: OwnerPublicPageSettings['socialLinks'];
  phone?: string;
  whatsapp?: string;
  email?: string;
  publicPage: OwnerPublicPageSettings;
  verified?: boolean;
  responseLabel?: string;
  reviews?: { author: string; rating: number; text: string; createdAt?: string }[];
  updatedAt?: string;
}

/** Owner-only contact values: users/{uid}/private/contact. */
export interface OwnerPrivateContact {
  phone?: string;
  whatsapp?: string;
  /** Display email override; empty = account email when shown. */
  email?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  language?: Language;
  currency?: Currency;
  location?: string;
  platformFee?: number; // Custom platform fee for owners (e.g. 5 for 5%)
  services?: string[]; // Array of services e.g. ['Legal', 'Maintenance', 'Tax']
  photoURL?: string;
  createdAt: string;
  /** Claimed public-page slug (/p/:slug). Live firestore.rules only
   * allow publicProfiles/{slug} create/update when slug equals this
   * field, so it must be written BEFORE publishing the mirror.
   * Legacy owners lack it — derive + claim on save (deriveOwnerSlug /
   * claimPublicSlug), or backfill (scripts/backfill-public-profiles.mjs). */
  publicSlug?: string;
  /** @deprecated Legacy top-level slug some owner docs carry; read as
   * a derivation fallback only, never written. */
  ownerSlug?: string;
  ownerSettings?: OwnerPublicSettings;
}

export type PropertyCategory =
  | 'Residential'
  | 'Commercial'
  | 'Storage / Utility'
  | 'Land / Outdoor'
  | 'Hospitality'
  | 'Mixed Use';

export type PropertyType =
  | 'Apartment' | 'House' | 'Shared Living' | 'Multi-Unit Residence'
  | 'Office' | 'Retail' | 'Food & Hospitality' | 'Industrial'
  | 'Storage' | 'Parking' | 'Specialized Storage'
  | 'Land' | 'Outdoor Space'
  | 'Short Stay'
  | 'Hybrid Property';

export type PropertySubcategory = string;
export type PropertyStatus = 'available' | 'occupied' | 'archived';

export interface Property {
  id: string;
  title: string;
  description: string;
  category: PropertyCategory;
  type: PropertyType;
  subcategory: PropertySubcategory;
  price: number;
  currency: Currency;            // USD or RWF
  /** Public-safe approximate area (sector/neighbourhood/city).
   * The exact address lives ONLY in properties/{id}/private/location
   * (anti-bypass, 2 Jan 2027). `location` mirrors publicArea after
   * the migration scrub; legacy docs may still hold exact text here,
   * so public UI must render approxArea(), never location raw. */
  publicArea?: string;
  location: string;
  /** Denormalized owner display name (owner user doc is no longer
   * readable by other users — it carries email/contact). */
  ownerName?: string;
  amenities: string[];
  images: string[];
  ownerId: string;
  tenantId?: string;
  status: PropertyStatus;
  isPublic: boolean;
  createdAt: string;
}

export interface Unit {
  id: string;
  propertyId: string;
  ownerId: string;
  title: string;
  description: string;
  price: number;
  currency: Currency;
  status: PropertyStatus;
  images: string[];
  amenities?: string[];
  createdAt: string;
}

export type ContractStatus = 'active' | 'expired' | 'on_notice' | 'archived';

/** Exact location: properties/{id}/private/location. Readable only
 * by the owner, a systemAdmin, or a renter with an ACTIVE contract
 * for the property (rules re-check the contract via the access
 * grant). Never copy these fields onto the public property doc. */
export interface PrivateLocation {
  exactAddress?: string;
  lat?: number;
  lng?: number;
  directionsNote?: string;
  updatedAt?: unknown;
}

export interface Contract extends PartyNames {
  id: string;
  propertyId: string;
  tenantId: string;
  ownerId: string;
  rentAmount: number;
  depositAmount: number;
  currency: Currency;
  startDate: string;
  endDate: string;
  contractDocumentURL?: string;
  status: ContractStatus;
  noticeDate?: string;
  noticePeriodDays?: number; // e.g. 15 for 15-day notice
  lateFeePercent?: number; // e.g. 2 for 2%
  lateFeeGraceDays?: number; // e.g. 5 days after due date
  createdAt: string;
}

export type MaintenancePriority = 'low' | 'medium' | 'high' | 'urgent';
export type MaintenanceStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'archived';

export interface MaintenanceRequest extends PartyNames {
  id: string;
  propertyId: string;
  tenantId: string;
  /** Denormalized from the property at creation (legacy docs lack it;
   *  owner access in rules still goes via parent-property ownership). */
  ownerId?: string;
  title: string;
  description: string;
  images: string[];
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  createdAt: string;
  resolvedAt?: string;
  repairCost?: number;
  ownerComment?: string;
  timeline?: string; // Estimated timeline, e.g. "Expected completion: Friday"
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'archived';

export interface BookingRequest extends PartyNames {
  id: string;
  propertyId: string;
  unitId?: string; // Optional if booking a specific unit
  tenantId: string;
  ownerId: string;
  message: string;
  moveInDate?: string;
  durationMonths?: number;
  phone?: string;
  status: BookingStatus;
  createdAt: string;
}

export interface PlatformSettings {
  serviceFeePercent: number;
  serviceFeeFixed: number;
  serviceFeeType: 'percent' | 'fixed';
  defaultCurrency: Currency;
  defaultLanguage: Language;
  updatedAt: string;
  updatedBy: string;
}

export interface PropertyFilters {
  location: string;
  category: string;
  type: string;
  subcategory: string;
  minPrice: number;
  maxPrice: number;
}

export interface Conversation extends PartyNames {
  id: string;
  propertyId: string;
  propertyTitle: string;
  ownerId: string;
  tenantId: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadOwner: number;
  unreadTenant: number;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  recipientRole: 'owner' | 'renter'; // legacy docs may hold 'tenant'
  text: string;
  createdAt: string;
}

// ── Rent Payments ──────────────────────────────────────────────────────
export type PaymentStatus = 'pending' | 'verified' | 'rejected' | 'archived';
export type PaymentMethod = 'momo' | 'cash' | 'bank' | 'other';

export interface RentPayment extends PartyNames {
  id: string;
  propertyId: string;
  contractId: string;
  tenantId: string;
  ownerId: string;
  month: string;
  amount: number;
  currency: Currency;
  proofUrl: string;
  notes: string;
  status: PaymentStatus;
  ebmUrl?: string; // Owner receipt
  createdAt: string;
  verifiedAt?: string;
  // Rent Roll audit fields (31 Dec 2026). Optional so legacy docs read fine.
  unitId?: string;
  method?: PaymentMethod;
  paidAt?: string; // ISO date the money was received (manual entry)
  recordedBy?: string; // uid of owner who recorded a manual payment
  verifiedBy?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectReason?: string;
}

// ── Reimbursement Requests ─────────────────────────────────────────────
export type ReimbursementStatus = 'pending' | 'approved' | 'rejected' | 'paid' | 'archived';

export interface ReimbursementRequest {
  id: string;
  propertyId: string;
  tenantId: string;
  ownerId: string;
  title: string;
  description: string;
  amount: number;
  currency: Currency;
  receiptUrls: string[];
  status: ReimbursementStatus;
  ownerNote?: string;
  createdAt: string;
  resolvedAt?: string;
}