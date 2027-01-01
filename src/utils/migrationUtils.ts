import { db } from '../services/firebase';
import { collection, getDocs, doc, query, limit, writeBatch, serverTimestamp } from 'firebase/firestore';
import { UnitStatus } from '../features/lifecycle/types';

/**
 * Migration Utility to convert legacy Properties into the new Property + Unit structure.
 * Every existing property will get a 'Default Unit' representing the rentable entity.
 *
 * PRIVILEGED ONLY: the whole-collection properties list denies for
 * owner/tenant under the read rules. Bounded — if `truncated` comes
 * back true, run again (already-migrated properties are skipped).
 * No callers in the app today; keep it that way outside admin tooling.
 */
export const migratePropertiesToUnits = async (max = 500) => {
  const propertiesRef = collection(db, 'properties');
  const snap = await getDocs(query(propertiesRef, limit(max)));
  
  const batch = writeBatch(db);
  let count = 0;

  for (const propertyDoc of snap.docs) {
    const data = propertyDoc.data();
    
    // Check if property already has units to avoid duplicate migration
    const unitsRef = collection(db, 'properties', propertyDoc.id, 'units');
    const unitSnap = await getDocs(query(unitsRef, limit(1)));
    
    if (unitSnap.empty) {
      // Create a default unit based on the property's core details
      const newUnitRef = doc(unitsRef);
      batch.set(newUnitRef, {
        unitNumber: 'Main',
        title: data.title || 'Default Unit',
        description: data.description || '',
        baseRent: data.price || 0,
        currency: data.currency || 'USD',
        status: data.status === 'occupied' ? UnitStatus.OCCUPIED : UnitStatus.AVAILABLE,
        amenities: data.amenities || [],
        images: data.images || [],
        ownerId: data.ownerId,
        propertyId: propertyDoc.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  if (count > 0) {
    await batch.commit();
    console.log(`Successfully migrated ${count} properties to unit-first structure.`);
  } else {
    console.log('No properties needed migration.');
  }
  return { migrated: count, scanned: snap.size, truncated: snap.size >= max };
};
