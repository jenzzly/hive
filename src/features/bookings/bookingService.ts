import { db } from '../../services/firebase';
import { 
  collection, doc, addDoc, updateDoc, getDoc, 
  query, where, getDocs, serverTimestamp 
} from 'firebase/firestore';
import { BookingStatus, UnitStatus } from '../lifecycle/types';
import { WorkflowEngine } from '../lifecycle/workflowEngine';

export const BookingService = {
  /**
   * Create a new booking request for a unit.
   */
  async createRequest(data: {
    propertyId: string;
    unitId: string;
    tenantId: string;
    ownerId: string;
    message: string;
  }) {
    const bookingRef = collection(db, 'bookings');
    const docRef = await addDoc(bookingRef, {
      ...data,
      status: BookingStatus.PENDING,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  /**
   * Approve a booking.
   * This triggers the next step in the lifecycle: Payment Request.
   */
  async approveBooking(bookingId: string) {
    const bookingRef = doc(db, 'bookings', bookingId);
    const snap = await getDoc(bookingRef);
    if (!snap.exists()) throw new Error('Booking not found');

    const booking = snap.data();
    
    await updateDoc(bookingRef, {
      status: BookingStatus.APPROVED,
      updatedAt: serverTimestamp(),
    });

    // Transition unit to RESERVED
    await WorkflowEngine.transitionUnit(booking.unitId, UnitStatus.RESERVED, booking.propertyId);

    // side-effect: Send notification to tenant to pay deposit
    // notifyTenantToPay(booking.tenantId, booking.unitId);
  }
};
