/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { WorkoutLog, WorkoutPlan } from '../types';
import { format } from 'date-fns';
import { Trophy, Calendar, Dumbbell, ChevronRight, Activity } from 'lucide-react';

export default function Progress() {
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!auth.currentUser) return;

        const logsQuery = query(
          collection(db, 'workoutLogs'),
          where('userId', '==', auth.currentUser.uid),
          orderBy('date', 'desc')
        );
        const logsSnap = await getDocs(logsQuery);
        setLogs(logsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutLog)));

        const plansSnap = await getDocs(collection(db, 'workoutPlans'));
        setPlans(plansSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutPlan)));
      } catch (error) {
        console.error('Error fetching progress data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const totalWorkouts = logs.length;
  const streak = 0; // Simplified for MVP

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <section>
        <h2 className="text-3xl font-bold text-stone-900 tracking-tight">Your Progress</h2>
        <p className="text-stone-500 mt-1">Consistency is the key to results.</p>
      </section>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="bg-emerald-50 p-4 rounded-2xl">
            <Trophy className="w-8 h-8 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">Completed</p>
            <p className="text-3xl font-black text-stone-900">{totalWorkouts}</p>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="bg-orange-50 p-4 rounded-2xl">
            <Activity className="w-8 h-8 text-orange-600" />
          </div>
          <div>
            <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">Streak</p>
            <p className="text-3xl font-black text-stone-900">{streak} Days</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm flex items-center gap-4 sm:col-span-2 lg:col-span-1">
          <div className="bg-blue-50 p-4 rounded-2xl">
            <Calendar className="w-8 h-8 text-blue-600" />
          </div>
          <div>
            <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">Last Session</p>
            <p className="text-xl font-bold text-stone-900">
              {logs.length > 0 ? format(new Date(logs[0].date), 'MMM d, yyyy') : 'No data'}
            </p>
          </div>
        </div>
      </div>

      {/* History List */}
      <section className="space-y-4">
        <h3 className="text-xl font-bold text-stone-900">Workout History</h3>
        <div className="space-y-4">
          {logs.length > 0 ? (
            logs.map((log) => {
              const plan = plans.find(p => p.id === log.planId);
              return (
                <div key={log.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
                  <div className="p-6 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="bg-stone-100 p-3 rounded-xl">
                        <Dumbbell className="w-6 h-6 text-stone-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-stone-900">{plan?.day || 'Custom Workout'}</h4>
                        <p className="text-xs text-stone-500">{format(new Date(log.date), 'EEEE, MMM d, yyyy • h:mm a')}</p>
                      </div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <p className="text-sm font-bold text-stone-900">{log.exercises.length} Exercises</p>
                      <p className="text-xs text-stone-500">
                        {log.exercises.reduce((acc, ex) => acc + ex.sets.length, 0)} Total Sets
                      </p>
                    </div>
                  </div>
                  
                  {/* Exercise Summary */}
                  <div className="bg-stone-50 px-6 py-4 border-t border-stone-100">
                    <div className="flex flex-wrap gap-2">
                      {log.exercises.map((ex, i) => (
                        <div key={i} className="px-3 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold text-stone-600 uppercase">
                          {ex.name} • {ex.sets.length}S
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-12 bg-stone-50 rounded-3xl border-2 border-dashed border-stone-200 text-center">
              <p className="text-stone-500 font-medium">Your workout history will appear here.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
