import { db } from '../../services/firebase';
import { 
  collection, doc, getDocs, getDoc, addDoc, updateDoc, 
  deleteDoc, query, where, serverTimestamp, writeBatch 
} from 'firebase/firestore';
import { Unit } from './types';
import { UnitStatus } from '../lifecycle/types';

export const UnitService = {
  /**
   * Fetch all units for a specific property.
   */
  async getUnitsByProperty(propertyId: string): Promise<Unit[]> {
    const unitsRef = collection(db, 'properties', propertyId, 'units');
    const snap = await getDocs(unitsRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Unit));
  },

  /**
   * Create a new unit.
   */
  async createUnit(propertyId: string, data: Partial<Unit>): Promise<string> {
    const unitsRef = collection(db, 'properties', propertyId, 'units');
    const docRef = await addDoc(unitsRef, {
      ...data,
      propertyId,
      status: data.status || UnitStatus.DRAFT,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  /**
   * Bulk create units (useful for large buildings).
   */
  async bulkCreateUnits(propertyId: string, units: Partial<Unit>[]): Promise<void> {
    const batch = writeBatch(db);
    const unitsRef = collection(db, 'properties', propertyId, 'units');
    
    units.forEach(unitData => {
      const newDocRef = doc(unitsRef);
      batch.set(newDocRef, {
        ...unitData,
        propertyId,
        status: unitData.status || UnitStatus.DRAFT,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  },

  /**
   * Update unit details.
   */
  async updateUnit(propertyId: string, unitId: string, data: Partial<Unit>): Promise<void> {
    const unitRef = doc(db, 'properties', propertyId, 'units', unitId);
    await updateDoc(unitRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Delete a unit (soft delete recommended in production).
   */
  async deleteUnit(propertyId: string, unitId: string): Promise<void> {
    const unitRef = doc(db, 'properties', propertyId, 'units', unitId);
    await deleteDoc(unitRef);
  }
};
