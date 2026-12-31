/**
 * Centralized Status Enums for the Terraviser Property Operating System.
 * These enums drive the UI states, transition logic, and database queries.
 */

export enum PropertyLifecycle {
  DRAFT = 'draft',
  ACTIVE = 'active',
  PARTIALLY_OCCUPIED = 'partially_occupied',
  FULLY_OCCUPIED = 'fully_occupied',
  ARCHIVED = 'archived'
}

export enum UnitStatus {
  DRAFT = 'draft',
  AVAILABLE = 'available',
  RESERVED = 'reserved',
  OCCUPIED = 'occupied',
  VACATING = 'vacating',
  MAINTENANCE_HOLD = 'maintenance_hold',
  CANCELLED = 'cancelled',
  ARCHIVED = 'archived'
}

export enum BookingStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

export enum LeaseStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  TENANT_SIGNED = 'tenant_signed',
  OWNER_SIGNED = 'owner_signed',
  ACTIVE = 'active',
  ON_NOTICE = 'on_notice',
  TERMINATED = 'terminated',
  EXPIRED = 'expired'
}

export enum MaintenanceStatus {
  OPEN = 'open',
  OWNER_REVIEW = 'owner_review',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  WAITING_CONFIRMATION = 'waiting_confirmation',
  RESOLVED = 'resolved',
  CLOSED = 'closed'
}

export enum PaymentStatus {
  PENDING = 'pending',
  PROOF_UPLOADED = 'proof_uploaded',
  VERIFIED = 'verified',
  FAILED = 'failed',
  REFUNDED = 'refunded'
}

export interface StateTransition<T> {
  from: T;
  to: T[];
}

/**
 * Transition validation rules to prevent invalid states.
 */
export const UNIT_TRANSITIONS: Record<UnitStatus, UnitStatus[]> = {
  [UnitStatus.DRAFT]: [UnitStatus.AVAILABLE, UnitStatus.ARCHIVED],
  [UnitStatus.AVAILABLE]: [UnitStatus.RESERVED, UnitStatus.MAINTENANCE_HOLD, UnitStatus.ARCHIVED],
  [UnitStatus.RESERVED]: [UnitStatus.OCCUPIED, UnitStatus.AVAILABLE, UnitStatus.CANCELLED],
  [UnitStatus.OCCUPIED]: [UnitStatus.VACATING, UnitStatus.MAINTENANCE_HOLD],
  [UnitStatus.VACATING]: [UnitStatus.AVAILABLE, UnitStatus.MAINTENANCE_HOLD],
  [UnitStatus.MAINTENANCE_HOLD]: [UnitStatus.AVAILABLE, UnitStatus.ARCHIVED],
  [UnitStatus.CANCELLED]: [UnitStatus.DRAFT, UnitStatus.ARCHIVED],
  [UnitStatus.ARCHIVED]: [UnitStatus.DRAFT]
};
