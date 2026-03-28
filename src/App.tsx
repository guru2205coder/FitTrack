/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import WorkoutTracking from './pages/WorkoutTracking';
import Progress from './pages/Progress';
import Nutrition from './pages/Nutrition';
import AdminPlans from './pages/AdminPlans';
import AdminUsers from './pages/AdminUsers';
import ChangePassword from './pages/ChangePassword';
import Profile from './pages/Profile';
import Register from './pages/Register';
import Layout from './components/Layout';
import { UserProfile } from './types';
import { seedWorkoutPlans } from './seed';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Trigger seeding if needed
        seedWorkoutPlans();
        
        const docRef = doc(db, 'users', firebaseUser.uid);
        let docSnap = await getDoc(docRef);
        
        // Auto-promote admin email ONLY if role is missing (bootstrapping)
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          
          // Check if user is soft-deleted
          if (data.isDeleted) {
            await auth.signOut();
            setUser(null);
            setProfile(null);
            setLoading(false);
            return;
          }

          if ((firebaseUser.email === 'gururajkaki378@gmail.com' || firebaseUser.email === 'gururajkaki2@gmail.com') && !data.role) {
            await updateDoc(docRef, { role: 'admin' });
            docSnap = await getDoc(docRef); // Refresh
          }
          setProfile(docSnap.data() as UserProfile);
        } else if (firebaseUser.email === 'gururajkaki378@gmail.com' || firebaseUser.email === 'gururajkaki2@gmail.com') {
          // Create profile if it doesn't exist for admin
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
        <Route path="/register" element={!user ? <Register /> : <Navigate to="/" />} />
        
        <Route element={user ? <Layout profile={profile} /> : <Navigate to="/login" />}>
          {profile?.needsPasswordChange ? (
            <>
              <Route path="/change-password" element={<ChangePassword />} />
              <Route path="*" element={<Navigate to="/change-password" />} />
            </>
          ) : (
            <>
              <Route path="/" element={<Dashboard />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/workout/:planId" element={<WorkoutTracking />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/nutrition" element={<Nutrition />} />
              <Route path="/change-password" element={<ChangePassword />} />
              {profile?.role === 'admin' && (
                <>
                  <Route path="/admin/plans" element={<AdminPlans />} />
                  <Route path="/admin/users" element={<AdminUsers />} />
                </>
              )}
            </>
          )}
        </Route>

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}
