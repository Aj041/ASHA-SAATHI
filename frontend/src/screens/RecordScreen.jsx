import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useLanguage } from '../hooks/useLanguage';
import { CODE_SWITCHING_PRESETS } from '../utils/speechHarmonizer';

/**
 * Record Visit Screen (Route: /record)
 * Universal Browser Recording & Multilingual Code-Switching (Hinglish/Kanglish).
 */
export default function RecordScreen() {
  const navigate = useNavigate();
  const { selectedLanguage, t } = useLanguage();

  const {
    start,
    stop,
    clearTranscript,
    setTranscript,
    harmonize: triggerHarmonize,
    transcript,
    interimTranscript,
    status,
    isListening,
    errorMessage,
    audioLevel,
    activeEngine,
  } = useSpeechRecognition(selectedLanguage.recognitionCode);

  // Initialize with selected language default sample or Hinglish preset
  const defaultText = selectedLanguage.sampleTranscript || CODE_SWITCHING_PRESETS[0].text;
  const currentText = transcript || defaultText;

  // Track raw transcript before client-side harmonizing (LOCKED DECISION: send ORIGINAL to backend)
  const rawTranscriptRef = useRef(currentText);

  // Keep rawTranscript updated when transcript changes naturally
  if (transcript && (!rawTranscriptRef.current || rawTranscriptRef.current === defaultText)) {
    rawTranscriptRef.current = transcript;
  }

  const handleApplyPreset = (presetText) => {
    rawTranscriptRef.current = presetText;
    setTranscript(presetText);
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    rawTranscriptRef.current = val;
    setTranscript(val);
  };

  const handleHarmonizeClick = () => {
    triggerHarmonize();
  };

  const handleClear = () => {
    rawTranscriptRef.current = '';
    clearTranscript();
  };

  const handleProceed = () => {
    const original = rawTranscriptRef.current || currentText;
    const payload = {
      originalTranscript: original,
      displayedTranscript: currentText,
      language: selectedLanguage.id,
    };
    sessionStorage.setItem('asha_saathi_draft_visit', JSON.stringify(payload));
    navigate('/confirm', { state: payload });
  };

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('record_visit_title')}</h2>
          <p className="text-xs text-slate-500">Universal voice input with code-switching support</p>
        </div>
        <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
          Screen: /record
        </span>
      </div>

      {/* 2. Active Mode Badge */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs">
        <div>
          <span className="text-emerald-800 font-semibold flex items-center gap-1.5">
            <span>🌐</span> Speech Language Mode:
          </span>
          <p className="text-slate-700 font-bold mt-0.5">
            {selectedLanguage.label}
          </p>
          <p className="text-[11px] text-slate-500">
            {selectedLanguage.description || 'Code-switching supported.'}
          </p>
        </div>
        <span className="text-[11px] bg-emerald-600 text-white px-2.5 py-1 rounded-lg font-semibold shadow-sm">
          Active
        </span>
      </div>

      {/* 3. Universal Microphone Capture Area */}
      <div className="border-2 border-dashed border-emerald-300 bg-white rounded-2xl p-5 text-center space-y-3 shadow-sm">
        <div className="flex items-center justify-center">
          <div className="relative">
            {isListening && (
              <span className="absolute -inset-3 rounded-full bg-red-400 opacity-75 animate-ping" />
            )}
            <button
              type="button"
              onClick={isListening ? stop : start}
              className={`relative z-10 w-20 h-20 rounded-full flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 ${
                isListening
                  ? 'bg-red-600 text-white ring-4 ring-red-200 animate-pulse'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 ring-4 ring-emerald-100'
              }`}
            >
              <span className="text-3xl">{isListening ? '⏹️' : '🎙️'}</span>
            </button>
          </div>
        </div>

        {/* Live Audio Level Meter */}
        <div className="max-w-xs mx-auto space-y-1">
          <div className="flex justify-between text-[10px] text-slate-500 font-medium">
            <span>Microphone Sound Level:</span>
            <span className="font-mono">{audioLevel > 0 ? `${audioLevel}% 🟢` : '0%'}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${Math.max(audioLevel, isListening ? 8 : 0)}%` }}
            />
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-800">
            {isListening ? 'Listening to mic... Speak your household visit' : 'Tap mic to speak (Hindi, English, or Mixed)'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
            Example: &quot;Sunita Devi ka ANC visit kiya. BP 120/80 normal tha. IFA tablets diya.&quot;
          </p>
        </div>

        {interimTranscript && (
          <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs italic">
            <span className="font-semibold not-italic">Hearing: </span> &ldquo;{interimTranscript}&rdquo;
          </div>
        )}

        {errorMessage && (
          <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs text-left">
            ℹ️ {errorMessage}
          </div>
        )}
      </div>

      {/* 4. Code-Switching Quick Presets */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
        <p className="text-[11px] font-bold text-slate-700">
          ⚡ Quick Mixed-Language Presets (Hinglish / Kanglish):
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CODE_SWITCHING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleApplyPreset(p.text)}
              className="text-[10px] bg-white hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 text-slate-700 px-2 py-1 rounded-lg font-medium transition-colors"
            >
              {p.title.split(':')[0]}: {p.category}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Editable Transcript / Fallback Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="manual-transcript" className="block text-xs font-semibold text-slate-700">
            Household Visit Transcript (Review &amp; Edit):
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleHarmonizeClick}
              className="text-[11px] text-indigo-700 hover:text-indigo-900 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200"
              title="Standardizes medical terms (e.g. बीपी -> BP, एएनसी -> ANC) for UI display only"
            >
              ⚡ Harmonize Terms
            </button>
            {transcript && (
              <button
                type="button"
                onClick={handleClear}
                className="text-[11px] text-slate-400 hover:text-red-600 underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <textarea
          id="manual-transcript"
          rows={3}
          value={currentText}
          onChange={handleTextChange}
          className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-700 focus:bg-white focus:ring-2 focus:ring-emerald-500 leading-relaxed font-sans"
        />

        <button
          type="button"
          onClick={handleProceed}
          className="w-full flex items-center justify-center bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[44px] shadow-sm transition-colors"
        >
          {t('proceed_to_confirm')}
        </button>
      </div>

      {/* Test Sandbox Link */}
      <div className="text-center pt-1">
        <Link
          to="/voice-test"
          className="text-xs text-emerald-700 underline font-medium hover:text-emerald-800"
        >
          🔬 Open Voice &amp; Code-Switching Sandbox (/voice-test)
        </Link>
      </div>
    </div>
  );
}
