import React from 'react';
import { useLanguage } from '../hooks/useLanguage';
import LanguageSelector from './LanguageSelector';

/**
 * Header Component
 * Displays application identity, reactive language switcher, and demo worker profile.
 */
export default function Header() {
  const { t } = useLanguage();

  return (
    <header className="bg-emerald-700 text-white px-3.5 py-2.5 shadow-md">
      <div className="flex items-center justify-between gap-2">
        {/* Brand identity */}
        <div className="flex items-center space-x-2 flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-emerald-800 border border-emerald-400 flex items-center justify-center text-base shadow-inner">
            🩺
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight tracking-wide flex items-center gap-1.5">
              <span>{t('app_title')}</span>
              <span className="text-[10px] bg-emerald-900/80 text-emerald-200 px-1.5 py-0.5 rounded font-normal">
                {t('app_sub_badge')}
              </span>
            </h1>
            <p className="text-[10px] text-emerald-100/90 leading-none">
              {t('app_tagline')}
            </p>
          </div>
        </div>

        {/* Right controls: Language Selector + Worker Profile snippet */}
        <div className="flex items-center space-x-2">
          {/* Quick Language Dropdown */}
          <LanguageSelector variant="compact" />

          {/* Hardcoded Demo Worker Profile badge */}
          <div className="hidden sm:inline-flex items-center space-x-1.5 bg-emerald-800/80 px-2 py-1 rounded-lg border border-emerald-600/50">
            <span className="w-2 h-2 rounded-full bg-emerald-300" />
            <div className="text-left">
              <p className="text-xs font-semibold text-white leading-tight">
                {t('worker_name')}
              </p>
              <p className="text-[10px] text-emerald-200 leading-none">
                {t('role_asha')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
