import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { useLanguage } from '../hooks/useLanguage';
import { CODE_SWITCHING_PRESETS } from '../utils/speechHarmonizer';
import LanguageSelector from '../components/LanguageSelector';

/**
 * VoiceTestScreen (/voice-test)
 * Enhanced for:
 * 1. Universal Cross-Browser Compatibility (Brave, Chrome, Safari, Firefox).
 * 2. Code-Switching / Mixed Language (Hinglish, Kanglish) handling & harmonization.
 */
export default function VoiceTestScreen() {
  const { selectedLanguage, t } = useLanguage();

  const {
    start,
    stop,
    clearTranscript,
    setTranscript,
    harmonize,
    transcript,
    interimTranscript,
    confidence,
    isLowConfidence,
    status,
    isListening,
    errorMessage,
    audioLevel,
    isBraveBrowser,
    activeEngine,
  } = useSpeechRecognition(selectedLanguage.recognitionCode);

  const {
    speak,
    cancel: cancelSpeech,
    isSpeaking,
    isSupported: isSynSupported,
    voices,
  } = useSpeechSynthesis();

  const [appliedPresetId, setAppliedPresetId] = useState(null);

  // Apply a field code-switching preset
  const handleApplyPreset = (preset) => {
    setTranscript(preset.text);
    setAppliedPresetId(preset.id);
  };

  // Speak transcript aloud
  const handleSpeak = () => {
    const textToSpeak = transcript.trim() || t('sample_transcript');
    speak(textToSpeak, selectedLanguage.synthesisCode);
  };

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('voice_test_title')}</h2>
          <p className="text-xs text-slate-500">Universal browser voice test &amp; code-switching engine</p>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-800 font-mono px-2 py-0.5 rounded-full font-bold">
          /voice-test
        </span>
      </div>

      {/* 2. Language Selector with Hinglish & Kanglish */}
      <LanguageSelector variant="card" />

      {/* 3. Code-Switching / Mixed Language Explanation Banner */}
      <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-2xl text-xs space-y-2">
        <div className="flex items-center justify-between">
          <p className="font-bold text-indigo-950 flex items-center gap-1.5">
            <span>🌐</span> Multilingual Code-Switching Active
          </p>
          <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full font-semibold">
            Hinglish &bull; Kanglish
          </span>
        </div>
        <p className="text-[11px] text-indigo-900 leading-relaxed">
          ASHA workers frequently mix Hindi/Kannada with English mid-sentence (e.g. <em>&quot;Sunita Devi ka ANC visit kiya, BP 120/80 normal tha, IFA tablets diya&quot;</em>).
          Native browser speech models do not decode code-mixed speech directly; Hinglish and Kanglish are supported via client-side term harmonization, typed input, or preset scenarios.
        </p>

        {/* Quick Presets for realistic field dictations */}
        <div className="pt-1 space-y-1.5">
          <p className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider">
            Test Field Code-Switching Presets:
          </p>
          <div className="grid grid-cols-2 gap-2">
            {CODE_SWITCHING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`p-2.5 rounded-xl text-left text-xs border min-h-[48px] flex flex-col justify-center transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  appliedPresetId === preset.id
                    ? 'bg-indigo-600 text-white font-bold border-indigo-700 shadow-sm'
                    : 'bg-white hover:bg-indigo-100/50 text-slate-700 border-indigo-200'
                }`}
              >
                <p className="font-semibold truncate">{preset.title}</p>
                <p className={`text-[10px] mt-0.5 truncate ${appliedPresetId === preset.id ? 'text-indigo-200' : 'text-slate-500'}`}>
                  {preset.category}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Universal Microphone Recording Container */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center shadow-sm space-y-3">
        {/* Screen Reader Live Region */}
        <div className="sr-only" aria-live="polite">
          {isListening ? 'Microphone is active and listening.' : 'Microphone is off.'}
        </div>

        <div className="flex items-center justify-center">
          <div className="relative">
            {isListening && (
              <span className="absolute -inset-3 rounded-full bg-red-400 opacity-75 animate-ping" />
            )}
            <button
              type="button"
              onClick={isListening ? stop : start}
              aria-label={isListening ? t('btn_stop_recording') : t('btn_start_recording')}
              aria-pressed={isListening}
              className={`relative z-10 w-20 h-20 rounded-full flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 focus:outline-none focus:ring-4 ${
                isListening
                  ? 'bg-red-600 text-white ring-4 ring-red-200 animate-pulse focus:ring-red-400'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 ring-4 ring-emerald-100 focus:ring-emerald-400'
              }`}
            >
              <span className="text-3xl">{isListening ? '⏹️' : '🎙️'}</span>
            </button>
          </div>
        </div>

        {/* Live Audio Level Meter (Active across ALL browsers) */}
        <div className="max-w-xs mx-auto space-y-1">
          <div className="flex justify-between text-[10px] text-slate-500 font-medium">
            <span>Microphone Sound Level:</span>
            <span className="font-mono">{audioLevel > 0 ? `${audioLevel}% 🟢` : '0%'}</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div
              className={`h-full transition-all duration-75 ${
                audioLevel > 50 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(audioLevel, isListening ? 6 : 0)}%` }}
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-slate-800">
            {isListening ? 'Listening to Microphone... Speak in your natural mixed language' : 'Ready • Tap microphone to speak'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Active Mode: <strong>{selectedLanguage.label}</strong> (Universal Browser Engine)
          </p>
        </div>

        {/* State Badges */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
              status === 'listening'
                ? 'bg-red-100 text-red-800 border border-red-300'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            Engine: {activeEngine === 'universal' ? 'Universal Audio (Brave/All)' : 'Native WebSpeech'}
          </span>
          {isBraveBrowser && (
            <span className="text-[10px] bg-orange-100 text-orange-800 border border-orange-200 px-2 py-0.5 rounded-full font-semibold">
              Brave Adaptive Mode 🦁
            </span>
          )}
        </div>

        {errorMessage && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs text-left">
            ℹ️ {errorMessage}
          </div>
        )}
      </div>

      {/* 5. Editable Transcript Box & Harmonizer */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="transcript-box" className="text-xs font-bold text-slate-700">
            Recognized / Code-Switched Transcript:
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={harmonize}
              className="text-xs text-indigo-700 hover:text-indigo-900 font-bold bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-lg border border-indigo-200 min-h-[44px] flex items-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title="Standardizes medical terms (e.g. बीपी -> BP, एएनसी -> ANC)"
            >
              ⚡ Harmonize Terms
            </button>
            {transcript && (
              <button
                type="button"
                onClick={clearTranscript}
                aria-label="Clear transcript text"
                className="text-xs text-slate-400 hover:text-red-600 underline font-medium min-h-[44px] px-2.5 py-2 flex items-center focus:outline-none focus:ring-2 focus:ring-slate-400 rounded"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <textarea
            id="transcript-box"
            rows={4}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak in Hindi, English, Kannada or mixed code-switching (e.g., Sunita Devi ka ANC visit kiya, BP 120/80 normal tha...)"
            className="w-full text-xs p-3 border border-slate-300 rounded-xl text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 leading-relaxed font-sans"
          />

          {interimTranscript && (
            <div className="mt-1 p-2 bg-emerald-50 rounded-lg text-emerald-800 text-xs italic border border-emerald-200">
              <span className="font-semibold not-italic">Hearing: </span> &ldquo;{interimTranscript}&rdquo;
            </div>
          )}
        </div>

        <p className="text-[10px] text-slate-400">
          Character count: {transcript.length} • Words: {transcript.trim() ? transcript.trim().split(/\s+/).length : 0}
        </p>
      </div>

      {/* 6. Speech Synthesis (TTS) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-800">
              Speech Synthesis (Text-to-Speech)
            </h3>
            <p className="text-[10px] text-slate-500">
              Works across all browsers locally on device
            </p>
          </div>
          {isSpeaking && (
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full animate-pulse">
              Speaking 🔊
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSpeak}
            disabled={!isSynSupported || isSpeaking}
            className="flex-1 flex items-center justify-center space-x-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 px-3 rounded-xl text-xs transition-colors min-h-[44px] disabled:opacity-50 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <span>🔊 Speak Transcript Aloud</span>
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={cancelSpeech}
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs min-h-[44px] focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              ⏹️ Stop Audio
            </button>
          )}
        </div>
      </div>

      {/* Navigation Return */}
      <div className="flex gap-2 pt-2">
        <Link
          to="/"
          className="flex-1 text-center bg-slate-100 text-slate-700 hover:bg-slate-200 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          &larr; Return to Dashboard
        </Link>
        <Link
          to="/record"
          className="flex-1 text-center bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-600"
        >
          Proceed to Record &rarr;
        </Link>
      </div>
    </div>
  );
}
