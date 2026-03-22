/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { UserProfile } from '../types';
import { LayoutDashboard, History, LogOut, Dumbbell, Users, Utensils, UserCircle } from 'lucide-react';
import { cn } from '../utils';

interface LayoutProps {
  profile: UserProfile | null;
}

export default function Layout({ profile }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/progress', label: 'Progress', icon: History },
    { path: '/nutrition', label: 'Nutrition', icon: Utensils },
    { path: '/profile', label: 'Profile', icon: UserCircle },
  ];

  const adminNavItems = [
    { path: '/admin/plans', label: 'Plans', icon: Dumbbell },
    { path: '/admin/users', label: 'Users', icon: Users },
  ];

  const allNavItems = profile?.role === 'admin' ? [...navItems, ...adminNavItems] : navItems;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white/80 backdrop-blur-md border-b border-stone-200/50 sticky top-0 z-50 shadow-sm shadow-stone-200/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="bg-emerald-600 p-1.5 rounded-lg">
              <Dumbbell className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight text-stone-900">FitTrack</span>
          </Link>

          <div className="flex items-center gap-6">
            <nav className="hidden sm:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      "px-3 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2",
                      isActive 
                        ? "bg-emerald-50/50 text-emerald-700" 
                        : "text-stone-500 hover:text-stone-900 hover:bg-stone-50/50"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
              {profile?.role === 'admin' && (
                <>
                  <div className="w-px h-6 bg-stone-200/50 mx-2" />
                  {adminNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        className={cn(
                          "px-3 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2",
                          isActive 
                            ? "bg-purple-50/50 text-purple-700" 
                            : "text-stone-500 hover:text-stone-900 hover:bg-stone-50/50"
                        )}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </>
              )}
            </nav>

            <div className="flex items-center gap-4">
              <Link to="/profile" className="flex flex-col items-end group">
                <span className="hidden sm:inline text-sm font-bold text-stone-600 group-hover:text-emerald-600 transition-colors">
                  {profile?.name}
                </span>
                {profile?.role === 'admin' && (
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest leading-none mt-0.5">
                    Administrator
                  </span>
                )}
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 text-stone-500 hover:text-red-600 hover:bg-red-50/50 rounded-full transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 sm:px-6 lg:px-8 pb-24 sm:pb-8">
        <Outlet context={{ profile }} />
      </main>

      <nav className="sm:hidden bg-white/80 backdrop-blur-md border-t border-stone-200/50 fixed bottom-0 left-0 right-0 h-16 flex items-center justify-around px-4 z-50">
        {allNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
                isActive ? "text-emerald-600" : "text-stone-500 hover:text-stone-900"
              )}
            >
              <Icon className="w-6 h-6" />
              <span className="text-[10px] font-medium uppercase tracking-wider">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      
      {/* Desktop Sidebar Spacer */}
      <div className="hidden sm:block h-16" />
    </div>
  );
}
