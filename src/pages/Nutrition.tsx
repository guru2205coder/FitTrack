import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { UserProfile, NutritionGoal, PhysicalMetrics, DailyNutrition, FoodEntry, FoodCategory } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';
import { 
  Utensils, 
  Plus, 
  Trash2, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Activity, 
  Scale, 
  Ruler, 
  User as UserIcon,
  Save,
  PieChart as PieChartIcon,
  Search,
  Loader2,
  Coffee,
  Sun,
  Moon,
  Cookie
} from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Sedentary', multiplier: 1.2, desc: 'Little to no exercise' },
  { id: 'lightly_active', label: 'Lightly Active', multiplier: 1.375, desc: 'Light exercise 1-3 days/week' },
  { id: 'moderately_active', label: 'Moderately Active', multiplier: 1.55, desc: 'Moderate exercise 3-5 days/week' },
  { id: 'very_active', label: 'Very Active', multiplier: 1.725, desc: 'Hard exercise 6-7 days/week' },
  { id: 'extra_active', label: 'Extra Active', multiplier: 1.9, desc: 'Very hard exercise & physical job' },
];

const CATEGORIES: { id: FoodCategory; label: string; icon: any }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: Coffee },
  { id: 'lunch', label: 'Lunch', icon: Sun },
  { id: 'dinner', label: 'Dinner', icon: Moon },
  { id: 'snack', label: 'Snack', icon: Cookie },
];

