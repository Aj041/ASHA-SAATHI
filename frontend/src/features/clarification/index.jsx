import React from 'react';

/**
 * src/features/clarification/index.jsx
 * Isolated module for Backend Clarification Safeguards and Extraction Warnings.
 *
 * PROMPT 2.2 REQUIREMENT:
 * "Show warnings, needs_clarification and clarification_questions if present.
 * Keep this logic in one file (src/features/clarification) because Person 2 plans a server-side change."
 *
 * Rules:
 * - Strictly NO clinical or value diagnostic warnings.
 * - Displays extraction blockers and questions returned by backend.
 * - Provides helpers to evaluate and resolve blockers as fields are reviewed/corrected.
 */

/**
 * Checks whether extraction draft has active clarification blockers
 */
export function hasClarificationBlockers(clarificationQuestions = [], unresolvedFields = []) {
  return clarificationQuestions.length > 0 || unresolvedFields.length > 0;
}

/**
 * Helper to clear an unresolved field blocker when the worker edits/reviews that field
 */
export function clearFieldBlocker(unresolvedFields = [], fieldKey = '') {
  if (!Array.isArray(unresolvedFields) || !fieldKey) return [];
  const lowerKey = fieldKey.toLowerCase();
  return unresolvedFields.filter((item) => {
    const lowerItem = String(item).toLowerCase();
    return !lowerItem.includes(lowerKey);
  });
}

/**
 * ClarificationPanel Component
 * Renders active clarification blockers and extraction warnings.
 */
export default function ClarificationPanel({
  clarificationQuestions = [],
  unresolvedFields = [],
  warnings = [],
  needsClarification = false,
  onFocusField,
}) {
  const hasBlockers =
    needsClarification ||
    clarificationQuestions.length > 0 ||
    unresolvedFields.length > 0;

  if (!hasBlockers && warnings.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {/* 1. Clarification Blockers */}
      {hasBlockers && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3.5 text-xs space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">
              <span>❓</span> Clarification Needed Before Saving:
            </span>
            <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-semibold uppercase tracking-wider">
              Review Required
            </span>
          </div>

          {clarificationQuestions.length > 0 ? (
            <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-900 leading-relaxed">
              {clarificationQuestions.map((q, idx) => (
                <li key={idx} className="font-medium">
                  {q}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-amber-900">
              The extraction identified ambiguous fields ({unresolvedFields.join(', ')}). Please review and verify each marked field.
            </p>
          )}

          <p className="text-[10px] text-amber-800 italic pt-0.5">
            * Tap any affected row below to edit or verify its value and resolve the blocker.
          </p>
        </div>
      )}

      {/* 2. Non-Clinical Extraction Warnings (e.g. Unstated Field Notices) */}
      {warnings.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
          <p className="font-semibold text-slate-700 flex items-center gap-1.5">
            <span>ℹ️</span> Extraction Review Notes:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-600">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
