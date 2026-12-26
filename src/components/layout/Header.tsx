'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ListTodo, FileSpreadsheet } from 'lucide-react';

export function Header() {
  const pathname = usePathname();
  const isTodoActive = pathname === '/' || pathname === '/archived' || pathname === '/todos';
  const isEnquiryActive = pathname.startsWith('/enquiries');

  return (
    <header className="h-12 sm:h-14 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <Link href="/" className="flex items-center gap-2 min-w-0 shrink-0">
          <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <ListTodo className="h-4 w-4" />
          </div>
          <div className="hidden md:block min-w-0">
            <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
              RST Workspace
            </h2>
            <p className="text-[10px] text-slate-500 leading-tight">
              Daily Tracking Portal
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
              isTodoActive
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListTodo className="h-3.5 w-3.5 shrink-0" />
            <span>To-Do</span>
          </Link>
          <Link
            href="/enquiries"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
              isEnquiryActive
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
            <span>Enquiry &amp; Quotes</span>
          </Link>
        </nav>
      </div>

      <span className="hidden sm:inline-flex text-xs font-semibold text-slate-700 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 whitespace-nowrap shrink-0">
        Ranjan Scientific Trader
      </span>
    </header>
  );
}
