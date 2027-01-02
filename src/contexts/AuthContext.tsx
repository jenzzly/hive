import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { subscribeToAuthState, getUserProfile } from '../services/authService';
import { auth } from '../services/firebase';
import { updateUserProfile } from '../services/userService';
import type { User } from '../types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  userProfile: User | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  firebaseUser: null,
  userProfile: null,
  loading: true,
  refreshProfile: async () => {},
  updateProfile: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (user: FirebaseUser) => {
    const profile = await getUserProfile(user.uid);
    setUserProfile(profile);
  };

  const refreshProfile = async () => {
    // After loginUser() the state closure may still hold
    // firebaseUser=null; auth.currentUser is already set.
    const user = firebaseUser ?? auth.currentUser;
    if (user) await loadProfile(user);
  };

  useEffect(() => {
    const unsub = subscribeToAuthState(async (user) => {
      setFirebaseUser(user);
      try {
        if (user) {
          await loadProfile(user);
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        // A profile-read failure must not hang the app on a spinner.
        console.error('Profile load failed', err);
        setUserProfile(null);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  const updateProfile = async (data: Partial<User>) => {
    if (!userProfile) return;
    await updateUserProfile(userProfile.id, data);
    await refreshProfile();
  };

  return (
    <AuthContext.Provider value={{ firebaseUser, userProfile, loading, refreshProfile, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
