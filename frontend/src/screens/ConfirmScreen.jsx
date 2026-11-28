import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { extractVisit, saveVisit, getBeneficiaries } from '../api/client';
import { PROPOSED_EXTRACT_RESPONSE } from '../api/contract';
import { useLanguage } from '../hooks/useLanguage';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { READ_BACK_FIELDS, generateReadBackText } from '../config/readBack';
import ClarificationPanel, { clearFieldBlocker } from '../features/clarification';

/**
 * Confirm Visit Screen (Route: /confirm)
 *
 * PROMPT 2.3 REQUIREMENTS (Tap-to-Edit Correction):
 * 1. Tapping a field or pencil icon edits it in place, with save and cancel. Uses appropriate input types for dates and text.
 * 2. Edited fields are marked "corrected by worker". Reviewing an uncertain field clears its uncertain status in UI state only.
 * 3. Draft architecture: { extracted, edited_values, reviewed_fields } so original backend response is never overwritten.
 * 4. After each edit, rebuilds the read-back text from corrected values dynamically.
 * 5. Read-back fields come from READ_BACK_FIELDS constant (name, visit date, measurements with units, next follow-up date).
 * 6. Missing values are skipped, never read as zero.
 * 7. Cancelling an edit leaves the old value untouched.
 * 8. NO spoken correction or re-recording flows.
 */

