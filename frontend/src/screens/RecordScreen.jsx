import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Record Visit Screen (Route: /record)
 * Uses useLanguage() to expose reactive translations, chosen language, and speech codes.
 */
export default function RecordScreen() {
  const { selectedLanguage, deviceNote, t } = useLanguage();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('record_visit_title')}</h2>
          <p className="text-xs text-slate-500">{t('record_visit_subtitle')}</p>
        </div>
        <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
          {t('screen_label')} /record
        </span>
      </div>

      {/* Language Indicator for Voice Capture */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs">
        <div>
          <span className="text-emerald-800 font-semibold flex items-center gap-1.5">
            <span>🌐</span> {t('speech_language')}
          </span>
          <p className="text-slate-700 font-bold mt-0.5">
            {selectedLanguage.label} ({selectedLanguage.nativeLabel})
          </p>
          <p className="text-[11px] text-slate-500">
            {t('recognition_code')} <code className="bg-white px-1 py-0.5 rounded border border-emerald-200">{selectedLanguage.recognitionCode}</code>
          </p>
        </div>
        <span className="text-[11px] bg-emerald-600 text-white px-2 py-1 rounded-lg font-semibold shadow-sm">
          {t('active')}
        </span>
      </div>

      {/* Voice Capture Container */}
      <div className="border-2 border-dashed border-emerald-200 bg-white rounded-2xl p-6 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xl shadow-md">
          🎙️
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            {t('tap_to_speak_prefix')} {selectedLanguage.nativeLabel}
          </h3>
          <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
            {t('example_prompt')}
          </p>
        </div>

        {/* Note on upcoming speech integration */}
        <p className="text-[11px] text-slate-500 italic">
          {t('speech_upcoming_note')}
        </p>

        {/* Honest device note */}
        <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 text-[11px] text-slate-500">
          ℹ️ {deviceNote}
        </div>
      </div>

      {/* Manual Typed Fallback */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <label htmlFor="manual-transcript" className="block text-xs font-semibold text-slate-700">
          {t('type_transcript_fallback')}
        </label>
        <textarea
          id="manual-transcript"
          rows={3}
          readOnly
          value={t('sample_transcript')}
          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-700"
        />
        <Link
          to="/confirm"
          className="w-full flex items-center justify-center bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[44px]"
        >
          {t('proceed_to_confirm')}
        </Link>
      </div>
    </div>
  );
}
