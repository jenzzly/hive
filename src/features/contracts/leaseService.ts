import { db } from '../../services/firebase';
import { 
  collection, doc, addDoc, updateDoc, getDoc, 
  query, where, getDocs, serverTimestamp 
} from 'firebase/firestore';
import { Lease } from './types';
import { LeaseStatus, UnitStatus } from '../lifecycle/types';
import { WorkflowEngine } from '../lifecycle/workflowEngine';

export const LeaseService = {
  /**
   * Initialize a new lease for a unit.
   * Sets unit status to RESERVED during the application/signing phase.
   */
  async createLease(leaseData: Partial<Lease>): Promise<string> {
    if (!leaseData.unitId || !leaseData.propertyId) throw new Error('Missing unit or property ID');

    const leaseRef = collection(db, 'leases');
    const docRef = await addDoc(leaseRef, {
      ...leaseData,
      status: LeaseStatus.DRAFT,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Automatically transition unit to RESERVED
    await WorkflowEngine.transitionUnit(leaseData.unitId, UnitStatus.RESERVED, leaseData.propertyId);

    return docRef.id;
  },

  /**
   * Finalize lease after tenant signs.
   * Sets unit status to OCCUPIED.
   */
  async activateLease(leaseId: string): Promise<void> {
    const leaseRef = doc(db, 'leases', leaseId);
    const leaseSnap = await getDoc(leaseRef);
    if (!leaseSnap.exists()) throw new Error('Lease not found');

    const lease = leaseSnap.data() as Lease;
    await updateDoc(leaseRef, {
      status: LeaseStatus.ACTIVE,
      updatedAt: serverTimestamp(),
    });

    await WorkflowEngine.transitionUnit(lease.unitId, UnitStatus.OCCUPIED, lease.propertyId);
  },

  /**
   * Fetch leases for a specific owner or tenant.
   */
  async getLeases(role: 'ownerId' | 'tenantId', userId: string): Promise<Lease[]> {
    const leaseRef = collection(db, 'leases');
    const q = query(leaseRef, where(role, '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Lease));
  }
};
