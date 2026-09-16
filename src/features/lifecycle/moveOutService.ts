import { db } from '../../services/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { UnitStatus, LeaseStatus } from './types';
import { WorkflowEngine } from './workflowEngine';

export const MoveOutService = {
  /**
   * Tenant or Owner gives notice to terminate the lease.
   */
  async giveNotice(leaseId: string, unitId: string, propertyId: string, noticeDate: string) {
    const leaseRef = doc(db, 'leases', leaseId);
    
    await updateDoc(leaseRef, {
      status: LeaseStatus.ON_NOTICE,
      noticeDate,
      updatedAt: serverTimestamp(),
    });

    // Transition unit to VACATING
    await WorkflowEngine.transitionUnit(unitId, UnitStatus.VACATING, propertyId);
    
    // Automation: Trigger relisting logic or notify potential tenants
  },

  /**
   * Complete the move-out process after inspection.
   */
  async finalizeMoveOut(leaseId: string, unitId: string, propertyId: string, reconciliation: {
    damagesCost: number;
    unpaidRent: number;
    depositRefund: number;
    inspectionReportUrl: string;
  }) {
    const leaseRef = doc(db, 'leases', leaseId);
    
    await updateDoc(leaseRef, {
      status: LeaseStatus.TERMINATED,
      reconciliation,
      terminatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Transition unit to AVAILABLE or MAINTENANCE_HOLD if damages are high
    const nextUnitStatus = reconciliation.damagesCost > 10000 ? UnitStatus.MAINTENANCE_HOLD : UnitStatus.AVAILABLE;
    await WorkflowEngine.transitionUnit(unitId, nextUnitStatus, propertyId);
  }
};
