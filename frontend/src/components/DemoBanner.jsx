import React from 'react';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Persistent Demo Mode Banner
 * Displays when VITE_USE_MOCKS=true or isDemoMode is true.
 * Translated reactively to the chosen UI language.
 */
export default function DemoBanner({ isDemoMode }) {
  const { t } = useLanguage();
  const useMocks = import.meta.env.VITE_USE_MOCKS === 'true';
  const showBanner = isDemoMode !== undefined ? isDemoMode : useMocks;

  if (!showBanner) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-100 border-b border-amber-300 text-amber-900 px-3 py-1.5 text-xs font-medium flex items-center justify-between sticky top-0 z-50 shadow-sm"
    >
      <div className="flex items-center space-x-1.5 overflow-hidden">
        <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
        <span className="truncate">
          <strong>{t('demo_banner_title')}:</strong> {t('demo_banner_text')}
        </span>
      </div>
      <span className="text-[10px] bg-amber-200 text-amber-800 font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider ml-1 flex-shrink-0">
        {t('keyless')}
      </span>
    </div>
  );
}
