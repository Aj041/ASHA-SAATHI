import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { getBeneficiaryHistory, updateFollowup } from '../api/client';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Beneficiary History Screen (Route: /beneficiary/:id)
 * Connected to GET /api/beneficiaries/:id/history
 *
 * PROMPT 2.6 REQUIREMENTS:
 * 1. GET /api/beneficiaries/{id}/history, visits in date order (newest first).
 * 2. Each with date, type, confirmed fields, and confirmation status.
 * 3. Loading, empty, and error states with Retry option.
 * 4. Data saved earlier must still show after navigating away and back (AC-06).
 */
export default function BeneficiaryScreen() {
  const { id } = useParams();
  const location = useLocation();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [completingFollowupId, setCompletingFollowupId] = useState(null);
  const [followupUpdateError, setFollowupUpdateError] = useState(null);

  const successMessage = location.state?.message;

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBeneficiaryHistory(id);
      setHistoryData(data);
    } catch (err) {
      setError(err.message || 'Unable to load beneficiary history.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      loadHistory();
    }
  }, [id, loadHistory]);

  const beneficiary = historyData?.beneficiary || {};

  // Visits in date order (newest first)
  const visits = useMemo(() => {
    const raw = Array.isArray(historyData?.visits) ? historyData.visits : [];
    return [...raw].sort((a, b) => {
      const dateA = a.visit_date || a.created_at || '';
      const dateB = b.visit_date || b.created_at || '';
      return dateB.localeCompare(dateA);
    });
  }, [historyData]);

  const initials = beneficiary.name
    ? beneficiary.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'B';

  const handleCompleteFollowup = async (followupId) => {
    // Prompt 5.2: Double-tap guard
    if (completingFollowupId !== null) return;

    setCompletingFollowupId(followupId);
    setFollowupUpdateError(null);
    try {
      const updated = await updateFollowup(followupId, { status: 'completed' });
      // Update local state only after successful backend confirmation (Prompt 2.6)
      setHistoryData((prev) => {
        if (!prev) return prev;
        const updatedVisits = (prev.visits || []).map((v) => ({
          ...v,
          followups: (v.followups || []).map((f) =>
            String(f.id) === String(followupId) ? { ...f, status: updated.status || 'completed' } : f
          ),
        }));
        return { ...prev, visits: updatedVisits };
      });
    } catch (err) {
      setFollowupUpdateError(err.message || 'Failed to update follow-up status.');
    } finally {
      setCompletingFollowupId(null);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* 1. Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('beneficiary_profile')}</h2>
          <p className="text-xs text-slate-500">ID: #{id}</p>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-medium">
          /beneficiary/{id}
        </span>
      </div>

      {/* Success Notification if redirected after save */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-900 flex items-center gap-2">
          <span>✅</span>
          <span className="font-semibold">{successMessage}</span>
        </div>
      )}

      {followupUpdateError && (
        <div role="alert" aria-live="assertive" className="bg-red-50 border border-red-300 rounded-xl p-3 text-xs text-red-900 flex items-center justify-between gap-2 shadow-xs">
          <span>⚠️ {followupUpdateError}</span>
          <button
            type="button"
            onClick={() => setFollowupUpdateError(null)}
            aria-label="Dismiss error notice"
            className="text-red-700 font-bold hover:underline min-h-[44px] px-2 flex items-center justify-center"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500 space-y-2">
          <div className="w-7 h-7 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p>Loading beneficiary record and visit history...</p>
        </div>
      ) : error ? (
        <div role="alert" aria-live="assertive" className="bg-red-50 border-2 border-red-300 rounded-2xl p-4 text-xs text-red-900 space-y-3 shadow-xs">
          <div className="flex items-start gap-2.5">
            <span className="text-xl">❌</span>
            <div>
              <p className="font-bold text-sm">Failed to Load Beneficiary History</p>
              <p className="text-[11px] text-red-800 mt-0.5">{error}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={loadHistory}
              className="bg-red-700 hover:bg-red-800 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-xs transition-colors min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              🔄 Retry Loading History
            </button>
            <Link
              to="/"
              className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold px-4 py-2 rounded-xl text-xs min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* 2. Beneficiary Details Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg shadow-xs">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-base truncate">
                    {beneficiary.name || 'Beneficiary'}
                  </h3>
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                    #{beneficiary.id}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {beneficiary.age ? `Age: ${beneficiary.age} • ` : ''}
                  {beneficiary.village || beneficiary.village_or_ward || 'Rampur Village'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                    {beneficiary.category || 'General'}
                  </span>
                  {beneficiary.contact_phone && (
                    <span className="text-[10px] text-slate-400">
                      📞 {beneficiary.contact_phone}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Past Visits Timeline (In Date Order) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {t('visit_history')} ({visits.length})
              </h3>
              <span className="text-[10px] bg-slate-100 text-slate-500 font-medium px-2 py-0.5 rounded">
                Date Order (Newest First)
              </span>
            </div>

            {visits.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 italic bg-slate-50 rounded-xl p-3">
                No past visits recorded yet for this beneficiary.
              </div>
            ) : (
              <div className="border-l-2 border-emerald-500 ml-2 pl-3.5 space-y-5">
                {visits.map((v, idx) => {
                  const obs = v.observations || {};
                  const bp =
                    obs.systolic_bp && obs.diastolic_bp
                      ? `${obs.systolic_bp}/${obs.diastolic_bp}`
                      : v.confirmed_fields?.blood_pressure || null;

                  const weight =
                    obs.weight_kg !== undefined && obs.weight_kg !== null
                      ? `${obs.weight_kg} kg`
                      : v.confirmed_fields?.maternal_weight || null;

                  const services =
                    Array.isArray(v.services) && v.services.length > 0
                      ? v.services.join(', ')
                      : v.confirmed_fields?.services_given || null;

                  const visitType =
                    v.visit_type ||
                    (v.category === 'pregnant' ? 'ANC Checkup' : v.category ? `${v.category.toUpperCase()} Visit` : 'Household Visit');

                  return (
                    <div key={v.id || idx} className="relative group">
                      <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-emerald-600 border-2 border-white shadow-xs" />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-slate-900">
                            {v.visit_date || 'Date not recorded'}
                          </p>
                          <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                            {visitType}
                          </span>
                        </div>
                        <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                          Confirmed ✅
                        </span>
                      </div>

                      {v.transcript && (
                        <p className="text-[11px] text-slate-600 italic bg-slate-50 p-2.5 rounded-lg mt-1.5 border border-slate-200/60 leading-relaxed">
                          "{v.transcript}"
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 text-[11px] mt-2 text-slate-700">
                        {bp && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            BP: <strong>{bp}</strong>
                          </span>
                        )}
                        {weight && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            Weight: <strong>{weight}</strong>
                          </span>
                        )}
                        {services && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            Services: <strong>{services}</strong>
                          </span>
                        )}
                      </div>

                      {/* Associated follow-ups with Complete Action */}
                      {Array.isArray(v.followups) && v.followups.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {v.followups.map((f, fIdx) => (
                            <div
                              key={f.id || fIdx}
                              className="text-xs text-indigo-950 bg-indigo-50/70 p-2.5 rounded-xl border border-indigo-200 flex items-center justify-between gap-2"
                            >
                              <div>
                                <p className="font-bold text-[11px]">
                                  📅 Follow-up: <span>{f.due_date}</span>
                                </p>
                                <p className="text-[10px] text-slate-600 mt-0.5">
                                  {f.reason || 'Routine review'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {f.status === 'completed' ? (
                                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2.5 py-1.5 rounded-lg font-bold uppercase min-h-[44px] flex items-center">
                                    Completed ✅
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleCompleteFollowup(f.id)}
                                    onKeyDown={(e) => {
                                      if ((e.key === 'Enter' || e.key === ' ') && completingFollowupId !== null) {
                                        e.preventDefault();
                                      }
                                    }}
                                    disabled={completingFollowupId !== null}
                                    aria-label={`Mark follow-up due ${f.due_date} completed`}
                                    className="text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-3 py-2 rounded-xl transition-colors shadow-xs min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-600"
                                  >
                                    {completingFollowupId === f.id ? 'Updating...' : '✓ Complete'}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* 4. Action Buttons */}
      <div className="pt-2 flex flex-col gap-2">
        <Link
          to="/record"
          className="w-full flex items-center justify-center bg-emerald-700 text-white font-semibold py-3 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[44px] shadow-sm transition-colors"
        >
          ➕ Record Another Household Visit
        </Link>
        <Link
          to="/"
          className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-medium py-2.5 px-4 rounded-xl text-xs hover:bg-slate-200 min-h-[44px] transition-colors"
        >
          {t('btn_return_dashboard')}
        </Link>
      </div>
    </div>
  );
}
