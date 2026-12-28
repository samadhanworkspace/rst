'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ListTodo,
  FileSpreadsheet,
  Archive,
  FlaskConical,
  Building2,
  ShoppingBag,
  Boxes,
  ScrollText,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'To-Do', mobileLabel: 'To-Do', href: '/', icon: ListTodo, mobile: true },
  { label: 'Enquiry & Quotes', mobileLabel: 'Enq', href: '/enquiries', icon: FileSpreadsheet, mobile: true },
  { label: 'Orders', mobileLabel: 'Orders', href: '/orders', icon: ShoppingBag, mobile: true },
  { label: 'Stock', mobileLabel: 'Stock', href: '/stock', icon: Boxes, mobile: true },
  { label: 'Party Ledger', mobileLabel: 'Ledger', href: '/party-stock', icon: ScrollText, mobile: false },
  { label: 'Party Master', mobileLabel: 'Parties', href: '/parties', icon: Building2, mobile: true },
  { label: 'Archived', mobileLabel: 'Archive', href: '/archived', icon: Archive, mobile: true },
];

function isRouteActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/' || pathname === '/todos';
  return pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-52 lg:w-56 bg-white border-r border-slate-200 shrink-0 md:sticky md:top-0 md:h-screen">
        {/* Brand */}
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-slate-200">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <FlaskConical className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 leading-tight truncate">
              Ranjan Scientific
            </p>
            <p className="text-[10px] text-slate-500 leading-tight truncate">
              Daily Workspace
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="px-4 py-3 border-t border-slate-200 text-[10px] text-slate-400">
          <p className="font-semibold text-slate-600">Ranjan Scientific Trader</p>
          <p className="mt-0.5">To-Do &amp; Enquiry Portal</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden h-12 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 sticky top-0 z-20">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
              <FlaskConical className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-slate-900 truncate">
              Ranjan Scientific Trader
            </span>
          </Link>
        </header>

        <main className="flex-1 px-3 py-3 sm:px-4 sm:py-4 lg:px-5 pb-20 md:pb-6 max-w-[1680px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-[0_-1px_6px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-6 h-14">
          {NAV_ITEMS.filter((item) => item.mobile).map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-10 h-6 rounded-full transition-colors ${
                    active ? 'bg-blue-50' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
