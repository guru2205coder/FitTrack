/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { collection, getDocs, query, where, limit, orderBy, doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { WorkoutPlan, WorkoutLog, UserProfile, DailyNutrition } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';
import { Play, CheckCircle2, Calendar, Trophy, ArrowRight, Dumbbell, Users, Shield, Utensils, Zap } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'motion/react';

export default function Dashboard() {
  const { profile } = useOutletContext<{ profile: UserProfile | null }>();
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [recentLogs, setRecentLogs] = useState<WorkoutLog[]>([]);
  const [dailyNutrition, setDailyNutrition] = useState<DailyNutrition | null>(null);
  const [loading, setLoading] = useState(true);

  const quotes = [
    "The only bad workout is the one that didn't happen.",
    "Action is the foundational key to all success.",
    "Don't stop when you're tired. Stop when you're done.",
    "Your body can stand almost anything. It’s your mind that you have to convince.",
    "Fitness is not about being better than someone else. It’s about being better than you were yesterday.",
    "Success starts with self-discipline.",
    "Motivation is what gets you started. Habit is what keeps you going.",
    "The hard part isn’t getting your body in shape. It's getting your mind in shape.",
    "A one-hour workout is only 4% of your day. No excuses.",
    "Strength does not come from physical capacity. It comes from an indomitable will."
  ];

  const [quote] = useState(() => quotes[Math.floor(Math.random() * quotes.length)]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const dateStr = format(new Date(), 'yyyy-MM-dd');
    const nutritionId = `${auth.currentUser.uid}_${dateStr}`;
    const nutritionRef = doc(db, 'dailyNutrition', nutritionId);
    
    const unsubscribe = onSnapshot(nutritionRef, (docSnap) => {
      if (docSnap.exists()) {
        setDailyNutrition(docSnap.data() as DailyNutrition);
      } else {
        setDailyNutrition(null);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `dailyNutrition/${nutritionId}`);
    });

    return () => unsubscribe();
  }, [auth.currentUser?.uid]);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      try {
        // Fetch workout plans
        const plansSnap = await getDocs(collection(db, 'workoutPlans'));
        const plansData = plansSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutPlan));
        setPlans(plansData);

        // Fetch recent logs
        const logsQuery = query(
          collection(db, 'workoutLogs'),
          where('userId', '==', auth.currentUser.uid),
          orderBy('date', 'desc'),
          limit(3)
        );
        const logsSnap = await getDocs(logsQuery);
        const logsData = logsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutLog));
        setRecentLogs(logsData);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [auth.currentUser?.uid]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const today = format(new Date(), 'EEEE');
  
  // Filter plans: show if global OR if assigned to the current user
  const visiblePlans = plans.filter(p => 
    p.isGlobal || profile?.assignedPlans?.includes(p.id)
  );
  
  const todayPlan = visiblePlans.find(p => p.day.includes(today) || p.day === today);
  const isAdmin = profile?.role === 'admin';

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Welcome Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">Today's Focus</h2>
          <p className="text-stone-500 mt-1 text-sm sm:text-base">Stay consistent, stay strong.</p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/users"
              className="px-4 py-2 bg-purple-50 text-purple-700 rounded-xl text-sm font-bold hover:bg-purple-100 transition-colors flex items-center gap-2"
            >
              <Users className="w-4 h-4" />
              Manage Users
            </Link>
            <Link
              to="/admin/plans"
              className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-bold hover:bg-emerald-100 transition-colors flex items-center gap-2"
            >
              <Dumbbell className="w-4 h-4" />
              Manage Plans
            </Link>
          </div>
        )}
      </section>

      {/* Motivational Quote */}
      <motion.section 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="bg-emerald-600/5 border border-emerald-600/10 rounded-2xl p-4 flex items-center gap-4"
      >
        <div className="bg-emerald-600 p-2 rounded-lg text-white shadow-lg shadow-emerald-600/20">
          <Zap className="w-4 h-4 fill-current" />
        </div>
        <p className="text-stone-600 italic font-medium text-sm sm:text-base leading-relaxed">
          "{quote}"
        </p>
      </motion.section>

      {/* Today's Workout Card */}
      {todayPlan && (
        <section className="animate-in slide-in-from-bottom-4 duration-700">
          <div className="bg-white rounded-3xl shadow-xl border border-stone-200 overflow-hidden group">
            <div className="p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-widest">
                  <Calendar className="w-3.5 h-3.5" /> {today}
                </div>
                <h3 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tighter uppercase italic">
                  {todayPlan.day}
                </h3>
                <div className="flex flex-wrap gap-4 text-stone-600 font-medium text-sm sm:text-base">
                  <span className="flex items-center gap-1.5">
                    <Dumbbell className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" />
                    {todayPlan.exercises.length} Exercises
                  </span>
                  {!todayPlan.isGlobal && (
                    <span className="flex items-center gap-1.5 text-purple-600">
                      <Shield className="w-4 h-4" />
                      Personalized Plan
                    </span>
                  )}
                </div>
              </div>
              <Link
                to={`/workout/${todayPlan.id}`}
                className="inline-flex items-center justify-center gap-3 bg-stone-900 hover:bg-emerald-600 text-white px-6 sm:px-8 py-4 sm:py-5 rounded-2xl font-bold text-base sm:text-lg transition-all shadow-lg hover:shadow-emerald-600/20 group-hover:scale-[1.02]"
              >
                Start Workout <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
              </Link>
            </div>
            <div className="bg-stone-50 border-t border-stone-100 p-6">
              <div className="flex flex-wrap gap-2">
                {todayPlan.exercises.slice(0, 4).map((ex, i) => (
                  <span key={i} className="px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold text-stone-700">
                    {ex.name}
                  </span>
                ))}
                {todayPlan.exercises.length > 4 && (
                  <span className="px-3 py-1.5 text-xs font-semibold text-stone-400">
                    +{todayPlan.exercises.length - 4} more
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* All Workout Plans */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-stone-900">Workout Plans</h3>
          </div>
          <div className="grid gap-4">
            {visiblePlans.filter(p => p.id !== todayPlan?.id).map((plan) => (
              <Link
                key={plan.id}
                to={`/workout/${plan.id}`}
                className="flex items-center justify-between p-6 bg-white rounded-2xl border border-stone-200 hover:border-emerald-600/50 hover:shadow-lg hover:shadow-emerald-600/5 transition-all group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-stone-900 group-hover:text-emerald-600 transition-colors">{plan.day}</h4>
                    {!plan.isGlobal && (
                      <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[8px] font-black uppercase tracking-widest">Personal</span>
                    )}
                  </div>
                  <p className="text-sm text-stone-500">{plan.exercises.length} Exercises</p>
                </div>
                <ArrowRight className="w-5 h-5 text-stone-300 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-stone-900">Recent Activity</h3>
            <Link to="/progress" className="text-sm font-bold text-emerald-600 hover:underline">View All</Link>
          </div>
          <div className="space-y-4">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div key={log.id} className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-stone-200">
                  <div className="bg-emerald-50 p-3 rounded-xl">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-stone-900">
                      {plans.find(p => p.id === log.planId)?.day || 'Workout'}
                    </h4>
                    <p className="text-xs text-stone-500">{format(new Date(log.date), 'MMM d, yyyy • h:mm a')}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md">
                      Completed
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 bg-stone-50 rounded-2xl border border-dashed border-stone-200 text-center">
                <Trophy className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                <p className="text-sm text-stone-500">No workouts logged yet. Start your first session!</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Nutrition Quick Summary */}
      {!isAdmin && (
        <section className="animate-in slide-in-from-bottom-4 duration-700 delay-150">
          <div className="bg-stone-900 text-white rounded-[2.5rem] p-8 sm:p-10 shadow-2xl flex flex-col md:flex-row gap-8 items-center justify-between">
            <div className="flex-1 w-full">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-emerald-600 text-white rounded-2xl">
                  <Utensils className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-2xl font-black italic uppercase tracking-tight">Daily Nutrition</h3>
                  <p className="text-stone-400 text-sm font-medium">Fueling your performance</p>
                </div>
              </div>

              {profile?.nutritionGoal ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                  <div className="space-y-4">
                    <div className="flex items-end justify-between mb-2">
                      <span className="text-5xl font-black italic">{dailyNutrition?.totals.calories || 0}</span>
                      <span className="text-stone-500 text-lg font-bold mb-1">/ {profile.nutritionGoal.calories} kcal</span>
                    </div>
                    <div className="h-4 bg-white/10 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(((dailyNutrition?.totals.calories || 0) / profile.nutritionGoal.calories) * 100, 100)}%` }}
                        className="h-full bg-emerald-500 transition-all duration-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { label: 'Protein', current: dailyNutrition?.totals.protein || 0, goal: profile.nutritionGoal.protein, color: 'bg-emerald-500', unit: 'g' },
                      { label: 'Carbs', current: dailyNutrition?.totals.carbs || 0, goal: profile.nutritionGoal.carbs, color: 'bg-blue-500', unit: 'g' },
                      { label: 'Fats', current: dailyNutrition?.totals.fats || 0, goal: profile.nutritionGoal.fats, color: 'bg-amber-500', unit: 'g' },
                    ].map((macro) => (
                      <div key={macro.label} className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold text-stone-500 uppercase tracking-widest">
                          <span>{macro.label}</span>
                        </div>
                        <div className="text-lg font-bold">{macro.current}<span className="text-[10px] text-stone-500 ml-0.5">{macro.unit}</span></div>
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((macro.current / macro.goal) * 100, 100)}%` }}
                            className={`h-full ${macro.color} transition-all duration-500`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 space-y-4 bg-white/5 rounded-3xl border border-dashed border-white/10">
                  <Zap className="w-10 h-10 text-emerald-500 animate-pulse" />
                  <p className="text-stone-400 font-medium">Set your nutrition goals to track progress!</p>
                  <Link 
                    to="/nutrition" 
                    className="bg-emerald-600 text-white px-8 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
                  >
                    Set Goals
                  </Link>
                </div>
              )}
            </div>
            
            <Link 
              to="/nutrition" 
              className="w-full md:w-auto bg-white text-stone-900 px-8 py-6 rounded-3xl font-black uppercase italic tracking-tighter text-xl hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center gap-4 group shadow-xl"
            >
              Full Tracker <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
