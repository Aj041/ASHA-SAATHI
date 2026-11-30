import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { extractVisit, saveVisit, getBeneficiaries } from '../api/client';
import { PROPOSED_EXTRACT_RESPONSE } from '../api/contract';
import { useLanguage } from '../hooks/useLanguage';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { READ_BACK_FIELDS, generateReadBackText } from '../config/readBack';
import ClarificationPanel from '../features/clarification';
import { parseBloodPressure, parseWeight, remainingClarifications } from '../features/clarification/blockers';
import { searchBeneficiariesWithFallback } from '../config/nameMatching';
import ErrorMessage from '../components/ErrorMessage';
import { getDraft, saveDraft, clearDraft } from '../utils/draftStorage';

/**
 * Confirm Visit Screen (Route: /confirm)
 *
 * PROMPT 2.3 REQUIREMENTS (Tap-to-Edit Correction):
 * 1. Tapping a field or pencil icon edits it in place, with save and cancel.
 * 2. Edited fields marked "corrected by worker". Reviewing uncertain field clears its uncertain status in UI.
 * 3. Draft architecture: { extracted, edited_values, reviewed_fields } so backend response is never overwritten.
 * 4. Dynamic read-back text rebuilt after each edit from READ_BACK_FIELDS constant.
 *
 * PROMPT 2.4 REQUIREMENTS (Beneficiary Match and Selection):
 * 1. Search using extracted beneficiary name. Show matches with name, village or ward, and last visit date.
 * 2. Worker must select an existing record or tap "Create new beneficiary". Warning if matches exist. Never auto-merge.
 * 3. Read name back (TTS plus visible text) and ask worker to confirm.
 * 4. Handle no matches, search failure (retry), and missing name (worker must type one).
 *
 * PROMPT 2.5 REQUIREMENTS (Confirm and Save):
 * 1. Show corrected values and read-back text. "Read aloud" button speaks with TTS; text always visible.
 * 2. Save only after explicit "Confirm and save" tap. Cancel never saves.
 * 3. Build followups only from confirmed date/instruction per contract. Send original transcript.
 * 4. Data states: draft, saving, confirmed, failed-to-save. On failure keep draft in session, show message, offer retry.
 * 5. On success: show success state with buttons to open beneficiary history and return to dashboard.
 * 6. DO NOT: Save automatically or add fields not in contract.
 */

