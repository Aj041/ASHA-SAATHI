import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

/**
 * LanguageSelector Component
 * Allows the ASHA worker to select their interaction language.
 * Displays large touch targets and the honest device-speech dependency note.
 */
export default function LanguageSelector({ variant = 'compact' }) {
  const { selectedLanguage, setLanguageId, supportedLanguages, deviceNote, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  if (variant === 'compact') {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={t('select_language')}
          aria-expanded={isOpen}
          className="flex items-center space-x-1.5 bg-emerald-800/90 hover:bg-emerald-800 text-white border border-emerald-500/60 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white min-h-[36px]"
        >
          <span className="text-sm">🌐</span>
          <span className="font-semibold">{selectedLanguage.shortLabel}</span>
          <span className="text-[10px] text-emerald-200">({selectedLanguage.nativeLabel})</span>
          <svg
            className={`w-3.5 h-3.5 text-emerald-300 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/20"
              onClick={() => setIsOpen(false)}
            />
            <div className="absolute right-0 mt-1 w-64 bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-50 text-slate-800">
              <p className="text-[11px] font-bold text-slate-500 uppercase px-2 py-1 tracking-wider">
                {t('select_language')}
              </p>
              <div className="space-y-1 mt-1">
                {supportedLanguages.map((lang) => {
                  const isSelected = lang.id === selectedLanguage.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        setLanguageId(lang.id);
                        setIsOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-lg text-xs flex items-center justify-between min-h-[44px] transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200'
                          : 'hover:bg-slate-50 text-slate-700 font-medium'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="w-5 font-bold text-emerald-700">{lang.shortLabel}</span>
                        <span>{lang.label}</span>
                        <span className="text-[11px] text-slate-500">({lang.nativeLabel})</span>
                      </div>
                      {isSelected && (
                        <span className="text-emerald-700 font-bold">✓</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Honest device note */}
              <div className="mt-2 pt-2 border-t border-slate-100 px-2 text-[10px] text-slate-500 leading-tight">
                ℹ️ {deviceNote}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // Full-width card variant (e.g. for settings / modal / dashboard)
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="language-select" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <span>🌐</span> {t('interaction_language')}
        </label>
        <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
          {selectedLanguage.nativeLabel} ({selectedLanguage.recognitionCode})
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {supportedLanguages.map((lang) => {
          const isSelected = lang.id === selectedLanguage.id;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => setLanguageId(lang.id)}
              className={`p-2.5 rounded-xl text-center border text-xs min-h-[48px] flex flex-col items-center justify-center transition-all ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold shadow-sm'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700 font-medium'
              }`}
            >
              <span className="text-sm font-bold">{lang.nativeLabel}</span>
              <span className="text-[10px] text-slate-500">{lang.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500 pt-1 leading-snug">
        ℹ️ {deviceNote}
      </p>
    </div>
  );
}
