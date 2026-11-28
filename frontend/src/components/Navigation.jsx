import React from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Mobile-first Bottom Navigation
 * Reactively translated labels, minimum 48px touch targets, labelled icons.
 */
export default function Navigation() {
  const { t } = useLanguage();

  const navItems = [
    {
      to: '/',
      label: t('nav_home'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    {
      to: '/record',
      label: t('nav_record'),
      isPrimary: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z" />
        </svg>
      )
    },
    {
      to: '/confirm',
      label: t('nav_confirm'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      to: '/beneficiary/BEN-101',
      label: t('nav_beneficiary'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    }
  ];

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-lg"
    >
      <div className="max-w-md mx-auto flex items-center justify-around px-2 py-1.5 safe-area-bottom">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `
              flex flex-col items-center justify-center min-w-[64px] min-h-[52px] px-2 py-1 rounded-xl transition-colors
              ${item.isPrimary ? 'text-emerald-700 font-bold' : ''}
              ${isActive
                ? 'text-emerald-700 bg-emerald-50 font-semibold'
                : 'text-slate-600 hover:text-slate-900 active:bg-slate-100 font-medium'
              }
            `}
          >
            {({ isActive }) => (
              <>
                <div className={`p-1 rounded-lg ${item.isPrimary ? 'bg-emerald-600 text-white shadow-sm' : ''}`}>
                  {item.icon}
                </div>
                <span className={`text-[11px] mt-0.5 leading-none ${isActive ? 'text-emerald-700 font-bold' : 'text-slate-600'}`}>
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
