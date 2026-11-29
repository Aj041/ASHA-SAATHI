import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getFollowups, getBeneficiaries, getBriefing, updateFollowup } from '../api/client';
import { useLanguage } from '../hooks/useLanguage';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import LanguageSelector from '../components/LanguageSelector';
import { selectBriefingText } from '../utils/briefing';
import { getDraft, clearDraft, hasActiveDraft } from '../utils/draftStorage';

/**
 * Dashboard Screen (FR-01, FR-12, Prompts 1.3 & 1.4, Prompt 2.6, Prompt 2.7)
 * Prominent "Record visit" button, today's follow-ups, recent beneficiaries,
 * and spoken briefing via backend GET /api/briefing & browser SpeechSynthesis.
 * Prompt 2.6: "Mark completed" button calls PATCH /api/followups/{id}, UI updates only after success.
 * Prompt 2.7: GET /api/briefing text spoken & displayed. Never rebuilt on client; stop button and retry on error.
 */
export default function DashboardScreen() {
  const { selectedLanguage, t } = useLanguage();
  const navigate = useNavigate();

  // Speech synthesis hook
  const { speak, cancel: cancelSpeech, isSpeaking, isSupported: isTtsSupported, voices } = useSpeechSynthesis();

  // Briefing state (Prompt 2.7)
  const [briefing, setBriefing] = useState(null);
  const [briefingText, setBriefingText] = useState('');
  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [briefingError, setBriefingError] = useState(null);
  const [briefingNotice, setBriefingNotice] = useState(null);

  // Follow-ups state
  const [followups, setFollowups] = useState([]);
  const [loadingFollowups, setLoadingFollowups] = useState(true);
  const [followupsError, setFollowupsError] = useState(null);
  const [completingFollowupId, setCompletingFollowupId] = useState(null);
  const [followupActionError, setFollowupActionError] = useState(null);

  // Beneficiaries state
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loadingBeneficiaries, setLoadingBeneficiaries] = useState(true);
  const [beneficiariesError, setBeneficiariesError] = useState(null);

  // Active in-progress draft state (Prompt 3.3)
  const [activeDraft, setActiveDraft] = useState(null);

  // Fetch follow-ups (Supports today's due_date or pending)
  const loadFollowups = useCallback(async () => {
    setLoadingFollowups(true);
    setFollowupsError(null);
    try {
      const today = new Date().toISOString().split('T')[0];
      const data = await getFollowups({ status: 'pending', due_date: today });
      if (Array.isArray(data) && data.length > 0) {
        setFollowups(data);
      } else {
        const pendingData = await getFollowups('pending');
        setFollowups(Array.isArray(pendingData) ? pendingData : []);
      }
    } catch (err) {
      setFollowupsError(err.message || t('error_load_desc'));
    } finally {
      setLoadingFollowups(false);
    }
  }, [t]);

  // Handle Mark Completed Action (Prompt 2.6 & Prompt 5.2)
  const handleMarkCompleted = async (followupId) => {
    // Immediate double-tap guard (Prompt 5.2)
    if (completingFollowupId !== null) return;

    setCompletingFollowupId(followupId);
    setFollowupActionError(null);
    try {
      // Calls PATCH /api/followups/{id}. UI updates ONLY after the call succeeds (no optimistic update).
      const updated = await updateFollowup(followupId, { status: 'completed' });
      setFollowups((prev) =>
        prev.map((f) =>
          String(f.id) === String(followupId) ? { ...f, status: updated.status || 'completed' } : f
        )
      );
    } catch (err) {
      setFollowupActionError(err.message || 'Failed to update follow-up status.');
    } finally {
      setCompletingFollowupId(null);
    }
  };

  // Fetch recent beneficiaries
  const loadBeneficiaries = useCallback(async () => {
    setLoadingBeneficiaries(true);
    setBeneficiariesError(null);
    try {
      const data = await getBeneficiaries();
      setBeneficiaries(Array.isArray(data) ? data : []);
    } catch (err) {
      setBeneficiariesError(err.message || t('error_load_desc'));
    } finally {
      setLoadingBeneficiaries(false);
    }
  }, [t]);

  // Load on mount: followups, beneficiaries, and check for active draft (Prompt 3.3)
  useEffect(() => {
    loadFollowups();
    loadBeneficiaries();
    if (hasActiveDraft()) {
      setActiveDraft(getDraft());
    } else {
      setActiveDraft(null);
    }
  }, [loadFollowups, loadBeneficiaries]);

  // Handle resume in-progress draft (Prompt 3.3)
  const handleResumeDraft = () => {
    if (activeDraft) {
      navigate('/confirm', { state: activeDraft });
    }
  };

  // Handle discard draft (Prompt 3.3)
  const handleDiscardDraft = () => {
    if (window.confirm('Are you sure you want to discard this in-progress visit draft? All unconfirmed data will be deleted.')) {
      clearDraft();
      setActiveDraft(null);
    }
  };

  // Handle "Read follow-ups aloud" (Prompt 2.7: Authoritative GET /api/briefing)
  const handleReadAloud = async () => {
    if (isSpeaking) {
      cancelSpeech();
      return;
    }

    setLoadingBriefing(true);
    setBriefingError(null);
    setBriefingNotice(null);

    try {
      const briefingData = await getBriefing();
      setBriefing(briefingData);

      const text = selectBriefingText(briefingData, selectedLanguage.id);
      setBriefingText(text);

      // Check speech synthesis support and available voices
      if (!isTtsSupported) {
        setBriefingNotice('Speech synthesis is not supported on this browser or device. Showing text above.');
        return;
      }

      const langCode = selectedLanguage.synthesisCode || 'en-IN';
      const prefix = langCode.split('-')[0].toLowerCase();
      const hasVoice =
        Array.isArray(voices) &&
        voices.length > 0 &&
        voices.some(
          (v) =>
            v.lang.toLowerCase() === langCode.toLowerCase() ||
            v.lang.toLowerCase().startsWith(prefix)
        );

      if (!hasVoice && Array.isArray(voices) && voices.length > 0) {
        setBriefingNotice(
          `No speech voice found for ${selectedLanguage.name || langCode}. Displaying briefing text on screen.`
        );
      }

      if (text) {
        speak(text, langCode);
      }
    } catch (err) {
      // Prompt 2.7 Acceptance Test: With the backend stopped, an error shows and nothing is spoken.
      // Strictly DO NOT rebuild the briefing text on the client.
      cancelSpeech();
      setBriefingText('');
      setBriefingError(err.message || 'Unable to connect to briefing service. Please try again.');
    } finally {
      setLoadingBriefing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Worker Greeting Card */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-4 shadow-sm">
        <p className="text-xs font-medium text-emerald-100 uppercase tracking-wider">
          {t('greeting_namaste')}
        </p>
        <h2 className="text-xl font-bold mt-0.5">{t('worker_name')}</h2>
        <p className="text-xs text-emerald-100 mt-1">
          {t('role_asha')} • {t('area_default')}
        </p>

        {/* Primary CTA: Record Visit */}
        <Link
          to="/record"
          className="mt-4 flex items-center justify-center space-x-2 w-full bg-white text-emerald-800 font-bold py-3.5 px-4 rounded-xl shadow-md hover:bg-emerald-50 active:scale-[0.99] transition-transform min-h-[50px]"
        >
          <span className="text-xl">🎙️</span>
          <span className="text-sm font-extrabold">{t('btn_record_visit')}</span>
        </Link>
      </div>

      {/* Resume In-Progress Draft Banner (Prompt 3.3) */}
      {activeDraft && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-sm space-y-2.5 text-xs text-amber-950 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="font-bold flex items-center gap-1.5 text-amber-900 text-xs">
              <span>📝</span> In-Progress Visit Draft Found
            </span>
            <span className="text-[10px] bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded uppercase tracking-wider">
              Kept On This Device Only
            </span>
          </div>

          <p className="text-[10px] text-amber-800">
            Unsaved draft kept on this device only, in this browser session.
          </p>

          <p className="text-[11px] text-amber-900 line-clamp-2 italic">
            "{activeDraft.originalTranscript || activeDraft.displayedTranscript || 'Structured household visit draft'}"
          </p>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleResumeDraft}
              className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 px-3 rounded-xl transition-colors shadow-xs flex items-center justify-center gap-1.5 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1"
            >
              <span>Resume Draft</span>
              <span>➡️</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              aria-label="Permanently discard in-progress visit draft"
              className="bg-white hover:bg-red-50 text-red-700 border border-red-300 font-bold py-2.5 px-3 rounded-xl transition-colors min-h-[44px] flex items-center justify-center gap-1 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
              title="Permanently discard this draft"
            >
              <span>🗑️</span>
              <span>Discard</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Language Selector Card */}
      <LanguageSelector variant="card" />

      {/* 3. Summary Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center shadow-xs">
          <p className="text-2xl font-black text-slate-800">
            {loadingBeneficiaries ? '...' : beneficiaries.length}
          </p>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            {t('recent_beneficiaries')}
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center shadow-xs">
          <p className="text-2xl font-black text-amber-700">
            {loadingFollowups ? '...' : followups.length}
          </p>
          <p className="text-xs text-amber-800 font-medium mt-0.5">
            {t('followups_due')}
          </p>
        </div>
      </div>

      {/* 4. Today's Follow-ups Section */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">
              {t('todays_followups')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {t('followups_subtitle')}
            </p>
          </div>
          {!loadingFollowups && !followupsError && (
            <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded-full">
              {followups.length} {t('due_badge')}
            </span>
          )}
        </div>

        {/* Read aloud button (FR-12, GET /api/briefing) */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleReadAloud}
            disabled={loadingBriefing}
            aria-label={isSpeaking ? t('btn_stop_audio') : t('btn_read_aloud')}
            className={`flex-1 flex items-center justify-center space-x-1.5 font-semibold py-2 px-3 rounded-xl text-xs transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1 disabled:opacity-50 ${
              isSpeaking
                ? 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            {loadingBriefing ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
                <span>Loading briefing...</span>
              </>
            ) : isSpeaking ? (
              <>
                <span>⏹️</span>
                <span>{t('btn_stop_audio')}</span>
              </>
            ) : (
              <>
                <span>🔊</span>
                <span>{t('btn_read_aloud')}</span>
              </>
            )}
          </button>
          {isSpeaking && (
            <button
              type="button"
              onClick={cancelSpeech}
              aria-label="Stop reading aloud"
              className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 font-bold px-3 py-2 rounded-xl text-xs flex items-center space-x-1 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-red-600"
              title="Stop speaking"
            >
              <span>⏹️ Stop</span>
            </button>
          )}
        </div>

        {/* Daily Spoken Briefing Card (Always show text on screen per Prompt 2.7) */}
        {briefingText && (
          <div
            aria-live="polite"
            className="bg-emerald-50/70 border border-emerald-300 rounded-2xl p-3.5 space-y-2.5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-base">📢</span>
                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Daily Briefing
                </h4>
                {briefing?.is_demo_mode && (
                  <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded">
                    DEMO
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-1.5">
                {isSpeaking ? (
                  <button
                    type="button"
                    onClick={cancelSpeech}
                    aria-label="Stop speaking briefing"
                    className="text-xs bg-amber-200 hover:bg-amber-300 text-amber-900 font-bold px-3 py-2 rounded-lg flex items-center space-x-1 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <span>⏹️</span>
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => speak(briefingText, selectedLanguage.synthesisCode || 'en-IN')}
                    disabled={!isTtsSupported}
                    aria-label="Replay briefing aloud"
                    className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 rounded-lg flex items-center space-x-1 min-h-[44px] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <span>🔊</span>
                    <span>Replay</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    cancelSpeech();
                    setBriefingText('');
                  }}
                  aria-label="Close daily briefing"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 font-bold text-base focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-colors"
                  title="Close briefing"
                >
                  ✕
                </button>
              </div>
            </div>

            {briefingNotice && (
              <div className="text-[11px] bg-amber-100/90 border border-amber-300 text-amber-900 px-2.5 py-1.5 rounded-lg flex items-center space-x-1.5 font-medium">
                <span>ℹ️</span>
                <span>{briefingNotice}</span>
              </div>
            )}

            <p className="text-xs text-slate-800 leading-relaxed font-medium bg-white p-3 rounded-xl border border-emerald-100 shadow-2xs whitespace-pre-line">
              {briefingText}
            </p>
          </div>
        )}

        {/* Briefing Error Banner with Retry (Prompt 2.7) */}
        {briefingError && (
          <div role="alert" aria-live="assertive" className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-2 text-xs">
            <p className="font-bold text-red-800">⚠️ Briefing Error</p>
            <p className="text-red-700 text-[11px]">{briefingError}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReadAloud}
                className="bg-red-600 text-white font-semibold px-3.5 py-2 rounded-lg text-xs hover:bg-red-700 min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {t('btn_retry')}
              </button>
              <button
                type="button"
                onClick={() => setBriefingError(null)}
                aria-label="Dismiss briefing error"
                className="bg-white text-slate-700 border border-slate-300 font-semibold px-3.5 py-2 rounded-lg text-xs hover:bg-slate-50 min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Follow-ups Content: Loading / Error / Empty / List */}
        {loadingFollowups && (
          <div className="py-6 text-center space-y-2 text-slate-500 text-xs">
            <div className="inline-block w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            <p>{t('loading_followups')}</p>
          </div>
        )}

        {followupsError && (
          <div role="alert" aria-live="assertive" className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-2 text-xs">
            <p className="font-bold text-red-800">⚠️ {t('error_load_title')}</p>
            <p className="text-red-700 text-[11px]">{followupsError}</p>
            <button
              type="button"
              onClick={loadFollowups}
              className="bg-red-600 text-white font-semibold px-4 py-2 rounded-lg text-xs hover:bg-red-700 min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              {t('btn_retry')}
            </button>
          </div>
        )}

        {/* Action Error Notification */}
        {followupActionError && (
          <div role="alert" aria-live="assertive" className="p-2.5 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 flex items-center justify-between gap-2 shadow-xs">
            <span>⚠️ {followupActionError}</span>
            <button
              type="button"
              onClick={() => setFollowupActionError(null)}
              aria-label="Dismiss follow-up error"
              className="text-red-700 font-bold hover:underline min-h-[44px] px-2 flex items-center justify-center"
            >
              Dismiss
            </button>
          </div>
        )}

        {!loadingFollowups && !followupsError && followups.length === 0 && (
          <div className="py-4 text-center text-slate-500 text-xs bg-slate-50 rounded-xl p-3">
            {t('empty_followups')}
          </div>
        )}

        {!loadingFollowups && !followupsError && followups.length > 0 && (
          <ul className="space-y-2.5">
            {followups.map((task) => (
              <li
                key={task.id}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 hover:bg-slate-100/80 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {task.beneficiary_name}
                    </p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider flex-shrink-0 ${
                        task.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {task.status === 'completed' ? 'Completed ✅' : 'Pending ⏳'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">
                    {task.reason}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {t('due_today')}: <strong>{task.due_date}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {task.status !== 'completed' ? (
                    <button
                      type="button"
                      onClick={() => handleMarkCompleted(task.id)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && completingFollowupId !== null) {
                          e.preventDefault();
                        }
                      }}
                      disabled={completingFollowupId !== null}
                      aria-label={`Mark follow-up for ${task.beneficiary_name} completed`}
                      className="text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-3 py-2 rounded-lg min-h-[44px] transition-colors shadow-xs flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      title="Mark this follow-up completed"
                    >
                      {completingFollowupId === task.id ? (
                        <>
                          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>✓ Complete</span>
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg min-h-[44px] flex items-center">
                      Done
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(`/beneficiary/${task.beneficiary_id}`)}
                    aria-label={`View beneficiary history for ${task.beneficiary_name}`}
                    className="text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-lg min-h-[44px] flex items-center transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    {t('view')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Recent Beneficiaries Section */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">
              {t('recent_beneficiaries')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {t('beneficiaries_subtitle')}
            </p>
          </div>
          {!loadingBeneficiaries && !beneficiariesError && (
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
              {beneficiaries.length}
            </span>
          )}
        </div>

        {/* Beneficiaries Content: Loading / Error / Empty / List */}
        {loadingBeneficiaries && (
          <div className="py-6 text-center space-y-2 text-slate-500 text-xs">
            <div className="inline-block w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            <p>{t('loading_beneficiaries')}</p>
          </div>
        )}

        {beneficiariesError && (
          <div role="alert" aria-live="assertive" className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-2 text-xs">
            <p className="font-bold text-red-800">⚠️ {t('error_load_title')}</p>
            <p className="text-red-700 text-[11px]">{beneficiariesError}</p>
            <button
              type="button"
              onClick={loadBeneficiaries}
              className="bg-red-600 text-white font-semibold px-4 py-2 rounded-lg text-xs hover:bg-red-700 min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              {t('btn_retry')}
            </button>
          </div>
        )}

        {!loadingBeneficiaries && !beneficiariesError && beneficiaries.length === 0 && (
          <div className="py-4 text-center text-slate-500 text-xs bg-slate-50 rounded-xl p-3">
            {t('empty_beneficiaries')}
          </div>
        )}

        {!loadingBeneficiaries && !beneficiariesError && beneficiaries.length > 0 && (
          <ul className="space-y-2">
            {beneficiaries.map((b) => (
              <li
                key={b.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/beneficiary/${b.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/beneficiary/${b.id}`);
                  }
                }}
                aria-label={`Open profile for ${b.name}, ID ${b.id}`}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between cursor-pointer hover:bg-emerald-50/50 hover:border-emerald-200 min-h-[48px] transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <div className="min-w-0">
                  <div className="flex items-center space-x-2">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {b.name}
                    </p>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {b.id}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {b.village_or_ward} • {b.category}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {t('last_visit')} {b.last_visit_date || 'N/A'}
                  </p>
                </div>

                <span className="text-slate-400 text-sm ml-2">&rarr;</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 6. Route Navigation Test Aids */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
        <p className="font-semibold text-slate-700 mb-1">{t('route_quick_links')}</p>
        <div className="flex flex-wrap gap-2 mt-2">
          <Link to="/record" className="text-emerald-700 underline font-medium">/record</Link>
          <span className="text-slate-300">•</span>
          <Link to="/confirm" className="text-emerald-700 underline font-medium">/confirm</Link>
          <span className="text-slate-300">•</span>
          <Link to="/beneficiary/BEN-101" className="text-emerald-700 underline font-medium">/beneficiary/BEN-101</Link>
          <span className="text-slate-300">•</span>
          <Link to="/voice-test" className="text-emerald-700 font-bold underline">/voice-test 🔬</Link>
        </div>
      </div>
    </div>
  );
}
