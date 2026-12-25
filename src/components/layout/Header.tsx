import { ListTodo } from 'lucide-react';

export function Header() {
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

      <span className="text-xs sm:text-sm font-semibold text-slate-700 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 whitespace-nowrap shrink-0">
        Ranjan Scientific Trader
      </span>
    </header>
  );
}
