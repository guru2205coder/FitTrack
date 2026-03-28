import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, getDocFromServer } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';
import { seedWorkoutPlans } from '../seed';

interface FirebaseContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAuthReady: boolean;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. The client is offline.");
        }
      }
    }
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setIsAuthReady(true);
      
      if (firebaseUser) {
        seedWorkoutPlans();
        
        const docRef = doc(db, 'users', firebaseUser.uid);
        let docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          
          if (data.isDeleted) {
            await auth.signOut();
            setUser(null);
            setProfile(null);
            setLoading(false);
            return;
          }

          if ((firebaseUser.email === 'gururajkaki378@gmail.com' || firebaseUser.email === 'gururajkaki2@gmail.com') && !data.role) {
            await updateDoc(docRef, { role: 'admin' });
            docSnap = await getDoc(docRef);
          }
          setProfile(docSnap.data() as UserProfile);
        } else if (firebaseUser.email === 'gururajkaki378@gmail.com' || firebaseUser.email === 'gururajkaki2@gmail.com') {
          const adminProfile = {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || 'Admin',
            email: firebaseUser.email,
            createdAt: new Date().toISOString(),
            role: 'admin',
            membershipStatus: 'active',
            membershipExpiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          };
          await setDoc(docRef, adminProfile);
          setProfile(adminProfile as UserProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <FirebaseContext.Provider value={{ user, profile, loading, isAuthReady }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
}
