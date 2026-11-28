import React from 'react';
import DemoBanner from './DemoBanner';
import Header from './Header';
import Navigation from './Navigation';

/**
 * AppShell Layout
 * Mobile-first container constrained to mobile viewport max-width (max-w-md)
 * to ensure high fidelity on mobile devices and 375px screens.
 */
export default function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      <div className="w-full max-w-md bg-white min-h-screen flex flex-col shadow-xl relative overflow-x-hidden">
        {/* Persistent Demo Mode Banner */}
        <DemoBanner />

        {/* Global Header with Profile */}
        <Header />

        {/* Main Content Area (padded at bottom to clear sticky navigation) */}
        <main className="flex-1 p-4 pb-24 overflow-y-auto">
          {children}
        </main>

        {/* Persistent Mobile Bottom Navigation */}
        <Navigation />
      </div>
    </div>
  );
}
