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
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const isConnected = health?.database?.isConnected;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
          <ListTodo className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 leading-tight">To-Do Manager</h2>
          <p className="text-[11px] text-slate-500">Task Status &amp; Remarks Tracker</p>
        </div>
      </div>

      {/* MongoDB Atlas Status Indicator */}
      <button
        type="button"
        onClick={checkStatus}
        title="Click to refresh MongoDB status"
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
          isConnected
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}
      >
        <Database className="h-3.5 w-3.5" />
        <span className="flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          {loading ? (
            <span className="flex items-center gap-1">
              Checking... <RefreshCw className="h-3 w-3 animate-spin" />
            </span>
          ) : isConnected ? (
            `MongoDB Connected (${health?.database.name || 'ranjan_scientific'})`
          ) : (
            'MongoDB Disconnected'
          )}
        </span>
      </button>
    </header>
  );
}