export default function ConfirmScreen() {
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedLanguage, t } = useLanguage();
  const { speak, cancel: cancelSpeech, isSpeaking } = useSpeechSynthesis();

  // Retrieve payload from navigation state or draftStorage (Prompt 3.3)
  const sessionDraft = useMemo(() => {
    return getDraft();
  }, []);

  const originalTranscript =
    location.state?.originalTranscript ||
    sessionDraft?.originalTranscript ||
    'Visited Sunita Devi today. ANC 3rd visit. Blood pressure 120/80. Gave IFA tablets and scheduled next visit on 5th December.';

  const languageCode = location.state?.language || sessionDraft?.language || selectedLanguage.id;

  // Extraction State
  const [loading, setLoading] = useState(true);
  const [extractionError, setExtractionError] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [extractionMode, setExtractionMode] = useState('demo');
  const [needsClarification, setNeedsClarification] = useState(false);
  const [clarificationQuestions, setClarificationQuestions] = useState([]);
  const [clarificationBlockers, setClarificationBlockers] = useState([]);
  const [warnings, setWarnings] = useState([]);

  // Draft Data Architecture (Prompt 2.3): { extracted, edited_values, reviewed_fields }
  const [extractedData, setExtractedData] = useState({});   // Immutable raw backend response
  const [editedValues, setEditedValues] = useState({});       // { [fieldKey]: workerCorrectedValue }
  const [reviewedFields, setReviewedFields] = useState({});   // { [fieldKey]: true }
  const unresolvedFields = useMemo(
    () => remainingClarifications(clarificationBlockers, editedValues),
    [clarificationBlockers, editedValues],
  );

  const [dataState, setDataState] = useState('draft');
  // React state updates can be batched across multiple clicks in the same event turn.
  const saveLocked = useRef(false);
  const isSaveTerminal = dataState === 'confirmed' || dataState === 'already-saved';
  const [saveError, setSaveError] = useState(null);
  const [isTimeoutError, setIsTimeoutError] = useState(false);
  const [savedResult, setSavedResult] = useState(null);
  const [editingFieldKey, setEditingFieldKey] = useState(null);
  const [editInputValue, setEditInputValue] = useState('');

  // 1. Authoritative Backend Extraction on Mount
  const performExtraction = useCallback(async () => {
    if (saveLocked.current) return;
    setLoading(true);
    setDraftId(null);
    setExtractionError(null);
    setSaveError(null);
    setIsTimeoutError(false);
    setDataState('draft');
    try {
      const response = await extractVisit(originalTranscript, languageCode);
      if (response) {
        setDraftId(response.draft_id || null);
        const demoStatus = response.is_demo_mode !== undefined ? response.is_demo_mode : response.mode === 'demo';
        setIsDemoMode(demoStatus);
        setExtractionMode(response.extraction_source === 'groq' ? 'ai'
          : response.extraction_source === 'deterministic' ? 'demo'
          : response.mode || (demoStatus ? 'demo' : 'ai'));
        setNeedsClarification(Boolean(response.needs_clarification));
        setClarificationQuestions(response.clarification_questions || []);
        setClarificationBlockers(response.unresolved_fields || []);
        setWarnings(response.warnings || []);

        if (response.fields) {
          // Store in extractedData so original response is never overwritten
          setExtractedData(response.fields);

          // Restore edits only for the same transcript and language.
          if (sessionDraft?.originalTranscript === originalTranscript && sessionDraft.language === languageCode &&
              sessionDraft.editedValues && Object.keys(sessionDraft.editedValues).length > 0) {
            setEditedValues(sessionDraft.editedValues);
            setReviewedFields(sessionDraft.reviewedFields || {});
            if (sessionDraft.selectedBeneficiaryId) {
              setSelectedBeneficiaryId(sessionDraft.selectedBeneficiaryId);
            }
            if (sessionDraft.isExplicitNewBeneficiary) {
              setIsExplicitNewBeneficiary(true);
            }
            if (sessionDraft.isBeneficiaryConfirmed) {
              setIsBeneficiaryConfirmed(true);
            }
          } else {
            setEditedValues({});
            setReviewedFields({});
          }
        }
      }
    } catch (err) {
      // Service failure shows a clear message. Never fake a result in real mode.
      setExtractionError(err.message || 'Service unavailable. Could not connect to backend extraction service.');
      setExtractedData({});
      setEditedValues({});
      setReviewedFields({});
    } finally {
      setLoading(false);
    }
  }, [originalTranscript, languageCode, sessionDraft]);

  useEffect(() => {
    performExtraction();
    return () => {
      cancelSpeech();
    };
  }, [performExtraction, cancelSpeech]);

  // Fallback to sample demo flow if requested by worker during service outage
  const handleUseSampleFlow = () => {
    setExtractionError(null);
    setIsDemoMode(true);
    setExtractionMode('demo');
    setDraftId(PROPOSED_EXTRACT_RESPONSE.draft_id);
    setExtractedData(PROPOSED_EXTRACT_RESPONSE.fields);
    setEditedValues({});
    setReviewedFields({});
    setClarificationQuestions([]);
    setClarificationBlockers([]);
    setIsBeneficiaryConfirmed(false);
    setSelectedBeneficiaryId(null);
    setIsExplicitNewBeneficiary(false);
  };

  // 2. Computed Active Fields View Model (Merges extracted + editedValues + reviewedFields)
  const activeFields = useMemo(() => {
    const result = {};
    const allKeys = [
      'beneficiary_name',
      'visit_type',
      'visit_date',
      'blood_pressure',
      'maternal_weight',
      'services_given',
      'next_follow_up_date',
    ];

    allKeys.forEach((key) => {
      const original = extractedData[key] || { value: null, status: 'missing' };
      const hasBeenEdited = Object.prototype.hasOwnProperty.call(editedValues, key);
      const isReviewed = Boolean(reviewedFields[key]);

      if (hasBeenEdited) {
        const val = editedValues[key];
        const isValEmpty = val === null || val === undefined || val === '';
        result[key] = {
          ...original,
          value: isValEmpty ? null : val,
          status: isValEmpty ? 'missing' : 'corrected',
          isCorrected: true,
          isReviewed: true,
          originalValue: original.value,
          originalStatus: original.status,
        };
      } else if (isReviewed && original.status === 'uncertain') {
        result[key] = {
          ...original,
          status: 'stated',
          isReviewed: true,
        };
      } else {
        result[key] = {
          ...original,
          isReviewed,
        };
      }
    });
    return result;
  }, [extractedData, editedValues, reviewedFields]);

  // 3. Dynamic Read-Back Text (Prompt 2.3: Rebuilds after each edit from corrected values)
  const currentReadBackText = useMemo(() => {
    return generateReadBackText(activeFields, selectedLanguage.id);
  }, [activeFields, selectedLanguage.id]);

  // 4. Uncertain Fields Review Gating
  const unreviewedUncertainFields = useMemo(() => {
    return Object.keys(activeFields).filter((k) => {
      const item = activeFields[k];
      return item && item.status === 'uncertain' && !item.isReviewed;
    });
  }, [activeFields]);

  // 4b. Conflicting Transcript Phrases Review Gating (Prompt 5.1)
  const unreviewedConflictFields = useMemo(() => {
    return Object.keys(activeFields).filter((k) => {
      const item = activeFields[k];
      const hasConflicts = Array.isArray(item?.conflicting_phrases) && item.conflicting_phrases.length > 0;
      const isResolved = Boolean(reviewedFields[k] || editedValues[k] !== undefined);
      return hasConflicts && !isResolved;
    });
  }, [activeFields, reviewedFields, editedValues]);

  const handleAcknowledgeConflict = (key) => {
    // Explicit worker review acknowledgment clears conflict blocker
    setReviewedFields((prev) => ({ ...prev, [key]: true }));
  };

  // 5. Tap-to-edit Handlers (Save and Cancel)
  const handleStartEdit = (key, currentValue) => {
    setEditingFieldKey(key);
    setEditInputValue(currentValue || '');
  };

  const handleSaveEdit = (key, value = editInputValue) => {
    const trimmed = value.trim();
    // Record in editedValues without mutating extractedData
    setEditedValues((prev) => ({
      ...prev,
      [key]: trimmed || null,
    }));

    // Mark field as reviewed (clears uncertain blocker)
    setReviewedFields((prev) => ({ ...prev, [key]: true }));

    setEditingFieldKey(null);
  };

  const handleCancelEdit = () => {
    // Prompt 2.3: Cancelling an edit leaves the old value untouched
    setEditingFieldKey(null);
    setEditInputValue('');
  };

  // 6. Beneficiary Matching & Selection State (Prompt 2.4, Prompt 2.9)
  const [matchingBeneficiaries, setMatchingBeneficiaries] = useState([]);
  const [beneficiarySearchLoading, setBeneficiarySearchLoading] = useState(false);
  const [beneficiarySearchError, setBeneficiarySearchError] = useState(null);
  const [searchNote, setSearchNote] = useState(null);
  const [hasSearchedBeneficiary, setHasSearchedBeneficiary] = useState(false);
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState(null);
  const [isExplicitNewBeneficiary, setIsExplicitNewBeneficiary] = useState(false);
  const [isBeneficiaryConfirmed, setIsBeneficiaryConfirmed] = useState(false);
  const [missingNameInput, setMissingNameInput] = useState('');

  const currentBeneficiaryName = activeFields.beneficiary_name?.value;
  const isNameMissing = !currentBeneficiaryName || activeFields.beneficiary_name?.status === 'missing';

  // Selected Beneficiary Object
  const selectedBeneficiary = useMemo(() => {
    if (!selectedBeneficiaryId) return null;
    return matchingBeneficiaries.find((b) => b.id === selectedBeneficiaryId) || null;
  }, [selectedBeneficiaryId, matchingBeneficiaries]);

  // Beneficiary Search Operation (Prompt 2.9: resilient search with postposition stripping and first-name fallback)
  const lookupBeneficiaries = useCallback(async (name) => {
    if (!name || typeof name !== 'string' || !name.trim()) {
      setMatchingBeneficiaries([]);
      setHasSearchedBeneficiary(false);
      setBeneficiarySearchError(null);
      setSearchNote(null);
      setSelectedBeneficiaryId(null);
      setIsExplicitNewBeneficiary(false);
      setIsBeneficiaryConfirmed(false);
      return;
    }

    setBeneficiarySearchLoading(true);
    setBeneficiarySearchError(null);
    setSearchNote(null);

    try {
      const { matches, note } = await searchBeneficiariesWithFallback(name.trim(), getBeneficiaries);
      setMatchingBeneficiaries(matches);
      setSearchNote(note);
      setHasSearchedBeneficiary(true);

      if (matches.length === 0) {
        // No matches found -> Default to creating new beneficiary
        setIsExplicitNewBeneficiary(true);
        setSelectedBeneficiaryId(null);
      } else {
        // Similar records exist -> Worker must explicitly choose! Never choose or merge automatically.
        setIsExplicitNewBeneficiary(false);
        setSelectedBeneficiaryId(null);
      }
    } catch (err) {
      setBeneficiarySearchError(
        err.message || 'Could not connect to beneficiary search service. Please check backend connection.'
      );
      setMatchingBeneficiaries([]);
      setHasSearchedBeneficiary(true);
    } finally {
      setBeneficiarySearchLoading(false);
    }
  }, []);

  // Trigger search on mount and whenever beneficiary name changes
  useEffect(() => {
    if (!loading && !extractionError) {
      if (currentBeneficiaryName && currentBeneficiaryName.trim()) {
        lookupBeneficiaries(currentBeneficiaryName.trim());
      } else {
        setMatchingBeneficiaries([]);
        setHasSearchedBeneficiary(false);
        setBeneficiarySearchError(null);
        setSelectedBeneficiaryId(null);
        setIsExplicitNewBeneficiary(false);
        setIsBeneficiaryConfirmed(false);
      }
    }
  }, [currentBeneficiaryName, loading, extractionError, lookupBeneficiaries]);

  // Spoken Beneficiary Name Read-Back (TTS)
  const handleReadBeneficiaryName = () => {
    if (isSpeaking) {
      cancelSpeech();
      return;
    }
    const name = currentBeneficiaryName || 'Unstated beneficiary';
    let textToSpeak = '';
    if (selectedBeneficiary) {
      textToSpeak = `Beneficiary: ${selectedBeneficiary.name}, record ID ${selectedBeneficiary.id}, ${selectedBeneficiary.village_or_ward || selectedBeneficiary.village}. Please confirm if this is the correct person.`;
    } else if (isExplicitNewBeneficiary) {
      textToSpeak = `Beneficiary: ${name}, new beneficiary profile. Please confirm if this is the correct person.`;
    } else if (matchingBeneficiaries.length > 0) {
      textToSpeak = `Beneficiary: ${name}. Similar records exist in the database. Please select an existing profile or choose to create a new profile, then confirm.`;
    } else {
      textToSpeak = `Beneficiary: ${name}. Please confirm this beneficiary name.`;
    }
    speak(textToSpeak, selectedLanguage.synthesisCode);
  };

  // 7. TTS Read-Back Toggle
  const handleToggleReadAloud = () => {
    if (isSpeaking) {
      cancelSpeech();
    } else {
      speak(currentReadBackText, selectedLanguage.synthesisCode);
    }
  };

  // 8. Cancel & Delete Draft Actions (Prompt 3.3: visible Cancel and Delete controls)
  const handleCancelDraft = () => {
    cancelSpeech();
    navigate('/');
  };

  const handleDeleteDraft = () => {
    const confirmed = window.confirm(
      t('clear_browser_draft_confirm')
    );
    if (confirmed) {
      cancelSpeech();
      clearDraft();
      navigate('/');
    }
  };

  // 9. Confirm & Save Record Action
  const handleConfirmAndSave = async () => {
    if (saveLocked.current || loading || extractionError || beneficiarySearchLoading) return;

    cancelSpeech();

    // Guard 1: Beneficiary name required
    if (isNameMissing) {
      alert('Beneficiary name is missing. Please enter a beneficiary name before confirming.');
      return;
    }

    // Guard 2: Beneficiary search error
    if (beneficiarySearchError) {
      alert('Please resolve the beneficiary lookup error or retry search before saving.');
      return;
    }

    // Guard 3: Duplicate resolution required if matches exist
    if (matchingBeneficiaries.length > 0 && !selectedBeneficiaryId && !isExplicitNewBeneficiary) {
      alert('Similar beneficiaries exist. Please select an existing beneficiary or choose "Create as New Beneficiary Profile" before saving.');
      return;
    }

    // Guard 4: Worker beneficiary identity confirmation
    if (!isBeneficiaryConfirmed) {
      alert('Please verify and confirm the beneficiary identity using the confirmation checkbox below.');
      return;
    }

    // Guard 5: Uncertain fields review
    if (unreviewedUncertainFields.length > 0) {
      alert(`Please review the marked uncertain field (${unreviewedUncertainFields[0]}) before saving.`);
      return;
    }

    // Guard 6: Clarifications review
    if (unresolvedFields.length > 0) {
      alert(`Please resolve clarification items (${unresolvedFields.join(', ')}) before saving.`);
      return;
    }

    // Guard 6b: Conflicting transcript phrases review (Prompt 5.1)
    if (unreviewedConflictFields.length > 0) {
      alert(`Please review the conflicting phrase for ${unreviewedConflictFields.join(', ')} before confirming.`);
      return;
    }

    const isNew = Boolean(isExplicitNewBeneficiary || !selectedBeneficiaryId);
    const existingId = selectedBeneficiaryId ? parseInt(selectedBeneficiaryId, 10) : null;

    const confirmedFields = {};
    Object.keys(activeFields).forEach((k) => {
      confirmedFields[k] = activeFields[k]?.value ?? null;
    });

    // Parse blood pressure into systolic & diastolic
    const bp = parseBloodPressure(confirmedFields.blood_pressure);
    const weightKg = parseWeight(confirmedFields.maternal_weight);

    const servicesList = confirmedFields.services_given
      ? String(confirmedFields.services_given).split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const followupsList = confirmedFields.next_follow_up_date
      ? [
          {
            due_date: confirmedFields.next_follow_up_date,
            reason: confirmedFields.visit_type
              ? `${confirmedFields.visit_type} follow-up`
              : 'Scheduled routine follow-up',
          },
        ]
      : [];

    // Canonical payload matching Person 2's backend schema with draft_id safeguard
    const visitPayload = {
      ...(draftId ? { draft_id: draftId } : {}),
      confirmed: true,
      create_beneficiary: isNew,
      visit: {
        ...(existingId ? { beneficiary_id: existingId } : {}),
        beneficiary_name: confirmedFields.beneficiary_name || 'Beneficiary',
        age: confirmedFields.age ? parseInt(confirmedFields.age, 10) : (selectedBeneficiary?.age || null),
        category:
          confirmedFields.category ||
          selectedBeneficiary?.category ||
          null,
        village: selectedBeneficiary?.village || selectedBeneficiary?.village_or_ward || confirmedFields.village || 'Rampur Village',
        visit_date: confirmedFields.visit_date || new Date().toISOString().split('T')[0],
        language:
          languageCode === 'hi-en'
            ? 'hi-IN'
            : languageCode === 'kn-en'
              ? 'kn-IN'
              : (languageCode || 'en-IN'),
        transcript: originalTranscript,
        observations: {
          systolic_bp: bp?.systolic ?? null,
          diastolic_bp: bp?.diastolic ?? null,
          weight_kg: weightKg,
          temperature_celsius: null,
          pregnancy_month: null,
          vaccination_status: null,
        },
        services: servicesList,
        notes: null,
        followups: followupsList,
        unresolved_fields: unresolvedFields,
      },
    };

    saveLocked.current = true;
    setDataState('saving');
    setSaveError(null);
    try {
      const result = await saveVisit(visitPayload);
      setSavedResult(result);
      setDraftId(null);
      setIsTimeoutError(false);
      clearDraft();
      setDataState('confirmed');
    } catch (err) {
      if (err.errorCode === 'draft_consumed') {
        setDraftId(null);
        setIsTimeoutError(false);
        clearDraft();
        setDataState('already-saved');
        return;
      }
      setDataState('failed-to-save');
      const isTimeout =
        err.name === 'AbortError' ||
        Boolean(err.isTimeout) ||
        Boolean(
          err.message &&
            (err.message.toLowerCase().includes('timeout') ||
             err.message.toLowerCase().includes('timed out') ||
             err.message.toLowerCase().includes('504'))
        );
      setIsTimeoutError(isTimeout);
      setSaveError(
        err.isNetworkError
          ? `${t('server_unreachable')} ${t('save_outcome_unknown')}`
          : isTimeout
            ? t('save_outcome_unknown')
            : (err.message || t('save_unconfirmed'))
      );
      // Keep draft preserved in session storage on failure so it survives reload/retry (Prompt 3.3 & 5.2)
      saveDraft({
        originalTranscript,
        language: languageCode,
        draftId,
        extractedData,
        editedValues,
        reviewedFields,
        selectedBeneficiaryId,
        isExplicitNewBeneficiary,
        isBeneficiaryConfirmed: true,
      });
      saveLocked.current = false;
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Screen reader live region for background saving & confirmation announcements */}
      <div className="sr-only" aria-live="polite">
        {dataState === 'saving'
          ? 'Saving confirmed visit record to database...'
          : dataState === 'confirmed'
          ? 'Visit record successfully confirmed and saved.'
          : dataState === 'already-saved'
          ? t('save_draft_consumed')
          : ''}
      </div>

      {/* 1. Screen Header & Demo Mode Label */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">{t('confirm_title')}</h2>
            {extractionMode === 'ai' || (!isDemoMode && extractionMode !== 'demo') ? (
              <span className="text-[10px] bg-purple-100 text-purple-900 border border-purple-300 font-bold px-2 py-0.5 rounded-full shadow-xs">
                🤖 Groq AI Model (Transcript sent to an external AI service. Use fictional data only.)
              </span>
            ) : (
              <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2 py-0.5 rounded-full shadow-xs">
                ⚙️ Deterministic Rules (Local extraction • Keyless mode • Fictional data only)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider border shadow-2xs ${
                dataState === 'confirmed'
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : dataState === 'saving'
                  ? 'bg-blue-100 text-blue-900 border-blue-300 animate-pulse'
                  : dataState === 'failed-to-save'
                  ? 'bg-red-100 text-red-900 border-red-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {dataState === 'already-saved'
                ? t('save_draft_consumed')
                : dataState === 'confirmed'
                ? '✅ Confirmed & Saved'
                : dataState === 'saving'
                ? '⏳ Saving...'
                : dataState === 'failed-to-save'
                ? `⚠️ ${t('save_unconfirmed')}`
                : '📝 Draft (Reviewing)'}
            </span>
            {dataState === 'draft' && <p className="text-[11px] text-slate-500">{t('confirm_subtitle')}</p>}
          </div>
          {dataState === 'draft' && (
            <p className="text-[11px] text-slate-600 mt-2">
              {t('draft_browser_storage')} {t('draft_server_storage')}
            </p>
          )}
        </div>
        <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
          /confirm
        </span>
      </div>

      {/* Confirmed Success State View (Prompt 2.5) */}
      {dataState === 'confirmed' && savedResult && (
        <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-5 text-xs text-emerald-950 space-y-4 shadow-sm animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xl font-bold shadow-xs">
              ✓
            </div>
            <div>
              <h3 className="text-base font-bold text-emerald-950">Visit Record Confirmed &amp; Saved!</h3>
              <p className="text-xs text-emerald-800">
                Health record committed to local database with worker-verified values.
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-emerald-200 space-y-2 text-xs shadow-xs">
            <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Beneficiary:</span>
              <span className="font-bold text-slate-900 text-sm">
                {savedResult.visit?.beneficiary_name || currentBeneficiaryName}{' '}
                <span className="text-xs text-slate-500 font-normal">(#{savedResult.beneficiary_id})</span>
              </span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Visit Date:</span>
              <span className="font-semibold text-slate-800">{savedResult.visit?.visit_date}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Village:</span>
              <span className="font-semibold text-slate-800">{savedResult.visit?.village || 'Rampur Village'}</span>
            </div>
            <div className="flex justify-between items-center py-1.5">
              <span className="text-slate-500 font-medium">Follow-up Created:</span>
              <span className="font-semibold text-emerald-800">
                {savedResult.followups && savedResult.followups.length > 0
                  ? `Due ${savedResult.followups[0].due_date} (${savedResult.followups[0].reason})`
                  : 'No upcoming follow-up scheduled'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                navigate(`/beneficiary/${savedResult.beneficiary_id}`, {
                  replace: true,
                  state: { savedVisit: savedResult, message: 'Visit record saved successfully.' },
                })
              }
              className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-xs transition-colors"
            >
              <span>👤 View Beneficiary Profile &amp; History →</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/', { replace: true })}
              className="w-full flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold py-3 px-4 rounded-xl text-xs transition-colors"
            >
              <span>🏠 Return to Dashboard (View Today's Follow-ups)</span>
            </button>
          </div>
        </div>
      )}

      {dataState === 'already-saved' && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-3 text-sm text-amber-950">
          <p>{t(selectedBeneficiaryId ? 'save_verify_history' : 'save_verify_dashboard')}</p>
          <button
            type="button"
            onClick={() => navigate(selectedBeneficiaryId ? `/beneficiary/${selectedBeneficiaryId}` : '/', { replace: true })}
            className="w-full bg-amber-800 hover:bg-amber-900 text-white font-bold py-3 px-4 rounded-xl text-xs"
          >
            {t(selectedBeneficiaryId ? 'btn_check_history' : 'btn_return_dashboard')}
          </button>
        </div>
      )}

      {!isSaveTerminal && <>
      {/* 2. Mandatory Human Verification Notice */}
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-950 flex gap-2.5 items-start shadow-sm">
        <span className="text-base leading-none">⚠️</span>
        <div>
          <p className="font-bold">Worker Confirmation Required</p>
          <p className="text-[11px] text-amber-900 mt-0.5 leading-relaxed">
            Worker confirmation required: AI extraction is an initial draft. Always verify values before saving.
          </p>
        </div>
      </div>

      {/* 3. Original Transcript Reference */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
        <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
          <span>Original Spoken Transcript (Authoritative):</span>
          <span className="text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">Verbatim</span>
        </div>
        <p className="text-slate-800 italic bg-white p-2 rounded border border-slate-200 font-sans leading-relaxed">
          "{originalTranscript}"
        </p>
      </div>

      {/* 4. Extraction Error State (Prompt 3.3) */}
      {extractionError && (
        <div className="space-y-3">
          <ErrorMessage
            title="Extraction Service Unavailable"
            message={extractionError}
            onRetry={performExtraction}
            retryLabel="🔄 Retry Extraction"
            onFallback={() => navigate('/record', { state: { originalTranscript } })}
            fallbackLabel="✏️ Edit / Type Transcript"
            isServerDown={
              extractionError.toLowerCase().includes('unavailable') ||
              extractionError.toLowerCase().includes('connect')
            }
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleUseSampleFlow}
              className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-semibold px-3 py-1.5 rounded-lg text-xs"
            >
              🧪 Use Sample Flow (Demo Mode)
            </button>
          </div>
        </div>
      )}

      {/* 5. Isolated Clarification Panel */}
      {!extractionError && (
        <ClarificationPanel
          clarificationQuestions={clarificationQuestions}
          unresolvedFields={unresolvedFields}
          warnings={warnings}
          needsClarification={needsClarification}
        />
      )}

      {/* 6. Uncertain Field Review Blocker Alert */}
      {!extractionError && unreviewedUncertainFields.length > 0 && (
        <div className="bg-amber-100 border-2 border-amber-400 rounded-xl p-3 text-xs text-amber-950 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">⚠️</span>
            <div>
              <p className="font-bold">Review Required for Uncertain Field</p>
              <p className="text-[11px] text-amber-900 mt-0.5">
                The field <strong className="underline">{unreviewedUncertainFields.join(', ')}</strong> is marked uncertain. Please tap and verify it below before saving.
              </p>
            </div>
          </div>
          <span className="text-[10px] bg-amber-300 text-amber-950 font-bold px-2 py-1 rounded uppercase tracking-wider shrink-0">
            Action Required
          </span>
        </div>
      )}

      {/* 7. Beneficiary Match, Selection & Worker Confirmation (Prompt 2.4) */}
      {!extractionError && !loading && (
        <div className="bg-white border-2 border-indigo-200 rounded-2xl p-4 text-xs space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-950 flex items-center gap-2 text-sm">
              <span>👥</span> Beneficiary Match & Selection
            </span>
            <span className="text-[10px] bg-indigo-100 text-indigo-900 border border-indigo-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
              Prompt 2.4
            </span>
          </div>

          {/* 7a. Missing Name Handling */}
          {isNameMissing && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3.5 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-950 flex items-center gap-1.5">
                  <span>⚠️</span> Beneficiary Name Missing
                </span>
                <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-bold uppercase">
                  Action Required
                </span>
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                Beneficiary name was not mentioned in the audio transcript. Please type a name to search existing database records or create a new profile:
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <label htmlFor="missing-name-input" className="sr-only">
                  Beneficiary Name
                </label>
                <input
                  id="missing-name-input"
                  type="text"
                  value={missingNameInput}
                  onChange={(e) => setMissingNameInput(e.target.value)}
                  placeholder="Type beneficiary name (e.g. Sunita Devi)..."
                  className="flex-1 p-2.5 min-h-[44px] text-xs border border-amber-400 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-amber-500 font-sans"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (missingNameInput.trim()) {
                      handleSaveEdit('beneficiary_name', missingNameInput.trim());
                      setMissingNameInput('');
                    }
                  }}
                  disabled={!missingNameInput.trim()}
                  className="px-4 py-2 min-h-[44px] bg-amber-800 hover:bg-amber-900 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-colors shadow-xs flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-amber-600"
                >
                  Set Name &amp; Search
                </button>
              </div>
            </div>
          )}

          {/* 7b. Beneficiary Search Loading State */}
          {beneficiarySearchLoading && (
            <div className="p-3 bg-indigo-50/60 rounded-xl flex items-center gap-2.5 text-indigo-900 text-xs">
              <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span>Searching database for matching beneficiaries with name &ldquo;<strong>{currentBeneficiaryName}</strong>&rdquo;...</span>
            </div>
          )}

          {/* 7c. Beneficiary Search Failure & Retry State */}
          {beneficiarySearchError && (
            <div role="alert" aria-live="assertive" className="bg-red-50 border-2 border-red-300 rounded-xl p-3.5 text-xs text-red-900 space-y-2 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <span>❌</span> Beneficiary Lookup Failed
                </span>
                <span className="text-[10px] bg-red-200 text-red-900 px-2 py-0.5 rounded font-bold">
                  Service Error
                </span>
              </div>
              <p className="text-[11px] text-red-700 leading-relaxed">{beneficiarySearchError}</p>
              <button
                type="button"
                onClick={() => lookupBeneficiaries(currentBeneficiaryName)}
                className="px-4 py-2 min-h-[44px] bg-red-700 hover:bg-red-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                🔄 Retry Beneficiary Search
              </button>
            </div>
          )}

          {/* 7d. Similar Records Found - Worker Choice (Select Existing vs Create New) */}
          {!beneficiarySearchLoading && !beneficiarySearchError && matchingBeneficiaries.length > 0 && (
            <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                  <span>⚠️</span> Similar Records Exist in Database
                </span>
                <span className="text-[10px] bg-amber-200 text-amber-950 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                  Worker Selection Required
                </span>
              </div>
              {searchNote && (
                <div className="text-[11px] bg-blue-100/80 border border-blue-300 text-blue-900 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold">
                  <span>🔍</span>
                  <span>{searchNote}</span>
                </div>
              )}
              <p className="text-[11px] text-indigo-900 leading-relaxed">
                Found {matchingBeneficiaries.length} matching profile(s). Select an existing person or explicitly choose &ldquo;Create as New Beneficiary Profile&rdquo;. Records are never merged automatically.
              </p>

              <div className="space-y-2 pt-1">
                {matchingBeneficiaries.map((b) => (
                  <label
                    key={b.id}
                    className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer min-h-[48px] transition-all focus-within:ring-2 focus-within:ring-indigo-500 ${
                      selectedBeneficiaryId === b.id
                        ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                        : 'bg-white text-slate-800 border-indigo-200 hover:bg-indigo-100/70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="beneficiary_selection"
                        checked={selectedBeneficiaryId === b.id}
                        onChange={() => {
                          setSelectedBeneficiaryId(b.id);
                          setIsExplicitNewBeneficiary(false);
                          setIsBeneficiaryConfirmed(false);
                        }}
                        className="accent-indigo-600 w-5 h-5 cursor-pointer"
                      />
                      <div>
                        <p className="font-bold text-xs">{b.name} <span className={selectedBeneficiaryId === b.id ? 'text-indigo-200' : 'text-slate-500'}>(#{b.id})</span></p>
                        <p className={`text-[10px] mt-0.5 ${selectedBeneficiaryId === b.id ? 'text-indigo-100' : 'text-slate-500'}`}>
                          Village: {b.village_or_ward || b.village} • Last visit: {b.last_visit_date || 'None recorded'}
                        </p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                      selectedBeneficiaryId === b.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}>
                      Use Existing
                    </span>
                  </label>
                ))}

                {/* Explicit Option: Create New Beneficiary */}
                <label
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer min-h-[48px] transition-all focus-within:ring-2 focus-within:ring-indigo-500 ${
                    isExplicitNewBeneficiary
                      ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                      : 'bg-white text-slate-800 border-indigo-200 hover:bg-indigo-100/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="beneficiary_selection"
                      checked={isExplicitNewBeneficiary}
                      onChange={() => {
                        setIsExplicitNewBeneficiary(true);
                        setSelectedBeneficiaryId(null);
                        setIsBeneficiaryConfirmed(false);
                      }}
                      className="accent-indigo-600 w-5 h-5 cursor-pointer"
                    />
                    <div>
                      <p className="font-bold text-xs">➕ Create as New Beneficiary Profile</p>
                      <p className={`text-[10px] mt-0.5 ${isExplicitNewBeneficiary ? 'text-indigo-100' : 'text-slate-500'}`}>
                        Do not link to any existing record; register a fresh profile for &ldquo;{currentBeneficiaryName}&rdquo;
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                    isExplicitNewBeneficiary ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}>
                    New Record
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* 7e. No Matches Found State */}
          {!beneficiarySearchLoading && !beneficiarySearchError && hasSearchedBeneficiary && matchingBeneficiaries.length === 0 && currentBeneficiaryName && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs space-y-1 shadow-xs">
              <div className="flex items-center justify-between text-emerald-950 font-bold">
                <span className="flex items-center gap-1.5">
                  <span>✓</span> No Prior Records Found
                </span>
                <span className="text-[10px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                  New Beneficiary
                </span>
              </div>
              <p className="text-[11px] text-emerald-900">
                No existing database records match &ldquo;<strong>{currentBeneficiaryName}</strong>&rdquo;. This visit will register a new beneficiary upon saving.
              </p>
            </div>
          )}

          {/* 7f. Read-Back & Worker Confirmation (Visible + TTS Audio) */}
          {!isNameMissing && !beneficiarySearchLoading && (selectedBeneficiaryId || isExplicitNewBeneficiary || matchingBeneficiaries.length === 0) && (
            <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-950 text-[11px] uppercase tracking-wider">
                  Beneficiary Identity Confirmation
                </span>
                <button
                  type="button"
                  onClick={handleReadBeneficiaryName}
                  aria-label="Read beneficiary identity details aloud"
                  className="flex items-center gap-1 text-[11px] bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-2 rounded-xl transition-colors shadow-xs min-h-[44px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <span>{isSpeaking ? '⏹️ Stop' : '🔊 Read Name Aloud'}</span>
                </button>
              </div>

              <div className="bg-white p-2.5 rounded-lg border border-indigo-200 text-xs text-slate-800 space-y-0.5">
                <p>
                  <span className="font-semibold text-slate-600">Beneficiary:</span>{' '}
                  <strong className="text-slate-900">{selectedBeneficiary ? selectedBeneficiary.name : currentBeneficiaryName}</strong>
                </p>
                <p className="text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-600">Resolution:</span>{' '}
                  {selectedBeneficiary
                    ? `Linked to existing profile #${selectedBeneficiary.id} (${selectedBeneficiary.village_or_ward || selectedBeneficiary.village})`
                    : 'Registering as a new beneficiary profile in database'}
                </p>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer pt-1 min-h-[44px] p-2 rounded-lg hover:bg-indigo-100/50 transition-colors">
                <input
                  type="checkbox"
                  checked={isBeneficiaryConfirmed}
                  onChange={(e) => setIsBeneficiaryConfirmed(e.target.checked)}
                  className="w-5 h-5 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-500 mt-0.5 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-indigo-950 leading-relaxed select-none">
                  Worker Confirmation: I confirm that this visit record belongs to {selectedBeneficiary ? `${selectedBeneficiary.name} (#${selectedBeneficiary.id})` : `${currentBeneficiaryName} (New Profile)`}.
                </span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* 8. Extracted Fields Card with Status Badges and Tap-to-Edit */}
      {!extractionError && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              {t('proposed_fields')} (Tap Row to Correct)
            </h3>
            <span className="text-[10px] text-slate-500 font-medium">Tap to edit</span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500 space-y-2">
              <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Extracting structured visit draft from transcript...</p>
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {/* Beneficiary Name */}
              <FieldRow
                fieldKey="beneficiary_name"
                label="Beneficiary Name"
                fieldData={activeFields.beneficiary_name}
                inputType="text"
                placeholder="e.g. Sunita Devi"
                isEditing={editingFieldKey === 'beneficiary_name'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.beneficiary_name || editedValues.beneficiary_name !== undefined)}
              />

              {/* Visit Type */}
              <FieldRow
                fieldKey="visit_type"
                label="Visit Type"
                fieldData={activeFields.visit_type}
                inputType="text"
                placeholder="e.g. ANC (Pregnant), PNC, Immunization"
                isEditing={editingFieldKey === 'visit_type'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.visit_type || editedValues.visit_type !== undefined)}
              />

              {/* Visit Date (Date input) */}
              <FieldRow
                fieldKey="visit_date"
                label="Visit Date"
                fieldData={activeFields.visit_date}
                inputType="date"
                placeholder="YYYY-MM-DD"
                isEditing={editingFieldKey === 'visit_date'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.visit_date || editedValues.visit_date !== undefined)}
              />

              {/* Blood Pressure */}
              <FieldRow
                fieldKey="blood_pressure"
                label="Blood Pressure (BP)"
                fieldData={activeFields.blood_pressure}
                inputType="text"
                placeholder="e.g. 120/80"
                isEditing={editingFieldKey === 'blood_pressure'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.blood_pressure || editedValues.blood_pressure !== undefined)}
              />

              {/* Maternal Weight */}
              <FieldRow
                fieldKey="maternal_weight"
                label="Maternal Weight"
                fieldData={activeFields.maternal_weight}
                inputType="text"
                placeholder="e.g. 54 kg"
                isEditing={editingFieldKey === 'maternal_weight'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.maternal_weight || editedValues.maternal_weight !== undefined)}
              />

              {/* Services Given */}
              <FieldRow
                fieldKey="services_given"
                label="Services & Supplies"
                fieldData={activeFields.services_given}
                inputType="text"
                placeholder="e.g. IFA tablets, Nutrition counselling"
                isEditing={editingFieldKey === 'services_given'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.services_given || editedValues.services_given !== undefined)}
              />

              {/* Next Follow-up Date (Date input) */}
              <FieldRow
                fieldKey="next_follow_up_date"
                label="Next Follow-up Date"
                fieldData={activeFields.next_follow_up_date}
                inputType="date"
                placeholder="YYYY-MM-DD"
                isEditing={editingFieldKey === 'next_follow_up_date'}
                editValue={editInputValue}
                onStartEdit={handleStartEdit}
                onChangeEdit={setEditInputValue}
                onSaveEdit={handleSaveEdit}
                onCancelEdit={handleCancelEdit}
                onAcknowledgeConflict={handleAcknowledgeConflict}
                isConflictResolved={Boolean(reviewedFields.next_follow_up_date || editedValues.next_follow_up_date !== undefined)}
              />
            </div>
          )}

          {/* 9. Spoken Read-Back Section (Regenerates after each edit) */}
          <div className="mt-4 pt-3 border-t border-slate-100 bg-emerald-50/60 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <span>🔊</span> Spoken Confirmation Read-Back:
              </span>
              <button
                type="button"
                onClick={handleToggleReadAloud}
                aria-label={isSpeaking ? 'Stop speaking read-back text' : 'Read confirmation summary aloud'}
                className={`text-xs px-3.5 py-2 rounded-xl font-semibold shadow-sm transition-colors min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                  isSpeaking
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-emerald-700 text-white hover:bg-emerald-800'
                }`}
              >
                {isSpeaking ? '⏹️ Stop Speaking' : '🔊 Read Aloud'}
              </button>
            </div>
            <p className="text-[11px] text-slate-700 italic bg-white p-3 rounded-xl border border-emerald-200 leading-relaxed font-sans">
              &ldquo;{currentReadBackText}&rdquo;
            </p>
            <p className="text-[10px] text-slate-500">
              * Read-back regenerates automatically whenever you correct any measurement or field.
            </p>
          </div>

          {/* 9b. Save Failure Card with Preserved Draft (Prompt 2.5, Prompt 3.3, Prompt 5.3) */}
          {dataState === 'failed-to-save' && (
            <div className="space-y-2 animate-fadeIn">
              <ErrorMessage
                title={t('save_unconfirmed')}
                message={saveError || t('save_outcome_unknown')}
                onRetry={handleConfirmAndSave}
                retryLabel="🔄 Retry Save"
                isServerDown={
                  Boolean(saveError) &&
                  (saveError.toLowerCase().includes('unavailable') ||
                   saveError.toLowerCase().includes('connect') ||
                   saveError.toLowerCase().includes('network'))
                }
              />
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <span>💾</span> {t('browser_draft_label')}
                </p>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  {t('draft_browser_storage')} {t('draft_server_storage')}
                </p>
              </div>

              {/* Timeout Outcome Unknown Warning & History Check (Prompt 5.2) */}
              {isTimeoutError && (
                <div className="p-3.5 bg-amber-100/80 border-2 border-amber-500 rounded-xl space-y-2 text-xs animate-fadeIn">
                  <p className="font-bold text-amber-950 flex items-center gap-1.5">
                    <span>⚠️</span> Outcome Unknown (Save Request Timed Out)
                  </p>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    The server did not respond in time. The visit may or may not have been committed to the database.
                    Please check Beneficiary History before retrying to prevent duplicate visits.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(selectedBeneficiaryId ? `/beneficiary/${selectedBeneficiaryId}` : '/')}
                    className="w-full bg-amber-800 hover:bg-amber-900 text-white font-bold py-2.5 px-3 rounded-xl text-xs transition-colors shadow-xs min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-amber-600"
                  >
                    📋 Check Beneficiary History First
                  </button>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={performExtraction}
                  className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-xs min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                  title="Requests a fresh draft session from backend"
                >
                  🔄 Re-extract Fresh Draft
                </button>
              </div>
            </div>
          )}

          {/* 10. Action Buttons (Prompt 2.5 & 3.3: Gated by review, beneficiary selection, visible Cancel & Delete) */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleConfirmAndSave}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && dataState === 'saving') {
                  e.preventDefault();
                }
              }}
              disabled={
                loading ||
                dataState === 'saving' ||
                isNameMissing ||
                beneficiarySearchLoading ||
                Boolean(beneficiarySearchError) ||
                (matchingBeneficiaries.length > 0 && !selectedBeneficiaryId && !isExplicitNewBeneficiary) ||
                !isBeneficiaryConfirmed ||
                unreviewedUncertainFields.length > 0 ||
                unresolvedFields.length > 0 ||
                unreviewedConflictFields.length > 0
              }
              className={`w-full flex items-center justify-center font-bold py-3.5 px-4 rounded-xl text-xs min-h-[48px] shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-1 ${
                dataState === 'saving'
                  ? 'bg-blue-600 text-white cursor-wait opacity-80'
                  : dataState === 'failed-to-save'
                  ? 'bg-red-700 hover:bg-red-800 text-white cursor-pointer'
                  : isNameMissing
                  ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                  : beneficiarySearchError
                  ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                  : matchingBeneficiaries.length > 0 && !selectedBeneficiaryId && !isExplicitNewBeneficiary
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                  : !isBeneficiaryConfirmed
                  ? 'bg-indigo-700 hover:bg-indigo-800 text-white cursor-pointer'
                  : unreviewedUncertainFields.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                  : unreviewedConflictFields.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              {dataState === 'saving'
                ? '⏳ Saving Confirmed Visit Record to Database...'
                : dataState === 'failed-to-save'
                ? '🔄 Retry Save Record'
                : isNameMissing
                ? '⚠️ Enter Beneficiary Name Above Before Saving'
                : beneficiarySearchError
                ? '❌ Resolve Beneficiary Search Error Before Saving'
                : matchingBeneficiaries.length > 0 && !selectedBeneficiaryId && !isExplicitNewBeneficiary
                ? '👥 Select Existing Beneficiary or Create New Above'
                : !isBeneficiaryConfirmed
                ? '☑️ Confirm Beneficiary Identity Above Before Saving'
                : unreviewedUncertainFields.length > 0
                ? `⚠️ Review Uncertain Field (${unreviewedUncertainFields[0]}) Before Saving`
                : unreviewedConflictFields.length > 0
                ? `⚠️ Review Conflicting Field (${unreviewedConflictFields[0]}) Before Saving`
                : t('btn_confirm_save')}
            </button>

            {/* Cancel & Delete Draft Controls (Prompt 3.3) */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCancelDraft}
                disabled={dataState === 'saving'}
                className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2.5 px-3 rounded-xl text-xs transition-colors disabled:opacity-40 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Cancel (Keep Draft)
              </button>
              <button
                type="button"
                onClick={handleDeleteDraft}
                disabled={dataState === 'saving'}
                aria-label={t('clear_browser_draft')}
                className="flex-1 flex items-center justify-center bg-white hover:bg-red-50 text-red-700 border border-red-300 font-medium py-2.5 px-3 rounded-xl text-xs transition-colors disabled:opacity-40 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-red-400"
                title={t('clear_browser_draft')}
              >
                🗑️ {t('clear_browser_draft')}
              </button>
            </div>
          </div>
        </div>
      )}
      </>}
    </div>
  );
}

/**
 * FieldRow Component with Inline Tap-to-Edit & Additive Evidence Display
 * PROMPT 2.3 & PROMPT 5.1 REQUIREMENTS:
 * - Marked "corrected by worker" when edited.
 * - Reviewing an uncertain field clears its uncertain status in UI state.
 * - Missing values are shown as 'Not stated'; never 0 or a fabricated guess.
 * - Additive evidence: shows supporting phrase & rule/groq source when present; unchanged when absent.
 * - Conflicting phrases alert: blocks confirm step until worker reviews or acknowledges.
 * - Zero confidence numbers or scores.
 */
function evidenceSourceLabel(source) {
  if (source === 'groq' || source === 'ai') return 'Groq AI';
  if (source === 'deterministic' || source === 'rule') return 'Deterministic rules';
  return null;
}

export function FieldRow({
  fieldKey,
  label,
  fieldData,
  inputType = 'text',
  placeholder = '',
  isEditing,
  editValue,
  onStartEdit,
  onChangeEdit,
  onSaveEdit,
  onCancelEdit,
  onAcknowledgeConflict,
  isConflictResolved = false,
}) {
  const [showEvidenceDetails, setShowEvidenceDetails] = useState(false);
  const value = fieldData?.value;
  const status = fieldData?.status || (value ? 'stated' : 'missing');
  const isCorrected = fieldData?.isCorrected || status === 'corrected';
  const isMissing = status === 'missing' || value === null || value === undefined || value === '';
  const isUncertain = status === 'uncertain';
  const originalValue = fieldData?.originalValue;
  const evidence = fieldData?.evidence;
  const evidenceEntries = fieldData?.evidence_entries || (evidence ? [{ quote: evidence, source: fieldData?.source }] : []);
  const conflictingPhrases = Array.isArray(fieldData?.conflicting_phrases) ? fieldData.conflicting_phrases : [];
  const hasConflicts = conflictingPhrases.length > 0;

  if (isEditing) {
    return (
      <div className="p-3.5 bg-emerald-50 border-2 border-emerald-400 rounded-xl space-y-2.5 animate-fadeIn">
        <div className="flex items-center justify-between">
          <label htmlFor={`field-input-${fieldKey}`} className="text-xs font-bold text-emerald-950">
            {label}:
          </label>
          <span className="text-[10px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
            Editing
          </span>
        </div>
        <input
          id={`field-input-${fieldKey}`}
          type={inputType}
          value={editValue}
          onChange={(e) => onChangeEdit(e.target.value)}
          placeholder={placeholder || `Enter ${label.toLowerCase()}...`}
          aria-label={`Edit ${label}`}
          autoFocus
          className="w-full text-xs p-3 min-h-[44px] border border-emerald-400 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 font-sans shadow-xs"
        />
        {evidence && (
          <p className="text-[10px] text-slate-600 italic bg-white/90 p-2 rounded-lg border border-emerald-200">
            Supporting transcript evidence: &ldquo;{evidence}&rdquo;
          </p>
        )}
        <div className="flex gap-2 justify-end pt-1">
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-4 py-2 min-h-[44px] text-xs bg-slate-200 hover:bg-slate-300 rounded-xl text-slate-700 font-medium transition-colors flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSaveEdit(fieldKey)}
            className="px-4 py-2 min-h-[44px] text-xs bg-emerald-700 hover:bg-emerald-800 rounded-xl text-white font-bold transition-colors shadow-xs flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            Update Field
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`p-3 rounded-xl transition-colors border space-y-2 ${
        isCorrected
          ? 'bg-blue-50/70 border-blue-200'
          : hasConflicts && !isConflictResolved
          ? 'bg-amber-50/90 border-amber-400 shadow-2xs'
          : isUncertain
          ? 'bg-amber-50/80 border-amber-300'
          : 'bg-slate-50 hover:bg-slate-100 border-transparent'
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onStartEdit(fieldKey, value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onStartEdit(fieldKey, value);
          }
        }}
        aria-label={`${label}: ${isMissing ? 'Not stated' : value}. Tap to edit.`}
        className="flex justify-between items-center cursor-pointer group min-h-[44px] focus:outline-none focus:ring-2 focus:ring-emerald-600 rounded-lg p-1 -m-1"
        title="Tap or press Enter to review/edit this field"
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-slate-700 font-semibold">{label}:</span>
          <span className="opacity-0 group-hover:opacity-100 group-focus:opacity-100 text-slate-400 text-xs transition-opacity">
            ✏️
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 text-right min-w-0">
          <div>
            {isMissing ? (
              <span className="italic text-slate-400 text-[11px] bg-slate-200/60 px-2 py-0.5 rounded">
                Not stated
              </span>
            ) : (
              <span className="font-semibold text-slate-800 text-xs break-words">
                {value}
              </span>
            )}

            {isCorrected && originalValue !== undefined && originalValue !== value && (
              <p className="text-[10px] text-slate-400 italic">
                Original: {originalValue || 'Not stated'}
              </p>
            )}
          </div>

          {/* Status Badge */}
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider shrink-0 ${
              isCorrected
                ? 'bg-blue-100 text-blue-900 border border-blue-300'
                : hasConflicts && !isConflictResolved
                ? 'bg-amber-200 text-amber-950 border border-amber-400'
                : status === 'stated'
                ? 'bg-emerald-100 text-emerald-800'
                : status === 'uncertain'
                ? 'bg-amber-200 text-amber-900 border border-amber-400'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {isCorrected
              ? '✏️ Corrected by worker'
              : hasConflicts && !isConflictResolved
              ? '⚠️ Conflict'
              : status === 'stated'
              ? (evidence ? 'Extracted, please verify' : 'stated')
              : status === 'uncertain'
              ? '⚠️ uncertain'
              : status}
          </span>
        </div>
      </div>

      {/* Additive Evidence Snippet (Prompt 5.1: quoted phrase & rule/groq source) */}
      {evidenceEntries.map(({ quote, source }, index) => (
        <div key={JSON.stringify([quote, source])} className="pt-1.5 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-1 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] text-slate-500 font-medium">Evidence:</span>
            <span className="italic text-slate-700 bg-white/90 border border-slate-200 rounded px-1.5 py-0.5 text-[10px] truncate max-w-[220px]">
              &ldquo;{quote}&rdquo;
            </span>
            {isCorrected && (
              <span className="text-[9px] text-slate-400 italic">
                (original extraction)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {evidenceSourceLabel(source) && (
              <span className="text-[9px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                {evidenceSourceLabel(source)}
              </span>
            )}
            {index === 0 && <button
              type="button"
              onClick={() => setShowEvidenceDetails((prev) => !prev)}
              aria-label={`Toggle evidence info for ${label}`}
              className="text-[11px] text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded hover:bg-slate-200/60 min-h-[36px] flex items-center"
              title="Toggle full evidence quote"
            >
              ℹ️
            </button>}
          </div>
        </div>
      ))}

      {/* Expanded Evidence Details Card */}
      {showEvidenceDetails && evidence && (
        <div className="p-2.5 bg-white border border-slate-300 rounded-lg text-[11px] space-y-1 text-slate-700 animate-fadeIn">
          <p className="font-semibold text-slate-900">
            Supporting Transcript Snippet:
          </p>
          {evidenceEntries.map(({ quote, source }) => (
            <p key={JSON.stringify([quote, source])} className="italic text-slate-800 bg-slate-50 p-2 rounded border border-slate-200 leading-relaxed">
              &ldquo;{quote}&rdquo; {evidenceSourceLabel(source)}
            </p>
          ))}
        </div>
      )}

      {/* Conflicting Transcript Phrases Warning Card (Prompt 5.1: Blocks confirm step until reviewed) */}
      {hasConflicts && (
        <div className="p-2.5 bg-amber-100/90 border border-amber-300 rounded-xl space-y-1.5 text-xs text-amber-950 animate-fadeIn">
          <div className="flex items-center justify-between">
            <p className="font-bold flex items-center gap-1 text-[11px] text-amber-900">
              <span>⚠️</span> Conflicting Spoken Value Detected:
            </p>
            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-200 text-amber-950">
              {isConflictResolved ? '✓ Reviewed' : 'Review Required'}
            </span>
          </div>
          <ul className="list-disc list-inside text-[11px] text-amber-900 space-y-0.5">
            {conflictingPhrases.map((phrase, idx) => (
              <li key={idx} className="italic">&ldquo;{phrase}&rdquo;</li>
            ))}
          </ul>
          {!isConflictResolved ? (
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => onStartEdit(fieldKey, value)}
                className="flex-1 bg-amber-800 hover:bg-amber-900 text-white font-bold py-1.5 px-2.5 rounded-lg text-[11px] min-h-[38px] flex items-center justify-center transition-colors shadow-2xs"
              >
                ✏️ Correct Value
              </button>
              {onAcknowledgeConflict && (
                <button
                  type="button"
                  onClick={() => onAcknowledgeConflict(fieldKey)}
                  className="flex-1 bg-white hover:bg-amber-50 text-amber-950 border border-amber-400 font-bold py-1.5 px-2.5 rounded-lg text-[11px] min-h-[38px] flex items-center justify-center transition-colors shadow-2xs"
                >
                  ✓ Confirm As Stated
                </button>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-emerald-800 font-bold pt-0.5">
              ✓ Conflict reviewed and acknowledged by worker.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
