import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from './firebase';

export const debugCheckUserSlug = async (slug: string) => {
  console.log('Searching for slug:', slug);
  // role == 'owner' makes this provable under the users read rule.
  const q = query(collection(db, 'users'), where('role', '==', 'owner'), where('ownerSettings.slug', '==', slug), limit(1));
  const snap = await getDocs(q);
  console.log('Found docs:', snap.size);
  snap.forEach(d => {
    console.log('ID:', d.id, 'Data:', d.data());
  });
};
