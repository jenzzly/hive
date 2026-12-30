import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { User, UserRole } from '../types';

export const registerUser = async (
  email: string,
  password: string,
  name: string,
  role: UserRole = 'tenant'
): Promise<User> => {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const { uid } = credential.user;

  const userData: User = {
    id: uid,
    name,
    email,
    role,
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', uid), {
    ...userData,
    createdAt: serverTimestamp(),
  });

  // Notify admins of the new registration. Create-only by Firestore
  // rules (doc id = uid), so repeats cannot overwrite the record.
  // Never fail registration because the notification failed.
  try {
    await setDoc(doc(db, 'adminNotifications', uid), {
      type: 'new_user',
      uid,
      email,
      fullName: name,
      phone: '',
      sellerType: role,
      site: 'terraviser.com',
      createdAt: serverTimestamp(),
      read: false,
    });
  } catch (err) {
    console.warn('[auth] admin notification failed:', err);
  }

  return userData;
};

export const loginUser = async (email: string, password: string): Promise<FirebaseUser> => {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
};

export const logoutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const getUserProfile = async (uid: string): Promise<User | null> => {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    id: snap.id,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt,
  } as User;
};

export const subscribeToAuthState = (
  callback: (user: FirebaseUser | null) => void
) => onAuthStateChanged(auth, callback);

export const resetPassword = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(auth, email, {
    url: 'http://terraviser.com/account_reset',
  });
};

export const verifyResetCode = async (code: string): Promise<string> => {
  return await verifyPasswordResetCode(auth, code);
};

export const confirmNewPassword = async (code: string, newPass: string): Promise<void> => {
  await confirmPasswordReset(auth, code, newPass);
};

