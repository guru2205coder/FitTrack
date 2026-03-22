/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { WorkoutPlan, Exercise } from '../types';
import { Dumbbell, Plus, Edit2, Trash2, ArrowLeft, Save, X, Globe, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';

export default function AdminPlans() {
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPlan, setEditingPlan] = useState<Partial<WorkoutPlan> | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    const path = 'workoutPlans';
    try {
      const plansSnap = await getDocs(collection(db, 'workoutPlans'));
      const plansData = plansSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutPlan));
      setPlans(plansData);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan?.day || !editingPlan?.exercises?.length) return;

    const path = editingPlan.id ? `workoutPlans/${editingPlan.id}` : 'workoutPlans';
    try {
      if (editingPlan.id) {
        const planRef = doc(db, 'workoutPlans', editingPlan.id);
        await updateDoc(planRef, editingPlan);
      } else {
        await addDoc(collection(db, 'workoutPlans'), {
          ...editingPlan,
          isGlobal: editingPlan.isGlobal ?? true
        });
      }
      setIsModalOpen(false);
      setEditingPlan(null);
      fetchPlans();
    } catch (error) {
      handleFirestoreError(error, editingPlan.id ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeletePlan = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this plan?')) return;
    const path = `workoutPlans/${id}`;
    try {
      await deleteDoc(doc(db, 'workoutPlans', id));
      fetchPlans();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const addExercise = () => {
    const newEx: Exercise = { id: crypto.randomUUID(), name: '', sets: 3, reps: '10-12' };
    setEditingPlan(prev => ({
      ...prev,
      exercises: [...(prev?.exercises || []), newEx]
    }));
  };

  const updateExercise = (index: number, updates: Partial<Exercise>) => {
    setEditingPlan(prev => {
      if (!prev?.exercises) return prev;
      const newExs = [...prev.exercises];
      newExs[index] = { ...newExs[index], ...updates };
      return { ...prev, exercises: newExs };
    });
  };

  const removeExercise = (index: number) => {
    setEditingPlan(prev => {
      if (!prev?.exercises) return prev;
      return { ...prev, exercises: prev.exercises.filter((_, i) => i !== index) };
    });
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
          <h2 className="text-3xl font-bold text-stone-900 tracking-tight">Manage Workout Plans</h2>
        </div>
        <button 
          onClick={() => {
            setEditingPlan({ day: '', exercises: [], isGlobal: true });
            setIsModalOpen(true);
          }}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
        >
          <Plus className="w-5 h-5" />
          New Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div key={plan.id} className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden group">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-stone-900">{plan.day}</h3>
                  <div className="flex items-center gap-1 mt-1">
                    {plan.isGlobal ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 uppercase tracking-widest">
                        <Globe className="w-3 h-3" /> Global
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                        <Lock className="w-3 h-3" /> Assigned Only
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      setEditingPlan(plan);
                      setIsModalOpen(true);
                    }}
                    className="p-2 text-stone-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDeletePlan(plan.id)}
                    className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {plan.exercises.map((ex) => (
                  <div key={ex.id} className="flex items-center gap-2 text-sm text-stone-600">
                    <Dumbbell className="w-4 h-4 text-emerald-600" />
                    <span>{ex.name}</span>
                    <span className="text-stone-400 ml-auto">{ex.sets}x{ex.reps}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-stone-50 p-4 border-t border-stone-100">
              <p className="text-xs text-stone-400 font-medium uppercase tracking-wider">
                {plan.exercises.length} Exercises Total
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Edit/Create Modal */}
      {isModalOpen && editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in duration-200">
            <div className="p-8 border-b border-stone-100 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-stone-900">
                {editingPlan.id ? 'Edit Plan' : 'Create New Plan'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-stone-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-stone-400" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="flex-1 overflow-y-auto p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-widest mb-2">Plan Name / Day</label>
                  <input
                    type="text"
                    required
                    value={editingPlan.day || ''}
                    onChange={(e) => setEditingPlan(prev => ({ ...prev, day: e.target.value }))}
                    placeholder="e.g., Monday or Chest & Back"
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase tracking-widest mb-2">Visibility</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPlan(prev => ({ ...prev, isGlobal: true }))}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all ${
                        editingPlan.isGlobal 
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700' 
                          : 'border-stone-100 text-stone-500'
                      }`}
                    >
                      <Globe className="w-4 h-4" /> Global
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlan(prev => ({ ...prev, isGlobal: false }))}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all ${
                        !editingPlan.isGlobal 
                          ? 'border-stone-900 bg-stone-900 text-white' 
                          : 'border-stone-100 text-stone-500'
                      }`}
                    >
                      <Lock className="w-4 h-4" /> Assigned
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-stone-500 uppercase tracking-widest">Exercises</h4>
                  <button
                    type="button"
                    onClick={addExercise}
                    className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Exercise
                  </button>
                </div>

                <div className="space-y-3">
                  {editingPlan.exercises?.map((ex, i) => (
                    <div key={ex.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          required
                          value={ex.name}
                          onChange={(e) => updateExercise(i, { name: e.target.value })}
                          placeholder="Exercise Name"
                          className="flex-1 bg-white border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-600"
                        />
                        <button
                          type="button"
                          onClick={() => removeExercise(i)}
                          className="p-2 text-stone-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-stone-500">Sets</span>
                          <input
                            type="number"
                            required
                            value={ex.sets || ''}
                            onChange={(e) => updateExercise(i, { sets: parseInt(e.target.value) || 0 })}
                            className="w-full bg-white border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-600"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-stone-500">Reps</span>
                          <input
                            type="text"
                            required
                            value={ex.reps}
                            onChange={(e) => updateExercise(i, { reps: e.target.value })}
                            placeholder="e.g. 10-12"
                            className="w-full bg-white border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </form>

            <div className="p-8 bg-stone-50 border-t border-stone-100 flex gap-4">
              <button 
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 bg-white border border-stone-200 text-stone-700 font-bold py-4 rounded-2xl hover:bg-stone-100 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleSavePlan}
                className="flex-1 bg-emerald-600 text-white font-bold py-4 rounded-2xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
              >
                <Save className="w-5 h-5" /> Save Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

