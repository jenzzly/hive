import { UnitStatus, UNIT_TRANSITIONS } from './types';
import { db } from '../../services/firebase';
import { doc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';

/**
 * WorkflowEngine handles all state transitions for units, leases, and maintenance.
 * It ensures that data remains consistent and invalid transitions are blocked.
 */
export const WorkflowEngine = {
  /**
   * Transitions a unit to a new state if the transition is valid.
   */
  async transitionUnit(unitId: string, nextStatus: UnitStatus, propertyId: string) {
    const unitRef = doc(db, 'properties', propertyId, 'units', unitId);
    const unitSnap = await getDoc(unitRef);

    if (!unitSnap.exists()) {
      throw new Error(`Unit ${unitId} does not exist`);
    }

    const currentStatus = unitSnap.data().status as UnitStatus;

    if (!UNIT_TRANSITIONS[currentStatus].includes(nextStatus)) {
      throw new Error(`Invalid transition: ${currentStatus} -> ${nextStatus}`);
    }

    await updateDoc(unitRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
      [`history.${Date.now()}`]: {
        from: currentStatus,
        to: nextStatus,
        timestamp: new Date().toISOString()
      }
    });

    // Side effect: Update property status if necessary
    await this.syncPropertyOccupancy(propertyId);
  },

  /**
   * Calculates property-level occupancy status based on its units.
   */
  async syncPropertyOccupancy(propertyId: string) {
    // Logic to aggregate unit statuses and update parent property
    // e.g. if all units are occupied -> fully_occupied
  }
};
