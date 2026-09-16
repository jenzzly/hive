import { LeaseStatus } from '../lifecycle/types';
import { Currency } from '../../types';

export interface Lease {
  id: string;
  unitId: string;
  propertyId: string;
  ownerId: string;
  tenantId: string;
  
  status: LeaseStatus;
  startDate: string;
  endDate: string;
  rentAmount: number;
  depositAmount: number;
  currency: Currency;
  
  terms: {
    noticePeriodDays: number;
    lateFeePercent: number;
    lateFeeGraceDays: number;
    utilitiesIncluded: string[];
  };
  
  documents: {
    leaseAgreementUrl?: string;
    signedAgreementUrl?: string;
    idProofUrl?: string;
    incomeProofUrl?: string;
  };
  
  history: {
    action: string;
    performedBy: string;
    timestamp: string;
    note?: string;
  }[];
  
  createdAt: any;
  updatedAt: any;
}
