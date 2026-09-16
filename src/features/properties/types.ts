import { PropertyLifecycle, UnitStatus } from '../lifecycle/types';
import { Currency } from '../../types';

export interface Property {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  type: string;
  address: {
    street: string;
    city: string;
    state?: string;
    country: string;
    zip?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  amenities: string[];
  images: string[];
  lifecycleStatus: PropertyLifecycle;
  metadata: {
    totalUnits: number;
    yearBuilt?: number;
    squareFootage?: number;
  };
  createdAt: any;
  updatedAt: any;
}

export interface Unit {
  id: string;
  propertyId: string;
  ownerId: string;
  unitNumber: string; // e.g. "101", "A-12"
  floorLevel?: string;
  title: string;
  description: string;
  baseRent: number;
  currency: Currency;
  status: UnitStatus;
  amenities: string[];
  images: string[];
  currentTenantId?: string;
  currentLeaseId?: string;
  meters?: {
    electricity?: string;
    water?: string;
  };
  createdAt: any;
  updatedAt: any;
}

export interface UnitManagementState {
  units: Unit[];
  loading: boolean;
  error: string | null;
}
