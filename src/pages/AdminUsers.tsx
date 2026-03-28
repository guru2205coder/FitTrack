/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, updateDoc, query, where, addDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, WorkoutPlan } from '../types';
import { User, Search, Shield, Calendar, Dumbbell, CheckCircle2, XCircle, Clock, ArrowLeft, ChevronRight, Plus, X, Copy, Check, FileText, Mail, Trash2, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';
import firebaseConfig from '../../firebase-applet-config.json';

export default function AdminUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', name: '', role: 'user' });
  const [creating, setCreating] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const usersSnap = await getDocs(collection(db, 'users'));
      const usersData = usersSnap.docs
        .map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile))
        .filter(u => !u.isDeleted);
      setUsers(usersData);

      const plansSnap = await getDocs(collection(db, 'workoutPlans'));
      const plansData = plansSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutPlan));
      setPlans(plansData);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setEmailWarning(null);
    try {
      const response = await fetch('/api/admin/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          adminEmail: auth.currentUser?.email
        })
      });

      const contentType = response.headers.get("content-type");
      let result;
      if (contentType && contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        throw new Error(`Server Error: ${text.substring(0, 150)}...`);
      }

      if (!response.ok || result.success === false) {
        throw new Error(result.error || 'Failed to create user');
      }

      setCreatedPassword(result.password);
      setEmailWarning(result.emailWarning);
      fetchData(); // Refresh user list
    } catch (err: any) {
      console.error('Error creating user:', err);
      let msg: any = err.message;
      if (typeof msg === 'string' && msg.includes('Identity Toolkit API')) {
        msg = (
          <div className="space-y-2">
            <p><strong>Identity Toolkit API is disabled.</strong></p>
            <p>You must enable this API in your Google Cloud Console to create users.</p>
            <a 
              href={`https://console.developers.google.com/apis/api/identitytoolkit.googleapis.com/overview?project=${firebaseConfig.projectId}`} 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-block bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all mt-2"
            >
              Enable API Now
            </a>
          </div>
        );
      }
      setError(msg);
    } finally {
      setCreating(false);
    }
  };

  const copyToClipboard = () => {
    if (createdPassword) {
      navigator.clipboard.writeText(createdPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleUpdateMembership = async (userId: string, status: UserProfile['membershipStatus'], expiry?: string) => {
    const path = `users/${userId}`;
    try {
      const userRef = doc(db, 'users', userId);
      const updates: Partial<UserProfile> = { membershipStatus: status };
      if (expiry) updates.membershipExpiry = expiry;
      
      await updateDoc(userRef, updates);
      setUsers(prev => prev.map(u => u.uid === userId ? { ...u, ...updates } : u));
      if (selectedUser?.uid === userId) {
        setSelectedUser(prev => prev ? { ...prev, ...updates } : null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleUpdateRole = async (userId: string, role: 'user' | 'admin') => {
    const path = `users/${userId}`;
    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, { role });
      setUsers(prev => prev.map(u => u.uid === userId ? { ...u, role } : u));
      if (selectedUser?.uid === userId) {
        setSelectedUser(prev => prev ? { ...prev, role } : null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const togglePlanAssignment = async (userId: string, planId: string) => {
    const path = `users/${userId}`;
    try {
      const user = users.find(u => u.uid === userId);
      if (!user) return;

      const currentPlans = user.assignedPlans || [];
      const newPlans = currentPlans.includes(planId)
        ? currentPlans.filter(id => id !== planId)
        : [...currentPlans, planId];

      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, { assignedPlans: newPlans });
      
      setUsers(prev => prev.map(u => u.uid === userId ? { ...u, assignedPlans: newPlans } : u));
      if (selectedUser?.uid === userId) {
        setSelectedUser(prev => prev ? { ...prev, assignedPlans: newPlans } : null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser || !auth.currentUser) return;
    
    setDeleting(true);
    try {
      const response = await fetch('/api/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: selectedUser.uid,
          adminEmail: auth.currentUser.email
        })
      });

      const contentType = response.headers.get("content-type");
      let result;
      if (contentType && contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        throw new Error(`Server Error: ${text.substring(0, 150)}...`);
      }

      if (!response.ok) {
        throw new Error(result.error || 'Failed to delete user');
      }

      console.log(result.message);
      
      setUsers(prev => prev.filter(u => u.uid !== selectedUser.uid));
      setIsDeleteModalOpen(false);
      setIsModalOpen(false);
      setSelectedUser(null);
    } catch (error: any) {
      console.error('Error deleting user:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="p-2 hover:bg-stone-100 rounded-full transition-colors">
            <ArrowLeft className="w-6 h-6 text-stone-600" />
          </Link>
          <h2 className="text-3xl font-bold text-stone-900 tracking-tight">User Management</h2>
        </div>
        <button 
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
        >
          <Plus className="w-5 h-5" />
          Add User
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
        <input
          type="text"
          placeholder="Search users by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-white border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all shadow-sm"
        />
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200">
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Membership</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Assigned Plans</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredUsers.map((user) => (
                <tr key={user.uid} className="hover:bg-stone-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-stone-100 p-2 rounded-xl">
                        <User className="w-5 h-5 text-stone-600" />
                      </div>
                      <div>
                        <div className="font-bold text-stone-900">{user.name}</div>
                        <div className="text-xs text-stone-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {user.membershipStatus === 'active' ? (
                      <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        Active
                        {user.membershipExpiry && (
                          <span className="text-[10px] text-stone-400 font-normal ml-1">
                            Exp: {format(new Date(user.membershipExpiry), 'MMM d, yy')}
                          </span>
                        )}
                      </div>
                    ) : user.membershipStatus === 'expired' ? (
                      <div className="flex items-center gap-1.5 text-red-600 font-bold text-sm">
                        <Clock className="w-4 h-4" />
                        Expired
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-stone-400 font-bold text-sm">
                        <XCircle className="w-4 h-4" />
                        None
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {(user.assignedPlans || []).length > 0 ? (
                        user.assignedPlans?.map(planId => {
                          const plan = plans.find(p => p.id === planId);
                          return (
                            <span key={planId} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-bold uppercase">
                              {plan?.day || 'Plan'}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-stone-300 text-xs italic">No plans assigned</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {user.role === 'admin' ? (
                      <span className="px-2 py-1 bg-purple-50 text-purple-700 rounded-lg text-[10px] font-black uppercase tracking-widest">
                        Admin
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-stone-100 text-stone-600 rounded-lg text-[10px] font-bold uppercase tracking-widest">
                        User
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => {
                        setSelectedUser(user);
                        setIsModalOpen(true);
                      }}
                      className="p-2 hover:bg-emerald-50 text-stone-400 hover:text-emerald-600 rounded-xl transition-all"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Management Modal */}
      {isModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-200">
            <div className="p-8 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-emerald-600 p-3 rounded-2xl">
                  <User className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-stone-900">{selectedUser.name}</h3>
                  <p className="text-stone-500">{selectedUser.email}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-stone-100 rounded-full transition-colors"
              >
                <XCircle className="w-6 h-6 text-stone-400" />
              </button>
            </div>

            <div className="p-8 space-y-8">
              {/* Membership Section */}
              <section className="space-y-4">
                <h4 className="flex items-center gap-2 font-bold text-stone-900 uppercase text-xs tracking-widest">
                  <Shield className="w-4 h-4 text-emerald-600" /> Membership Status
                </h4>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { status: 'active', label: 'Active', icon: CheckCircle2, color: 'emerald' },
                    { status: 'expired', label: 'Expired', icon: Clock, color: 'red' },
                    { status: 'none', label: 'None', icon: XCircle, color: 'stone' }
                  ].map((m) => (
                    <button
                      key={m.status}
                      onClick={() => {
                        const expiry = m.status === 'active' 
                          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() 
                          : undefined;
                        handleUpdateMembership(selectedUser.uid, m.status as any, expiry);
                      }}
                      className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                        selectedUser.membershipStatus === m.status
                          ? `border-${m.color}-600 bg-${m.color}-50 text-${m.color}-700`
                          : 'border-stone-100 hover:border-stone-200 text-stone-500'
                      }`}
                    >
                      <m.icon className="w-6 h-6" />
                      <span className="font-bold text-sm">{m.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Role Section */}
              <section className="space-y-4">
                <h4 className="flex items-center gap-2 font-bold text-stone-900 uppercase text-xs tracking-widest">
                  <Shield className="w-4 h-4 text-purple-600" /> User Role
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { role: 'user', label: 'Regular User', icon: User, color: 'stone' },
                    { role: 'admin', label: 'Administrator', icon: Shield, color: 'purple' }
                  ].map((r) => (
                    <button
                      key={r.role}
                      onClick={() => handleUpdateRole(selectedUser.uid, r.role as any)}
                      className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                        selectedUser.role === r.role
                          ? `border-${r.color}-600 bg-${r.color}-50 text-${r.color}-700`
                          : 'border-stone-100 hover:border-stone-200 text-stone-500'
                      }`}
                    >
                      <r.icon className={`w-5 h-5 ${selectedUser.role === r.role ? `text-${r.color}-600` : 'text-stone-400'}`} />
                      <span className="font-bold text-sm">{r.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Plans Section */}
              <section className="space-y-4">
                <h4 className="flex items-center gap-2 font-bold text-stone-900 uppercase text-xs tracking-widest">
                  <Dumbbell className="w-4 h-4 text-emerald-600" /> Assign Workout Plans
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto p-1">
                  {plans.map((plan) => {
                    const isAssigned = (selectedUser.assignedPlans || []).includes(plan.id);
                    return (
                      <button
                        key={plan.id}
                        onClick={() => togglePlanAssignment(selectedUser.uid, plan.id)}
                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                          isAssigned
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                            : 'bg-white border-stone-200 text-stone-700 hover:border-emerald-600/50'
                        }`}
                      >
                        <span className="font-bold">{plan.day}</span>
                        {isAssigned ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Plus className="w-5 h-5 text-stone-300" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="p-8 bg-stone-50 border-t border-stone-100 flex gap-4">
              <button 
                onClick={() => setIsDeleteModalOpen(true)}
                className="flex-1 bg-red-50 text-red-600 font-bold py-4 rounded-2xl hover:bg-red-100 transition-all flex items-center justify-center gap-2"
              >
                <Trash2 className="w-5 h-5" />
                Delete User
              </button>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="flex-[2] bg-stone-900 text-white font-bold py-4 rounded-2xl hover:bg-stone-800 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Create User Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-200">
            <div className="p-8 border-b border-stone-100 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-stone-900">Add New User</h3>
              <button 
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setCreatedPassword(null);
                  setNewUser({ email: '', name: '', role: 'user' });
                }}
                className="p-2 hover:bg-stone-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-stone-400" />
              </button>
            </div>

            {createdPassword ? (
              <div className="p-8 space-y-6 animate-in slide-in-from-bottom-4 duration-300">
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h4 className="text-xl font-bold text-stone-900">User Created!</h4>
                  {emailWarning ? (
                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3 text-amber-700 text-sm text-left">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <div>
                        <p className="font-bold mb-1">Email not sent</p>
                        <p>{emailWarning}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-stone-500 text-sm">An email with login credentials has been sent to <strong>{newUser.email}</strong>.</p>
                  )}
                </div>

                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                  <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-widest">Temporary Password</label>
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={createdPassword}
                      className="flex-1 bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-mono text-stone-600 outline-none"
                    />
                    <button
                      onClick={copyToClipboard}
                      className={`p-2 rounded-xl transition-all ${
                        copied ? 'bg-emerald-600 text-white' : 'bg-stone-900 text-white hover:bg-stone-800'
                      }`}
                      title="Copy to clipboard"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setCreatedPassword(null);
                    setNewUser({ email: '', name: '', role: 'user' });
                  }}
                  className="w-full bg-stone-900 text-white font-bold py-4 rounded-2xl hover:bg-stone-800 transition-all"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateUser} className="p-8 space-y-6">
              {error && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-600 text-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <div className="flex-1">{error}</div>
                </div>
              )}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-widest mb-2">Full Name</label>
                  <input
                    type="text"
                    required
                    value={newUser.name}
                    onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-widest mb-2">Email Address</label>
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                    placeholder="john@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-widest mb-2">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser(prev => ({ ...prev, role: e.target.value }))}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 bg-white border border-stone-200 text-stone-700 font-bold py-4 rounded-2xl hover:bg-stone-100 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={creating}
                  className="flex-1 bg-emerald-600 text-white font-bold py-4 rounded-2xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {creating ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Plus className="w-5 h-5" /> Create User
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    )}
    {/* Delete Confirmation Modal */}
    {isDeleteModalOpen && selectedUser && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-8 space-y-6 animate-in zoom-in duration-200">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">Delete User?</h3>
            <p className="text-stone-500 text-sm">
              Are you sure you want to delete <strong>{selectedUser.name}</strong>? This action will permanently remove their account and cannot be undone.
            </p>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => setIsDeleteModalOpen(false)}
              className="flex-1 bg-stone-100 text-stone-600 font-bold py-3 rounded-xl hover:bg-stone-200 transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteUser}
              disabled={deleting}
              className="flex-1 bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 shadow-lg shadow-red-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {deleting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Delete'
              )}
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
);
}
