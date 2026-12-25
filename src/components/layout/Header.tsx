'use client';

import { useState, useEffect } from 'react';
import { Database, RefreshCw, ListTodo } from 'lucide-react';
import { fetchHealth, HealthResponse } from '@/lib/api';

export function Header() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const checkStatus = async () => {
    setLoading(true);
    const data = await fetchHealth();
    setHealth(data);
    setLoading(false);
  };

  useEffect(() => {
    // Check once on load instead of polling every 30s (saves Vercel & MongoDB requests)
    checkStatus();
  }, []);

  const isConnected = health?.database?.isConnected;

  return (
    <header className="h-12 sm:h-14 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <ListTodo className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
            To-Do Manager
          </h2>
          <p className="hidden sm:block text-[10px] text-slate-500 leading-tight">
            Task Status &amp; Remarks Tracker
          </p>
        </div>
      </div>

      {/* MongoDB Atlas Status Indicator */}
      <button
        type="button"
        onClick={checkStatus}
        title="Click to check MongoDB status"
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors shrink-0 ${
          isConnected
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}
      >
        <Database className="h-3 w-3 shrink-0" />
        <span className="flex items-center gap-1">
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              isConnected ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {loading ? (
            <span className="flex items-center gap-1">
              <span className="hidden sm:inline">Checking...</span>
              <RefreshCw className="h-2.5 w-2.5 animate-spin" />
            </span>
          ) : isConnected ? (
            <>
              <span className="sm:hidden">Connected</span>
              <span className="hidden sm:inline">
                MongoDB Connected ({health?.database.name || 'ranjan_scientific'})
              </span>
            </>
          ) : (
            <>
              <span className="sm:hidden">Offline</span>
              <span className="hidden sm:inline">MongoDB Disconnected (Retry)</span>
            </>
          )}
        </span>
      </button>
    </header>
  );
}
