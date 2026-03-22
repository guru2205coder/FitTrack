/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, addDoc, collection } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { WorkoutPlan, ExerciseLog, SetLog } from '../types';
import { ChevronLeft, ChevronRight, CheckCircle2, Plus, Trash2, PlayCircle } from 'lucide-react';
import { cn } from '../utils';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';

export default function WorkoutTracking() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [logs, setLogs] = useState<ExerciseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchPlan = async () => {
      if (!planId) return;
      try {
        const docRef = doc(db, 'workoutPlans', planId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const planData = { id: docSnap.id, ...docSnap.data() } as WorkoutPlan;
          setPlan(planData);
          // Initialize logs
          setLogs(planData.exercises.map(ex => ({
            name: ex.name,
            sets: Array(ex.sets).fill({ reps: 0, weight: 0 })
          })));
        }
      } catch (error) {
        console.error('Error fetching plan:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPlan();
  }, [planId]);

  const handleSetChange = (exerciseIndex: number, setIndex: number, field: keyof SetLog, value: string) => {
    const newLogs = [...logs];
    const numValue = parseInt(value) || 0;
    newLogs[exerciseIndex].sets[setIndex] = {
      ...newLogs[exerciseIndex].sets[setIndex],
      [field]: numValue
    };
    setLogs(newLogs);
  };

  const addSet = (exerciseIndex: number) => {
    const newLogs = [...logs];
    newLogs[exerciseIndex].sets.push({ reps: 0, weight: 0 });
    setLogs(newLogs);
  };

  const removeSet = (exerciseIndex: number, setIndex: number) => {
    const newLogs = [...logs];
    newLogs[exerciseIndex].sets.splice(setIndex, 1);
    setLogs(newLogs);
  };

  const handleFinish = async () => {
    if (!auth.currentUser || !planId) return;
    setSaving(true);
    const path = 'workoutLogs';
    try {
      await addDoc(collection(db, 'workoutLogs'), {
        userId: auth.currentUser.uid,
        planId,
        date: new Date().toISOString(),
        exercises: logs,
        completed: true
      });
      navigate('/progress');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!plan) return <div>Plan not found</div>;

  const currentExercise = plan.exercises[currentExerciseIndex];
  const currentLog = logs[currentExerciseIndex];

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/')} className="p-2 hover:bg-stone-100 rounded-full transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="text-center">
          <h2 className="text-xl font-bold text-stone-900">{plan.day}</h2>
          <p className="text-xs text-stone-500 font-bold uppercase tracking-widest">
            Exercise {currentExerciseIndex + 1} of {plan.exercises.length}
          </p>
        </div>
        <div className="w-10" />
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
        <div 
          className="h-full bg-emerald-600 transition-all duration-500" 
          style={{ width: `${((currentExerciseIndex + 1) / plan.exercises.length) * 100}%` }}
        />
      </div>

      {/* Exercise Info */}
      <div className="bg-white rounded-3xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-2xl font-black text-stone-900 tracking-tight uppercase italic">
              {currentExercise.name}
            </h3>
            {currentExercise.videoUrl && (
              <a 
                href={currentExercise.videoUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full hover:bg-emerald-100 transition-colors"
              >
                <PlayCircle className="w-4 h-4" /> WATCH DEMO
              </a>
            )}
          </div>
          {currentExercise.description && (
            <p className="text-stone-500 text-sm leading-relaxed">{currentExercise.description}</p>
          )}
          <div className="flex gap-4 text-xs font-bold text-stone-400 uppercase tracking-widest">
            <span>Target: {currentExercise.sets} Sets</span>
            <span>Reps: {currentExercise.reps}</span>
          </div>
        </div>

        {/* Sets Input */}
        <div className="border-t border-stone-100 p-6 space-y-4">
          <div className="grid grid-cols-[40px_1fr_1fr_40px] gap-4 px-2 text-[10px] font-bold text-stone-400 uppercase tracking-widest">
            <span>Set</span>
            <span className="text-center">Weight (kg)</span>
            <span className="text-center">Reps</span>
            <span></span>
          </div>
          
          <div className="space-y-3">
            {currentLog.sets.map((set, i) => (
              <div key={i} className="grid grid-cols-[40px_1fr_1fr_40px] gap-4 items-center animate-in slide-in-from-left-2 duration-300">
                <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-xs font-bold text-stone-500">
                  {i + 1}
                </div>
                <input
                  type="number"
                  value={set.weight || ''}
                  onChange={(e) => handleSetChange(currentExerciseIndex, i, 'weight', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-center font-bold focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                  placeholder="0"
                />
                <input
                  type="number"
                  value={set.reps || ''}
                  onChange={(e) => handleSetChange(currentExerciseIndex, i, 'reps', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-center font-bold focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 outline-none transition-all"
                  placeholder="0"
                />
                <button 
                  onClick={() => removeSet(currentExerciseIndex, i)}
                  className="p-2 text-stone-300 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button 
            onClick={() => addSet(currentExerciseIndex)}
            className="w-full py-3 border-2 border-dashed border-stone-200 rounded-xl text-stone-400 hover:text-emerald-600 hover:border-emerald-600/50 hover:bg-emerald-50 transition-all flex items-center justify-center gap-2 font-bold text-sm"
          >
            <Plus className="w-4 h-4" /> ADD EXTRA SET
          </button>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex gap-4">
        {currentExerciseIndex > 0 && (
          <button
            onClick={() => setCurrentExerciseIndex(prev => prev - 1)}
            className="flex-1 bg-white border border-stone-200 text-stone-600 font-bold py-4 px-6 rounded-2xl hover:bg-stone-50 transition-all flex items-center justify-center gap-2"
          >
            <ChevronLeft className="w-5 h-5" /> PREVIOUS
          </button>
        )}
        
        {currentExerciseIndex < plan.exercises.length - 1 ? (
          <button
            onClick={() => setCurrentExerciseIndex(prev => prev + 1)}
            className="flex-1 bg-stone-900 text-white font-bold py-4 px-6 rounded-2xl hover:bg-stone-800 transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            NEXT EXERCISE <ChevronRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={handleFinish}
            disabled={saving}
            className="flex-1 bg-emerald-600 text-white font-bold py-4 px-6 rounded-2xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50"
          >
            {saving ? 'SAVING...' : (
              <>
                FINISH WORKOUT <CheckCircle2 className="w-6 h-6" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