export default function Nutrition() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [dailyData, setDailyData] = useState<DailyNutrition | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddFoodOpen, setIsAddFoodOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // Form states
  const [metrics, setMetrics] = useState<PhysicalMetrics>({
    weight: 70,
    height: 170,
    age: 25,
    gender: 'male',
    activityLevel: 'moderately_active'
  });
  const [goals, setGoals] = useState<NutritionGoal>({
    calories: 2000,
    protein: 150,
    carbs: 200,
    fats: 65
  });
  const [newFood, setNewFood] = useState({
    name: '',
    calories: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    category: 'breakfast' as FoodCategory
  });

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    if (!auth.currentUser) return;

    const userRef = doc(db, 'users', auth.currentUser.uid);
    const unsubscribeProfile = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        setProfile(data);
        if (data.physicalMetrics) setMetrics(data.physicalMetrics);
        if (data.nutritionGoal) setGoals(data.nutritionGoal);
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, `users/${auth.currentUser?.uid}`));

    const nutritionId = `${auth.currentUser.uid}_${dateStr}`;
    const nutritionRef = doc(db, 'dailyNutrition', nutritionId);
    const unsubscribeNutrition = onSnapshot(nutritionRef, (docSnap) => {
      if (docSnap.exists()) {
        setDailyData(docSnap.data() as DailyNutrition);
      } else {
        setDailyData(null);
      }
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.GET, `dailyNutrition/${nutritionId}`));

    return () => {
      unsubscribeProfile();
      unsubscribeNutrition();
    };
  }, [dateStr, auth.currentUser?.uid]);

  const calculateTDEE = () => {
    const { weight, height, age, gender, activityLevel } = metrics;
    let bmr = 0;
    if (gender === 'male') {
      bmr = 10 * weight + 6.25 * height - 5 * age + 5;
    } else {
      bmr = 10 * weight + 6.25 * height - 5 * age - 161;
    }
    const multiplier = ACTIVITY_LEVELS.find(l => l.id === activityLevel)?.multiplier || 1.2;
    return Math.round(bmr * multiplier);
  };

  const handleSaveSettings = async () => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        physicalMetrics: metrics,
        nutritionGoal: goals
      });
      setIsSettingsOpen(false);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, 'users');
    }
  };

  const handleSearchFood = async (foodName?: string) => {
    const nameToSearch = foodName || newFood.name;
    if (!nameToSearch.trim()) return;
    setIsSearching(true);
    setSuggestions([]); // Clear suggestions when searching
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Provide nutritional information for "${nameToSearch}" per 100g or a standard serving.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              calories: { type: Type.NUMBER },
              protein: { type: Type.NUMBER },
              carbs: { type: Type.NUMBER },
              fats: { type: Type.NUMBER },
              servingDescription: { type: Type.STRING }
            },
            required: ["calories", "protein", "carbs", "fats"]
          }
        }
      });

      const data = JSON.parse(response.text);
      setNewFood(prev => ({
        ...prev,
        name: nameToSearch,
        calories: Math.round(data.calories),
        protein: Math.round(data.protein),
        carbs: Math.round(data.carbs),
        fats: Math.round(data.fats)
      }));
    } catch (error: any) {
      console.error("Error searching food:", error);
      if (error.message?.includes('429') || error.message?.toLowerCase().includes('rate')) {
        alert("AI search rate limit reached. Please wait a moment or enter data manually.");
      } else {
        alert("Could not find nutrition data for this food. Please enter manually.");
      }
    } finally {
      setIsSearching(false);
    }
  };

  const fetchSuggestions = async (input: string) => {
    if (input.length < 2 || isSuggesting) {
      return;
    }

    setIsSuggesting(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Provide a list of 5 common food names that start with or are related to "${input}". Return only a JSON array of strings.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        }
      });

      const data = JSON.parse(response.text);
      if (Array.isArray(data)) {
        setSuggestions(data);
      }
    } catch (error: any) {
      console.error("Error fetching suggestions:", error);
      // Don't alert for suggestions as it's a background task
    } finally {
      setIsSuggesting(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (newFood.name && !isSearching) {
        fetchSuggestions(newFood.name);
      } else {
        setSuggestions([]);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [newFood.name, isSearching]);

  const handleAddFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    const nutritionId = `${auth.currentUser.uid}_${dateStr}`;
    const nutritionRef = doc(db, 'dailyNutrition', nutritionId);

    const entry: FoodEntry = {
      id: Math.random().toString(36).slice(2, 9),
      ...newFood,
      timestamp: new Date().toISOString()
    };

    const currentEntries = dailyData?.entries || [];
    const updatedEntries = [...currentEntries, entry];
    
    const totals = updatedEntries.reduce((acc, curr) => ({
      calories: acc.calories + curr.calories,
      protein: acc.protein + curr.protein,
      carbs: acc.carbs + curr.carbs,
      fats: acc.fats + curr.fats
    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

    try {
      await setDoc(nutritionRef, {
        userId: auth.currentUser.uid,
        date: dateStr,
        entries: updatedEntries,
        totals
      });
      setNewFood({ name: '', calories: 0, protein: 0, carbs: 0, fats: 0, category: 'breakfast' });
      setIsAddFoodOpen(false);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, nutritionRef.path);
    }
  };

  const handleDeleteFood = async (entryId: string) => {
    if (!auth.currentUser || !dailyData) return;

    const nutritionId = `${auth.currentUser.uid}_${dateStr}`;
    const nutritionRef = doc(db, 'dailyNutrition', nutritionId);

    const updatedEntries = dailyData.entries.filter(e => e.id !== entryId);
    const totals = updatedEntries.reduce((acc, curr) => ({
      calories: acc.calories + curr.calories,
      protein: acc.protein + curr.protein,
      carbs: acc.carbs + curr.carbs,
      fats: acc.fats + curr.fats
    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

    try {
      await setDoc(nutritionRef, {
        ...dailyData,
        entries: updatedEntries,
        totals
      });
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, nutritionRef.path);
    }
  };

  const chartData = [
    { name: 'Protein', value: dailyData?.totals.protein || 0, color: '#10b981' },
    { name: 'Carbs', value: dailyData?.totals.carbs || 0, color: '#3b82f6' },
    { name: 'Fats', value: dailyData?.totals.fats || 0, color: '#f59e0b' },
  ];

  if (profile?.role === 'admin') {
    return (
      <div className="p-8 text-center">
        <h2 className="text-2xl font-bold text-stone-900">Nutrition tracking is for members only.</h2>
        <p className="text-stone-500 mt-2">As an admin, you can manage users and plans from the admin panel.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight italic uppercase">Nutrition Tracker</h1>
          <p className="text-stone-500 font-medium text-sm sm:text-base">Fuel your performance, track your progress.</p>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 bg-white/80 backdrop-blur-sm p-1.5 sm:p-2 rounded-2xl shadow-sm border border-stone-200/50 w-fit">
          <button 
            onClick={() => setSelectedDate(subDays(selectedDate, 1))}
            className="p-2 hover:bg-stone-100 rounded-xl transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="font-bold text-stone-900 px-2 sm:px-4 min-w-[120px] sm:min-w-[140px] text-center text-sm sm:text-base">
            {format(selectedDate, 'MMM dd, yyyy')}
          </span>
          <button 
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="p-2 hover:bg-stone-100 rounded-xl transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Stats & Charts */}
        <div className="lg:col-span-2 space-y-8">
          {/* Calorie Progress */}
          <div className="bg-stone-900 text-white p-6 sm:p-8 rounded-[2rem] shadow-2xl relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6 sm:mb-8">
                <div>
                  <p className="text-stone-400 text-[10px] sm:text-sm font-bold uppercase tracking-widest">Daily Calories</p>
                  <h2 className="text-4xl sm:text-5xl font-black mt-1">
                    {dailyData?.totals.calories || 0} <span className="text-xl sm:text-2xl text-stone-500">/ {goals.calories}</span>
                  </h2>
                </div>
                <button 
                  onClick={() => setIsSettingsOpen(true)}
                  className="p-2.5 sm:p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
                >
                  <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              <div className="w-full bg-white/10 h-4 rounded-full overflow-hidden mb-8">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(((dailyData?.totals.calories || 0) / goals.calories) * 100, 100)}%` }}
                  className="h-full bg-emerald-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Protein', current: dailyData?.totals.protein || 0, goal: goals.protein, color: 'bg-emerald-500' },
                  { label: 'Carbs', current: dailyData?.totals.carbs || 0, goal: goals.carbs, color: 'bg-blue-500' },
                  { label: 'Fats', current: dailyData?.totals.fats || 0, goal: goals.fats, color: 'bg-amber-500' },
                ].map((macro) => (
                  <div key={macro.label} className="space-y-2">
                    <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">{macro.label}</p>
                    <p className="font-bold">{macro.current}g <span className="text-stone-500 font-normal">/ {macro.goal}g</span></p>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((macro.current / macro.goal) * 100, 100)}%` }}
                        className={`h-full ${macro.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Food Entries */}
          <div className="bg-white rounded-[2rem] shadow-xl border border-stone-200 overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-stone-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="p-2 sm:p-3 bg-emerald-100 text-emerald-600 rounded-2xl">
                  <Utensils className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-stone-900">Food Log</h3>
              </div>
              <button 
                onClick={() => setIsAddFoodOpen(true)}
                className="flex items-center gap-2 bg-stone-900 text-white px-4 py-2 sm:px-6 sm:py-3 rounded-2xl font-bold hover:bg-stone-800 transition-all text-sm sm:text-base"
              >
                <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> Add Food
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {!dailyData || dailyData.entries.length === 0 ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-20 h-20 bg-stone-50 rounded-full flex items-center justify-center mx-auto">
                    <Utensils className="w-10 h-10 text-stone-300" />
                  </div>
                  <p className="text-stone-500 font-medium">No food entries for this day yet.</p>
                </div>
              ) : (
                <div className="space-y-8">
                  {CATEGORIES.map((category) => {
                    const categoryEntries = dailyData.entries.filter(e => e.category === category.id);
                    if (categoryEntries.length === 0) return null;

                    const categoryTotals = categoryEntries.reduce((acc, curr) => ({
                      calories: acc.calories + curr.calories,
                      protein: acc.protein + curr.protein,
                      carbs: acc.carbs + curr.carbs,
                      fats: acc.fats + curr.fats
                    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });

                    return (
                      <div key={category.id} className="space-y-4">
                        <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                          <div className="flex items-center gap-2">
                            <category.icon className="w-5 h-5 text-emerald-600" />
                            <h4 className="text-lg font-bold text-stone-900">{category.label}</h4>
                          </div>
                          <span className="text-sm font-bold text-stone-500">{categoryTotals.calories} kcal</span>
                        </div>
                        <div className="space-y-3">
                          {categoryEntries.map((entry) => (
                            <div key={entry.id} className="group flex items-center justify-between p-4 bg-stone-50 hover:bg-stone-100 rounded-2xl border border-stone-200 transition-all">
                              <div className="flex-1">
                                <h4 className="font-bold text-stone-900">{entry.name}</h4>
                                <div className="flex items-center gap-4 mt-1 text-sm text-stone-500">
                                  <span>{entry.calories} kcal</span>
                                  <span className="w-1 h-1 bg-stone-300 rounded-full" />
                                  <span>P: {entry.protein}g</span>
                                  <span>C: {entry.carbs}g</span>
                                  <span>F: {entry.fats}g</span>
                                </div>
                              </div>
                              <button 
                                onClick={() => handleDeleteFood(entry.id)}
                                className="p-2 text-stone-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Macro Split & Quick Info */}
        <div className="space-y-8">
          {/* Macro Split Chart */}
          <div className="bg-white p-8 rounded-[2rem] shadow-xl border border-stone-200">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl">
                <PieChartIcon className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-stone-900">Macro Split</h3>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Physical Metrics Summary */}
          <div className="bg-emerald-50 p-8 rounded-[2rem] border border-emerald-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-emerald-600 text-white rounded-2xl">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-stone-900">Your Metrics</h3>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-stone-500 font-medium">Weight</span>
                <span className="font-bold text-stone-900">{metrics.weight} kg</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500 font-medium">Height</span>
                <span className="font-bold text-stone-900">{metrics.height} cm</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500 font-medium">Age</span>
                <span className="font-bold text-stone-900">{metrics.age} yrs</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500 font-medium">Activity</span>
                <span className="font-bold text-stone-900 capitalize">{metrics.activityLevel.replace('_', ' ')}</span>
              </div>
              <div className="pt-4 border-t border-emerald-200">
                <div className="flex justify-between items-center">
                  <span className="text-emerald-700 font-bold">Est. TDEE</span>
                  <span className="text-xl font-black text-emerald-600">{calculateTDEE()} kcal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 sm:p-8 border-b border-stone-100 flex items-center justify-between bg-stone-50 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 sm:p-3 bg-stone-900 text-white rounded-2xl">
                    <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-stone-900">Nutrition Settings</h3>
                </div>
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="p-2 hover:bg-stone-200 rounded-full transition-colors"
                >
                  <Plus className="w-6 h-6 text-stone-400 rotate-45" />
                </button>
              </div>

              <div className="p-6 sm:p-8 overflow-y-auto space-y-8 flex-1">
                {/* Physical Metrics */}
                <section className="space-y-6">
                  <h4 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                    <UserIcon className="w-5 h-5 text-emerald-600" /> Physical Metrics
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Weight (kg)</label>
                      <div className="relative">
                        <Scale className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                        <input 
                          type="number" 
                          value={metrics.weight}
                          onChange={(e) => setMetrics(prev => ({ ...prev, weight: Number(e.target.value) }))}
                          className="w-full pl-12 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Height (cm)</label>
                      <div className="relative">
                        <Ruler className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                        <input 
                          type="number" 
                          value={metrics.height}
                          onChange={(e) => setMetrics(prev => ({ ...prev, height: Number(e.target.value) }))}
                          className="w-full pl-12 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Age</label>
                      <input 
                        type="number" 
                        value={metrics.age}
                        onChange={(e) => setMetrics(prev => ({ ...prev, age: Number(e.target.value) }))}
                        className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Activity Level</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {ACTIVITY_LEVELS.map((level) => (
                        <button
                          key={level.id}
                          onClick={() => setMetrics(prev => ({ ...prev, activityLevel: level.id as any }))}
                          className={`p-4 text-left rounded-2xl border transition-all ${
                            metrics.activityLevel === level.id 
                              ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-600' 
                              : 'bg-white border-stone-200 hover:border-stone-300'
                          }`}
                        >
                          <p className="font-bold text-stone-900">{level.label}</p>
                          <p className="text-xs text-stone-500">{level.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                <hr className="border-stone-100" />

                {/* Nutrition Goals */}
                <section className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                      <Utensils className="w-5 h-5 text-emerald-600" /> Nutrition Goals
                    </h4>
                    <button 
                      onClick={() => setGoals(prev => ({ ...prev, calories: calculateTDEE() }))}
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 uppercase tracking-widest"
                    >
                      Reset to TDEE
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { key: 'calories', label: 'Calories', unit: 'kcal' },
                      { key: 'protein', label: 'Protein', unit: 'g' },
                      { key: 'carbs', label: 'Carbs', unit: 'g' },
                      { key: 'fats', label: 'Fats', unit: 'g' },
                    ].map((goal) => (
                      <div key={goal.key} className="space-y-2">
                        <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">{goal.label}</label>
                        <div className="relative">
                          <input 
                            type="number" 
                            value={goals[goal.key as keyof NutritionGoal]}
                            onChange={(e) => setGoals(prev => ({ ...prev, [goal.key]: Number(e.target.value) }))}
                            className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">{goal.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="p-6 sm:p-8 bg-stone-50 border-t border-stone-100 flex gap-4 shrink-0">
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="flex-1 py-4 font-bold text-stone-600 hover:bg-stone-200 rounded-2xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveSettings}
                  className="flex-1 py-4 bg-stone-900 text-white font-bold rounded-2xl hover:bg-stone-800 transition-all flex items-center justify-center gap-2"
                >
                  <Save className="w-5 h-5" /> Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Food Modal */}
      <AnimatePresence>
        {isAddFoodOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 sm:p-8 border-b border-stone-100 flex items-center justify-between shrink-0">
                <h3 className="text-xl sm:text-2xl font-bold text-stone-900">Add Food Entry</h3>
                <button 
                  onClick={() => setIsAddFoodOpen(false)}
                  className="p-2 hover:bg-stone-100 rounded-full transition-colors"
                >
                  <Plus className="w-6 h-6 text-stone-400 rotate-45" />
                </button>
              </div>

              <form onSubmit={handleAddFood} className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Category</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNewFood(prev => ({ ...prev, category: cat.id }))}
                        className={`flex items-center gap-2 px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl border transition-all ${
                          newFood.category === cat.id 
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/20' 
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-emerald-600'
                        }`}
                      >
                        <cat.icon className="w-4 h-4" />
                        <span className="text-xs sm:text-sm font-bold">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Food Name</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      required
                      value={newFood.name}
                      onChange={(e) => setNewFood(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full pl-4 pr-12 py-3 sm:py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                      placeholder="e.g. Chicken Breast"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {isSuggesting && <Loader2 className="w-4 h-4 animate-spin text-stone-400" />}
                      <button
                        type="button"
                        onClick={handleSearchFood}
                        disabled={isSearching || !newFood.name.trim()}
                        className="p-2 bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition-all disabled:opacity-50"
                      >
                        {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                      </button>
                    </div>

                    {/* Suggestions Dropdown */}
                    <AnimatePresence>
                      {suggestions.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="absolute z-20 left-0 right-0 top-full mt-2 bg-white/95 backdrop-blur-md border border-stone-200/50 rounded-2xl shadow-2xl overflow-hidden"
                        >
                          {suggestions.map((suggestion, index) => (
                            <button
                              key={index}
                              type="button"
                              onClick={() => {
                                handleSearchFood(suggestion);
                              }}
                              className="w-full px-6 py-4 text-left text-stone-700 hover:bg-emerald-50 hover:text-emerald-700 transition-all font-medium border-b border-stone-100 last:border-0 flex items-center gap-3 group"
                            >
                              <div className="w-2 h-2 rounded-full bg-stone-300 group-hover:bg-emerald-500 transition-colors" />
                              {suggestion}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <p className="text-[10px] text-stone-400 font-medium ml-1">Click the search icon to auto-fill nutrition data</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Calories</label>
                    <input 
                      type="number" 
                      required
                      value={newFood.calories}
                      onChange={(e) => setNewFood(prev => ({ ...prev, calories: Number(e.target.value) }))}
                      className="w-full px-4 py-3 sm:py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Protein (g)</label>
                    <input 
                      type="number" 
                      required
                      value={newFood.protein}
                      onChange={(e) => setNewFood(prev => ({ ...prev, protein: Number(e.target.value) }))}
                      className="w-full px-4 py-3 sm:py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Carbs (g)</label>
                    <input 
                      type="number" 
                      required
                      value={newFood.carbs}
                      onChange={(e) => setNewFood(prev => ({ ...prev, carbs: Number(e.target.value) }))}
                      className="w-full px-4 py-3 sm:py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-500 uppercase tracking-widest">Fats (g)</label>
                    <input 
                      type="number" 
                      required
                      value={newFood.fats}
                      onChange={(e) => setNewFood(prev => ({ ...prev, fats: Number(e.target.value) }))}
                      className="w-full px-4 py-3 sm:py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>
                </div>
              </form>

              <div className="p-6 sm:p-8 bg-stone-50 border-t border-stone-100 flex gap-4 shrink-0">
                <button 
                  type="button"
                  onClick={() => setIsAddFoodOpen(false)}
                  className="flex-1 py-4 font-bold text-stone-600 hover:bg-stone-200 rounded-2xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  onClick={(e) => {
                    e.preventDefault();
                    handleAddFood(e as any);
                  }}
                  className="flex-[2] py-4 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" /> Add to Log
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
