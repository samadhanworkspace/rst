import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';

export const metadata: Metadata = {
  title: 'To-Do Manager - Work Status & Remarks',
  description: 'Simple To-Do application with status tracking and remarks backed by MongoDB Atlas',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col">
        <Header />
        <main className="flex-1 px-3 py-3 sm:px-5 sm:py-4 lg:px-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </body>
    </html>
  );
}