export default function ConfirmScreen() {
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedLanguage, t } = useLanguage();
  const { speak, cancel: cancelSpeech, isSpeaking } = useSpeechSynthesis();

  // Retrieve payload from navigation state or sessionStorage
  const sessionDraft = useMemo(() => {
    try {
      const stored = sessionStorage.getItem('asha_saathi_draft_visit');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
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
  const [needsClarification, setNeedsClarification] = useState(false);
  const [clarificationQuestions, setClarificationQuestions] = useState([]);
  const [unresolvedFields, setUnresolvedFields] = useState([]);
  const [warnings, setWarnings] = useState([]);

  // Draft Data Architecture (Prompt 2.3): { extracted, edited_values, reviewed_fields }
  const [extractedData, setExtractedData] = useState({});   // Immutable raw backend response
  const [editedValues, setEditedValues] = useState({});       // { [fieldKey]: workerCorrectedValue }
  const [reviewedFields, setReviewedFields] = useState({});   // { [fieldKey]: true }

  // Screen UI State
  const [dataState, setDataState] = useState('draft'); // 'draft' | 'confirmed' | 'failed-to-save'
  const [saveError, setSaveError] = useState(null);
  const [editingFieldKey, setEditingFieldKey] = useState(null);
  const [editInputValue, setEditInputValue] = useState('');

  // Duplicate Beneficiary Detection State
  const [matchingBeneficiaries, setMatchingBeneficiaries] = useState([]);
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState(null);
  const [isExplicitNewBeneficiary, setIsExplicitNewBeneficiary] = useState(false);

  // 1. Authoritative Backend Extraction on Mount
  const performExtraction = useCallback(async () => {
    setLoading(true);
    setExtractionError(null);
    setSaveError(null);
    try {
      const response = await extractVisit(originalTranscript, languageCode);
      if (response) {
        setDraftId(response.draft_id || null);
        setIsDemoMode(response.is_demo_mode !== undefined ? response.is_demo_mode : response.mode === 'demo');
        setNeedsClarification(Boolean(response.needs_clarification));
        setClarificationQuestions(response.clarification_questions || []);
        setUnresolvedFields(response.unresolved_fields || []);
        setWarnings(response.warnings || []);

        if (response.fields) {
          // Store in extractedData so original response is never overwritten
          setExtractedData(response.fields);

          // Reset edits and reviews on fresh extraction
          setEditedValues({});
          setReviewedFields({});

          // Check for duplicate beneficiaries if name exists
          const beneficiaryName = response.fields.beneficiary_name?.value;
          if (beneficiaryName) {
            try {
              const matches = await getBeneficiaries(beneficiaryName);
              if (Array.isArray(matches) && matches.length > 0) {
                setMatchingBeneficiaries(matches);
              }
            } catch {
              // Non-blocking beneficiary lookup
            }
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
  }, [originalTranscript, languageCode]);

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
    setDraftId(PROPOSED_EXTRACT_RESPONSE.draft_id);
    setExtractedData(PROPOSED_EXTRACT_RESPONSE.fields);
    setEditedValues({});
    setReviewedFields({});
    setClarificationQuestions([]);
    setUnresolvedFields([]);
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

  // 5. Tap-to-edit Handlers (Save and Cancel)
  const handleStartEdit = (key, currentValue) => {
    setEditingFieldKey(key);
    setEditInputValue(currentValue || '');
  };

  const handleSaveEdit = (key) => {
    const trimmed = editInputValue.trim();
    // Record in editedValues without mutating extractedData
    setEditedValues((prev) => ({
      ...prev,
      [key]: trimmed || null,
    }));

    // Mark field as reviewed (clears uncertain blocker)
    setReviewedFields((prev) => ({ ...prev, [key]: true }));

    // Clear resolved blocker from unresolvedFields via isolated feature helper
    setUnresolvedFields((prev) => clearFieldBlocker(prev, key));
    setEditingFieldKey(null);
  };

  const handleCancelEdit = () => {
    // Prompt 2.3: Cancelling an edit leaves the old value untouched
    setEditingFieldKey(null);
    setEditInputValue('');
  };

  // 6. TTS Read-Back Toggle
  const handleToggleReadAloud = () => {
    if (isSpeaking) {
      cancelSpeech();
    } else {
      speak(currentReadBackText, selectedLanguage.synthesisCode);
    }
  };

  // 7. Cancel Draft Action (A cancelled draft is never saved)
  const handleCancelDraft = () => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this visit draft? All extracted information will be discarded and never saved.'
    );
    if (confirmed) {
      cancelSpeech();
      sessionStorage.removeItem('asha_saathi_draft_visit');
      navigate('/record', { replace: true });
    }
  };

  // 8. Confirm & Save Record Action
  const handleConfirmAndSave = async () => {
    cancelSpeech();

    // Guard: Uncertain fields must be reviewed first
    if (unreviewedUncertainFields.length > 0) {
      alert(`Please review the marked uncertain field (${unreviewedUncertainFields[0]}) before saving.`);
      return;
    }

    // Guard: Duplicate resolution required if matches exist
    if (matchingBeneficiaries.length > 0 && !selectedBeneficiaryId && !isExplicitNewBeneficiary) {
      alert('Please select an existing beneficiary or choose "Create as New Beneficiary" before saving.');
      return;
    }

    setDataState('draft');
    setSaveError(null);

    const isNew = !selectedBeneficiaryId;
    const existingId = selectedBeneficiaryId ? parseInt(selectedBeneficiaryId, 10) : null;

    const confirmedFields = {};
    Object.keys(activeFields).forEach((k) => {
      confirmedFields[k] = activeFields[k]?.value ?? null;
    });

    // Parse blood pressure into systolic & diastolic
    let systolicBp = null;
    let diastolicBp = null;
    const bpString = confirmedFields.blood_pressure;
    if (bpString && typeof bpString === 'string') {
      const match = bpString.match(/(\d{2,3})\s*[\/byoverबटा]+\s*(\d{2,3})/i);
      if (match) {
        systolicBp = parseInt(match[1], 10);
        diastolicBp = parseInt(match[2], 10);
      }
    }

    // Parse weight into number
    let weightKg = null;
    const weightString = confirmedFields.maternal_weight;
    if (weightString) {
      const match = String(weightString).match(/(\d+(?:\.\d+)?)/);
      if (match) {
        weightKg = parseFloat(match[1]);
      }
    }

    const servicesList = confirmedFields.services_given
      ? String(confirmedFields.services_given).split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const followupsList = confirmedFields.next_follow_up_date
      ? [{ due_date: confirmedFields.next_follow_up_date, reason: 'Scheduled follow-up' }]
      : [];

    // Canonical payload matching Person 2's backend schema with draft_id safeguard
    const visitPayload = {
      ...(draftId ? { draft_id: draftId } : {}),
      confirmed: true,
      create_beneficiary: isNew,
      visit: {
        ...(existingId ? { beneficiary_id: existingId } : {}),
        beneficiary_name: confirmedFields.beneficiary_name || 'Beneficiary',
        age: confirmedFields.age ? parseInt(confirmedFields.age, 10) : null,
        category: confirmedFields.visit_type?.toLowerCase().includes('anc') ? 'pregnant' : 'other',
        village: confirmedFields.village || 'Rampur Village',
        visit_date: confirmedFields.visit_date || new Date().toISOString().split('T')[0],
        language: languageCode || 'en-IN',
        transcript: originalTranscript,
        observations: {
          systolic_bp: systolicBp,
          diastolic_bp: diastolicBp,
          weight_kg: weightKg,
        },
        services: servicesList,
        notes: null,
        followups: followupsList,
        unresolved_fields: unresolvedFields,
      },
    };

    try {
      const result = await saveVisit(visitPayload);
      setDataState('confirmed');
      sessionStorage.removeItem('asha_saathi_draft_visit');
      const targetId = result.beneficiary_id || result.visit?.beneficiary_id || existingId || 1;
      navigate(`/beneficiary/${targetId}`, {
        state: { savedVisit: result, message: 'Visit record saved successfully.' },
      });
    } catch (err) {
      setDataState('failed-to-save');
      setSaveError(err.message || 'Failed to save visit record. Please retry.');
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* 1. Screen Header & Demo Mode Label */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">{t('confirm_title')}</h2>
            {isDemoMode && (
              <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2 py-0.5 rounded-full shadow-xs">
                DEMO MODE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {t('confirm_subtitle')} • State:{' '}
            <span
              className={`font-semibold ${
                dataState === 'confirmed'
                  ? 'text-emerald-700'
                  : dataState === 'failed-to-save'
                  ? 'text-red-600'
                  : 'text-amber-700'
              }`}
            >
              {dataState}
            </span>
          </p>
        </div>
        <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
          /confirm
        </span>
      </div>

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

      {/* 4. Extraction Error State */}
      {extractionError && (
        <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 text-xs text-red-800 space-y-3 shadow-sm">
          <div className="flex items-start gap-2">
            <span className="text-lg">❌</span>
            <div>
              <p className="font-bold text-sm">Extraction Service Unavailable</p>
              <p className="text-[11px] text-red-700 mt-0.5">{extractionError}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={performExtraction}
              className="bg-red-700 hover:bg-red-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-xs"
            >
              🔄 Retry Extraction
            </button>
            <button
              type="button"
              onClick={() => navigate('/record', { state: { originalTranscript } })}
              className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold px-3 py-1.5 rounded-lg text-xs"
            >
              ✏️ Edit Transcript
            </button>
            <button
              type="button"
              onClick={handleUseSampleFlow}
              className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-semibold px-3 py-1.5 rounded-lg text-xs"
            >
              🧪 Use Sample Flow (Demo)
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

      {/* 7. Duplicate Beneficiary Resolver */}
      {!extractionError && matchingBeneficiaries.length > 0 && (
        <div className="bg-indigo-50 border-2 border-indigo-200 rounded-xl p-3 text-xs space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-900 flex items-center gap-1.5">
              <span>👥</span> Existing Beneficiary Matches Found:
            </span>
            <span className="text-[10px] bg-indigo-200 text-indigo-900 px-2 py-0.5 rounded font-semibold">
              Action Required
            </span>
          </div>
          <p className="text-[11px] text-indigo-800">
            Similar beneficiaries exist in database. Pick the matching person or explicitly register as a new beneficiary:
          </p>
          <div className="space-y-1.5">
            {matchingBeneficiaries.map((b) => (
              <label
                key={b.id}
                className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                  selectedBeneficiaryId === b.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-800 border-indigo-200 hover:bg-indigo-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="beneficiary_match"
                    checked={selectedBeneficiaryId === b.id}
                    onChange={() => {
                      setSelectedBeneficiaryId(b.id);
                      setIsExplicitNewBeneficiary(false);
                    }}
                    className="accent-indigo-600"
                  />
                  <div>
                    <p className="font-semibold">{b.name} (#{b.id})</p>
                    <p className={`text-[10px] ${selectedBeneficiaryId === b.id ? 'text-indigo-100' : 'text-slate-500'}`}>
                      {b.village || b.village_or_ward} • {b.category}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold">Use Existing</span>
              </label>
            ))}

            <label
              className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                isExplicitNewBeneficiary
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-800 border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="beneficiary_match"
                  checked={isExplicitNewBeneficiary}
                  onChange={() => {
                    setIsExplicitNewBeneficiary(true);
                    setSelectedBeneficiaryId(null);
                  }}
                  className="accent-indigo-600"
                />
                <span className="font-semibold">➕ Create as New Beneficiary Profile</span>
              </div>
              <span className="text-[10px] font-bold">New Record</span>
            </label>
          </div>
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
              />
            </div>
          )}

          {/* 9. Spoken Read-Back Section (Regenerates after each edit) */}
          <div className="mt-4 pt-3 border-t border-slate-100 bg-emerald-50/60 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <span>🔊</span> Spoken Confirmation Read-Back:
              </span>
              <button
                type="button"
                onClick={handleToggleReadAloud}
                className={`text-xs px-3 py-1 rounded-lg font-semibold shadow-sm transition-colors ${
                  isSpeaking
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-emerald-700 text-white hover:bg-emerald-800'
                }`}
              >
                {isSpeaking ? '⏹️ Stop Speaking' : '🔊 Read Aloud'}
              </button>
            </div>
            <p className="text-[11px] text-slate-700 italic bg-white p-2.5 rounded-lg border border-emerald-200 leading-relaxed font-sans">
              "{currentReadBackText}"
            </p>
            <p className="text-[10px] text-slate-500">
              * Read-back regenerates automatically whenever you correct any measurement or field.
            </p>
          </div>

          {/* Save Error State with Draft Recovery Action */}
          {dataState === 'failed-to-save' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{saveError}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={performExtraction}
                    className="bg-amber-600 hover:bg-amber-700 text-white px-2 py-1 rounded text-[11px] font-bold shadow-sm"
                    title="Requests a fresh draft session from backend"
                  >
                    🔄 Re-extract Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmAndSave}
                    className="bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded text-[11px] font-bold shadow-sm"
                  >
                    Retry
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 10. Action Buttons (Gated by uncertain fields review) */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleConfirmAndSave}
              disabled={loading || unreviewedUncertainFields.length > 0}
              className={`w-full flex items-center justify-center font-bold py-3 px-4 rounded-xl text-xs min-h-[48px] shadow-sm transition-colors ${
                unreviewedUncertainFields.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              {unreviewedUncertainFields.length > 0
                ? `⚠️ Review Uncertain Field (${unreviewedUncertainFields[0]}) Before Saving`
                : t('btn_confirm_save')}
            </button>

            <button
              type="button"
              onClick={handleCancelDraft}
              className="w-full flex items-center justify-center bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-red-700 font-medium py-2.5 px-4 rounded-xl text-xs transition-colors"
            >
              ❌ Cancel Draft (Discard Record)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * FieldRow Component with Inline Tap-to-Edit
 * PROMPT 2.3 REQUIREMENTS:
 * - Marked "corrected by worker" when edited.
 * - Reviewing an uncertain field clears its uncertain status in UI state.
 * - Missing values are shown as 'Not stated'; never 0 or a fabricated guess.
 * - Cancelling leaves the old value untouched.
 */
function FieldRow({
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
}) {
  const value = fieldData?.value;
  const status = fieldData?.status || (value ? 'stated' : 'missing');
  const isCorrected = fieldData?.isCorrected || status === 'corrected';
  const isMissing = status === 'missing' || value === null || value === undefined || value === '';
  const isUncertain = status === 'uncertain';
  const originalValue = fieldData?.originalValue;

  if (isEditing) {
    return (
      <div className="p-3 bg-emerald-50 border-2 border-emerald-400 rounded-xl space-y-2.5 animate-fadeIn">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-emerald-950">{label}:</label>
          <span className="text-[10px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
            Editing
          </span>
        </div>
        <input
          type={inputType}
          value={editValue}
          onChange={(e) => onChangeEdit(e.target.value)}
          placeholder={placeholder || `Enter ${label.toLowerCase()}...`}
          autoFocus
          className="w-full text-xs p-2.5 border border-emerald-400 rounded-lg bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 font-sans shadow-xs"
        />
        <div className="flex gap-2 justify-end pt-1">
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-3 py-1.5 text-xs bg-slate-200 hover:bg-slate-300 rounded-lg text-slate-700 font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSaveEdit(fieldKey)}
            className="px-3.5 py-1.5 text-xs bg-emerald-700 hover:bg-emerald-800 rounded-lg text-white font-bold transition-colors shadow-xs"
          >
            Update Field
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onStartEdit(fieldKey, value)}
      className={`p-2.5 rounded-lg flex justify-between items-center cursor-pointer transition-colors group border ${
        isCorrected
          ? 'bg-blue-50/70 hover:bg-blue-100/70 border-blue-200'
          : isUncertain
          ? 'bg-amber-50/80 hover:bg-amber-100/80 border-amber-300'
          : 'bg-slate-50 hover:bg-slate-100 border-transparent'
      }`}
      title="Tap to review or edit this field"
    >
      <div className="flex items-center gap-1.5">
        <span className="text-slate-600 font-medium">{label}:</span>
        <span className="opacity-0 group-hover:opacity-100 text-slate-400 text-[10px] transition-opacity">
          ✏️
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="text-right">
          {isMissing ? (
            <span className="italic text-slate-400 text-[11px] bg-slate-200/60 px-2 py-0.5 rounded">
              Not stated
            </span>
          ) : (
            <span className="font-semibold text-slate-800 text-xs">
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
          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
            isCorrected
              ? 'bg-blue-100 text-blue-900 border border-blue-300'
              : status === 'stated'
              ? 'bg-emerald-100 text-emerald-800'
              : status === 'uncertain'
              ? 'bg-amber-200 text-amber-900 border border-amber-400'
              : 'bg-slate-200 text-slate-600'
          }`}
        >
          {isCorrected
            ? '✏️ Corrected by worker'
            : status === 'uncertain'
            ? '⚠️ uncertain'
            : status}
        </span>
      </div>
    </div>
  );
}
