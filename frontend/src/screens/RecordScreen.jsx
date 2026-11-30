import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useLanguage } from '../hooks/useLanguage';
import { CODE_SWITCHING_PRESETS } from '../utils/speechHarmonizer';
import { saveDraft, clearDraft } from '../utils/draftStorage';

/**
 * Record Visit Screen (Route: /record)
 *
 * PROMPT 2.1 REQUIREMENTS:
 * 1. Large mic button with an obvious listening state, a stop control and a cancel control, plus audio level indicator.
 * 2. An always-visible, editable transcript textarea. Typing and pasting work when speech is unsupported or fails.
 * 3. Messages for unsupported browser, network block, and low confidence.
 * 4. Keeps ORIGINAL transcript (as spoken/typed) separate from harmonized text. Only original goes to backend.
 * 5. Languages hi-en and kn-en labeled "typed or preset input" (not presented as recognised speech).
 * 6. Short privacy notice near mic: "Voice may be processed by your browser's speech service. Use fictional data only in the demo."
 * 7. Continue button disabled until transcript is not empty.
 * 8. Cancel clears the draft and never calls the API.
 */
export default function RecordScreen() {
  const navigate = useNavigate();
  const { selectedLanguage, t } = useLanguage();

  const {
    start,
    stop,
    cancel,
    clearTranscript,
    setTranscript,
    harmonize: triggerHarmonize,
    transcript,
    interimTranscript,
    isLowConfidence,
    status,
    isListening,
    errorMessage,
    audioLevel,
    isBraveBrowser,
  } = useSpeechRecognition(selectedLanguage.recognitionCode);

  // Track whether the user has interacted (typed, cleared, selected a preset, or dictated)
  const [hasInteracted, setHasInteracted] = useState(false);

  // Initialize with selected language default sample or Hinglish preset only before user interaction
  const defaultText = selectedLanguage.sampleTranscript || CODE_SWITCHING_PRESETS[0].text;
  const currentText = hasInteracted ? transcript : (transcript || defaultText);

  // Track raw, original transcript before client-side harmonizing (LOCKED DECISION: send ORIGINAL to backend)
  const rawTranscriptRef = useRef(currentText);

  // Keep rawTranscript updated when transcript changes naturally through dictation
  useEffect(() => {
    if (transcript) {
      setHasInteracted(true);
      rawTranscriptRef.current = transcript;
    }
  }, [transcript]);

  // Is this language mode a mixed code-switching mode?
  const isMixedLanguage = selectedLanguage.id === 'hi-en' || selectedLanguage.id === 'kn-en';

  const handleApplyPreset = (presetText) => {
    setHasInteracted(true);
    rawTranscriptRef.current = presetText;
    setTranscript(presetText);
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setHasInteracted(true);
    rawTranscriptRef.current = val;
    setTranscript(val);
  };

  const handleHarmonizeClick = () => {
    // Only harmonizes the displayed UI text; rawTranscriptRef remains verbatim original
    triggerHarmonize();
  };

  const handleClear = () => {
    setHasInteracted(true);
    rawTranscriptRef.current = '';
    clearTranscript();
  };

  const handleCancelRecording = () => {
    cancel();
  };

  // Cancel draft session (Prompt 3.3: visible Cancel control)
  const handleCancelDraftSession = () => {
    cancel();
    navigate('/');
  };

  // Delete draft (Prompt 3.3: visible Delete Draft control; clears stored draft)
  const handleDeleteDraft = () => {
    const hasText = Boolean((rawTranscriptRef.current || currentText).trim());
    if (hasText) {
      if (!window.confirm(t('clear_browser_draft_confirm'))) {
        return;
      }
    }
    cancel();
    rawTranscriptRef.current = '';
    clearTranscript();
    clearDraft();
    navigate('/');
  };

  const handleProceed = () => {
    const original = (rawTranscriptRef.current || currentText).trim();
    if (!original) return;

    const payload = {
      originalTranscript: original,
      displayedTranscript: currentText.trim(),
      language: selectedLanguage.id,
    };
    saveDraft(payload);
    navigate('/confirm', { state: payload });
  };

  const isContinueDisabled = !currentText.trim();

  return (
    <div className="space-y-4 pb-8">
      {/* 1. Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('record_visit_title')}</h2>
          <p className="text-xs text-slate-500">Universal voice input with fallback editing</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
            Fictional Data Only
          </span>
          <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
            /record
          </span>
        </div>
      </div>

      {/* 2. Active Language Mode Badge (Prompt 2.1: label hi-en & kn-en as typed/preset input) */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs">
        <div>
          <span className="text-emerald-800 font-semibold flex items-center gap-1.5">
            <span>🌐</span> Language Mode:
          </span>
          <p className="text-slate-800 font-bold mt-0.5">
            {selectedLanguage.label}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {isMixedLanguage
              ? '📝 Typed or preset input (mixed code-switching; browser ASR uses single-language models)'
              : '🎙️ Voice speech recognition supported'}
          </p>
        </div>
        <span
          className={`text-[10px] px-2.5 py-1 rounded-lg font-bold shadow-sm ${
            isMixedLanguage
              ? 'bg-amber-100 text-amber-900 border border-amber-300'
              : 'bg-emerald-700 text-white'
          }`}
        >
          {isMixedLanguage ? 'Typed / Preset' : 'Speech Active'}
        </span>
      </div>

      {/* 3. Universal Microphone Capture Area */}
      <div className="border-2 border-dashed border-emerald-300 bg-white rounded-2xl p-5 text-center space-y-3 shadow-sm">
        {/* Screen Reader Live Announcement for Listening State */}
        <div className="sr-only" aria-live="polite">
          {isListening ? 'Microphone is active and listening. Speak clearly now.' : 'Microphone is off.'}
        </div>

        {/* Large Mic Button with Obvious Listening State */}
        <div className="flex items-center justify-center">
          <div className="relative">
            {isListening && (
              <span className="absolute -inset-3 rounded-full bg-red-400 opacity-75 animate-ping" />
            )}
            <button
              type="button"
              onClick={isListening ? stop : start}
              aria-label={isListening ? 'Stop listening' : 'Start microphone recording'}
              aria-pressed={isListening}
              className={`relative z-10 w-20 h-20 rounded-full flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 focus:outline-none focus:ring-4 ${
                isListening
                  ? 'bg-red-600 text-white ring-4 ring-red-200 animate-pulse focus:ring-red-400'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 ring-4 ring-emerald-100 focus:ring-emerald-400'
              }`}
              title={isListening ? 'Stop listening' : 'Start microphone'}
            >
              <span className="text-3xl">{isListening ? '⏹️' : '🎙️'}</span>
              <span className="text-[10px] font-bold mt-0.5 tracking-tight uppercase">
                {isListening ? 'Listening' : 'Tap to Mic'}
              </span>
            </button>
          </div>
        </div>

        {/* Dedicated Stop & Cancel Controls when listening */}
        {isListening && (
          <div className="flex items-center justify-center gap-2 pt-1 animate-fadeIn">
            <button
              type="button"
              onClick={stop}
              aria-label="Stop recording"
              className="px-4 py-2 min-h-[44px] bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              ⏹️ Stop Control
            </button>
            <button
              type="button"
              onClick={handleCancelRecording}
              aria-label="Cancel recording audio"
              className="px-4 py-2 min-h-[44px] bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium rounded-xl flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              ❌ Cancel Audio
            </button>
          </div>
        )}

        {/* Live Audio Level Meter (Prompt 5.3: Label as microphone activity only) */}
        <div className="max-w-xs mx-auto space-y-1">
          <div className="flex justify-between text-[10px] text-slate-500 font-medium">
            <span>Microphone Activity:</span>
            <span className="font-mono">{audioLevel > 0 ? `${audioLevel}% 🟢` : '0%'}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${Math.max(audioLevel, isListening ? 8 : 0)}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 italic">
            Microphone activity only. It does not recognise speech.
          </p>
        </div>

        {/* Audio Privacy & Speech Dependent Notice (Prompt 5.3 requirement) */}
        <p className="text-[11px] text-slate-500 max-w-xs mx-auto bg-slate-50 border border-slate-200 rounded-lg p-2 leading-relaxed">
          🔒 <strong>Notice:</strong> Speech recognition depends on your browser, device and network. You can always type the transcript. Use fictional data only in the demo.
        </p>

        {/* Interim / Streaming Speech Result */}
        {interimTranscript && (
          <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs italic">
            <span className="font-semibold not-italic">Hearing: </span> &ldquo;{interimTranscript}&rdquo;
          </div>
        )}

        {/* Low Confidence Warning */}
        {isLowConfidence && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs text-left">
            {t('low_confidence_warning')}
          </div>
        )}

        {/* Browser Unsupported Notice */}
        {status === 'unsupported' && (
          <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs text-left space-y-1">
            <p className="font-bold">⚠️ Speech Recognition Not Supported</p>
            <p className="text-[11px] leading-relaxed">{t('unsupported_message')}</p>
          </div>
        )}

        {/* Network Error / Brave Block Notice */}
        {(status === 'error' || errorMessage) && (
          <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs text-left space-y-1">
            <div className="flex items-center gap-1 font-bold">
              <span>⚠️</span>
              <span>{errorMessage || 'Speech service unavailable.'}</span>
            </div>
            {isBraveBrowser && (
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Brave blocks third-party speech servers for privacy. You can type directly in the box below or use device dictation (e.g. macOS Fn twice / mobile keyboard mic).
              </p>
            )}
          </div>
        )}
      </div>

      {/* 4. Code-Switching Quick Presets */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
        <p className="text-[11px] font-bold text-slate-700">
          ⚡ Quick Mixed-Language Presets (Hinglish / Kanglish):
        </p>
        <div className="flex flex-wrap gap-2">
          {CODE_SWITCHING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleApplyPreset(p.text)}
              className="text-xs bg-white hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 text-slate-700 px-3 py-2 rounded-xl font-medium transition-colors min-h-[44px] flex items-center shadow-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {p.title.split(':')[0]}: {p.category}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Always-Visible, Editable Transcript / Fallback Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <label htmlFor="manual-transcript" className="block text-xs font-semibold text-slate-700">
            Household Visit Transcript (Review &amp; Edit):
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleHarmonizeClick}
              className="text-xs text-indigo-700 hover:text-indigo-900 font-bold bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-lg border border-indigo-200 min-h-[44px] flex items-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title="Standardizes medical terms (e.g. बीपी -> BP, एएनसी -> ANC) for UI display only"
            >
              ⚡ Harmonize Terms
            </button>
            {transcript && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear transcript text"
                className="text-xs text-slate-500 hover:text-red-600 underline min-h-[44px] px-2.5 py-2 flex items-center focus:outline-none focus:ring-2 focus:ring-slate-400 rounded"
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
          placeholder="Spoken words will appear here in real-time, or you can type/paste notes directly..."
          className="w-full text-xs p-3 border border-slate-300 rounded-lg bg-slate-50 text-slate-700 focus:bg-white focus:ring-2 focus:ring-emerald-500 leading-relaxed font-sans"
        />
        <p className="text-[10px] text-slate-400">
          {t('draft_browser_storage')} {t('draft_server_storage')}
        </p>

        {/* Continue, Cancel & Delete Draft Buttons (Prompt 3.3) */}
        <div className="pt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleProceed}
            disabled={isContinueDisabled}
            className="w-full flex items-center justify-center bg-emerald-700 text-white font-semibold py-3 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[48px] shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1"
          >
            {t('proceed_to_confirm')}
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCancelDraftSession}
              className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2.5 px-3 rounded-xl text-xs transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteDraft}
              aria-label={t('clear_browser_draft')}
              className="flex-1 flex items-center justify-center bg-white hover:bg-red-50 text-red-700 border border-red-300 font-medium py-2.5 px-3 rounded-xl text-xs transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-red-400"
              title={t('clear_browser_draft')}
            >
              🗑️ {t('clear_browser_draft')}
            </button>
          </div>
        </div>
      </div>

      {/* Voice & Code-Switching Sandbox Link */}
      <div className="text-center pt-1">
        <Link
          to="/voice-test"
          className="text-xs text-emerald-700 underline font-medium hover:text-emerald-800 min-h-[44px] inline-flex items-center justify-center px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-600 rounded-lg"
        >
          🔬 Open Voice &amp; Code-Switching Sandbox (/voice-test)
        </Link>
      </div>
    </div>
  );
}
