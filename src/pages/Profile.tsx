/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import { signOut, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { UserProfile } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';
import { 
  User, 
  Mail, 
  Calendar, 
  Shield, 
  LogOut, 
  Lock, 
  CreditCard, 
  CheckCircle2, 
  AlertCircle,
  Save,
  Loader2,
  ChevronRight,
  UserCircle,
  Phone
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function Profile() {
  const { profile: initialProfile } = useOutletContext<{ profile: UserProfile | null }>();
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [editName, setEditName] = useState(profile?.name || '');
  const [editPhone, setEditPhone] = useState(profile?.phone || '');
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.currentUser) return;
    const unsubscribe = onSnapshot(doc(db, 'users', auth.currentUser.uid), (doc) => {
      if (doc.exists()) {
        const data = doc.data() as UserProfile;
        setProfile(data);
        setEditName(data.name);
        setEditPhone(data.phone || '');
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !editName.trim()) return;

    setIsSaving(true);
    try {
      // Update Firebase Auth Profile
      await updateProfile(auth.currentUser, { displayName: editName });
      
      // Update Firestore Profile
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        name: editName,
        phone: editPhone
      });
      
      setIsEditing(false);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, 'users');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!auth.currentUser?.email) return;
    setIsResettingPassword(true);
    try {
      await sendPasswordResetEmail(auth, auth.currentUser.email);
      alert('Password reset email sent! Please check your inbox.');
    } catch (error: any) {
      alert('Error sending password reset email: ' + error.message);
    } finally {
      setIsResettingPassword(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
      {/* Header Section */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-stone-200 flex flex-col items-center text-center space-y-4">
        <div className="relative">
          <div className="w-24 h-24 rounded-full bg-emerald-50 flex items-center justify-center border-2 border-emerald-100 shadow-inner">
            <UserCircle className="w-16 h-16 text-emerald-600" />
          </div>
          {profile.role === 'admin' && (
            <div className="absolute -bottom-1 -right-1 bg-emerald-600 text-white p-1.5 rounded-lg shadow-md">
              <Shield className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
        
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
            {profile.name}
          </h1>
          <div className="flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Mail className="w-3.5 h-3.5" /> {profile.email}
          </div>
          {profile.phone && (
            <div className="flex items-center justify-center gap-2 text-stone-500 text-sm">
              <Phone className="w-3.5 h-3.5" /> {profile.phone}
            </div>
          )}
          <div className="flex items-center justify-center gap-2 text-stone-400 text-xs font-medium uppercase tracking-wider mt-1">
            <Calendar className="w-3.5 h-3.5" /> Joined {format(new Date(profile.createdAt), 'MMM yyyy')}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="px-5 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-bold hover:bg-stone-800 transition-all shadow-sm"
          >
            {isEditing ? 'Cancel' : 'Edit Profile'}
          </button>
          <button
            onClick={handleLogout}
            className="px-5 py-2.5 bg-red-50 text-red-600 rounded-xl text-sm font-bold hover:bg-red-100 transition-all flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Personal Information */}
        <section className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-stone-200 space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <User className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-stone-900">Personal Info</h2>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest ml-1">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={!isEditing}
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none disabled:opacity-60 transition-all font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest ml-1">Email</label>
              <input
                type="email"
                value={profile.email}
                disabled
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm opacity-50 cursor-not-allowed font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest ml-1">Mobile Number</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                disabled={!isEditing}
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none disabled:opacity-60 transition-all font-medium"
                placeholder="+1 (555) 000-0000"
              />
            </div>
            
            <AnimatePresence>
              {isEditing && (
                <motion.button
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  type="submit"
                  disabled={isSaving}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-600/10"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Changes
                </motion.button>
              )}
            </AnimatePresence>
          </form>
        </section>

        {/* Membership Status */}
        <section className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-stone-200 space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <CreditCard className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-stone-900">Gym Membership</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Status</span>
              <div className={`flex items-center gap-1.5 text-sm font-bold ${
                profile.membershipStatus === 'active' 
                  ? 'text-emerald-600' 
                  : 'text-red-600'
              }`}>
                {profile.membershipStatus === 'active' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {profile.membershipStatus === 'active' ? 'Active Member' : 'Inactive'}
              </div>
            </div>
            
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Plan</span>
              <div className="text-sm font-bold text-stone-900">Premium All-Access</div>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1 sm:col-span-2">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Valid Until</span>
              <div className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-stone-400" />
                {profile.membershipExpiry 
                  ? format(new Date(profile.membershipExpiry), 'MMMM d, yyyy') 
                  : 'N/A'}
              </div>
            </div>
          </div>

          <button className="w-full py-3 bg-stone-50 border border-stone-200 text-stone-600 rounded-xl text-sm font-bold hover:bg-stone-100 transition-all flex items-center justify-center gap-2">
            Manage Subscription <ChevronRight className="w-4 h-4" />
          </button>
        </section>

        {/* Security Section */}
        <section className="bg-stone-900 text-white p-6 sm:p-8 rounded-3xl shadow-lg space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 text-white rounded-xl">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold">Security</h2>
          </div>

          <div className="space-y-4">
            <div className="p-5 bg-white/5 rounded-2xl border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h3 className="font-bold text-sm">Password Management</h3>
                <p className="text-stone-400 text-xs">Update your password via email.</p>
              </div>
              <button
                onClick={handlePasswordReset}
                disabled={isResettingPassword}
                className="w-full sm:w-auto px-5 py-2.5 bg-white text-stone-900 rounded-xl text-xs font-bold hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center gap-2"
              >
                {isResettingPassword ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                Reset Password
              </button>
            </div>

            <div className="p-5 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h3 className="font-bold text-sm">Two-Factor Auth</h3>
                <p className="text-stone-400 text-xs">Extra security layer.</p>
              </div>
              <span className="px-3 py-1 bg-white/10 text-stone-500 rounded-lg text-[10px] font-bold uppercase tracking-widest">
                Coming Soon
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
