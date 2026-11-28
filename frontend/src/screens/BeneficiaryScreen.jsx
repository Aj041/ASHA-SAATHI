import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { getBeneficiaryHistory } from '../api/client';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Beneficiary History Screen (Route: /beneficiary/:id)
 * Connected to GET /api/beneficiaries/:id/history
 */
export default function BeneficiaryScreen() {
  const { id } = useParams();
  const location = useLocation();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [historyData, setHistoryData] = useState(null);

  const successMessage = location.state?.message;

  useEffect(() => {
    let isMounted = true;
    async function loadHistory() {
      setLoading(true);
      setError(null);
      try {
        const data = await getBeneficiaryHistory(id);
        if (isMounted) {
          setHistoryData(data);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Unable to load beneficiary history.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    if (id) {
      loadHistory();
    }
    return () => {
      isMounted = false;
    };
  }, [id]);

  const beneficiary = historyData?.beneficiary || {};
  const visits = Array.isArray(historyData?.visits) ? historyData.visits : [];

  const initials = beneficiary.name
    ? beneficiary.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'B';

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

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500 space-y-2">
          <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p>Loading beneficiary record...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700 space-y-2">
          <p className="font-bold">Error Loading Beneficiary</p>
          <p>{error}</p>
          <Link to="/" className="inline-block text-red-800 underline font-semibold mt-1">
            Return to Dashboard
          </Link>
        </div>
      ) : (
        <>
          {/* 2. Beneficiary Details Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg">
                {initials}
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {beneficiary.name || 'Beneficiary'}
                </h3>
                <p className="text-xs text-slate-500">
                  {beneficiary.age ? `Age: ${beneficiary.age} • ` : ''}
                  {beneficiary.village || beneficiary.village_or_ward || 'Rampur Village'}
                </p>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5 capitalize">
                  Category: {beneficiary.category || 'General'}
                </p>
              </div>
            </div>
          </div>

          {/* 3. Past Visits Timeline */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {t('visit_history')} ({visits.length})
            </h3>

            {visits.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">No past visits recorded yet.</p>
            ) : (
              <div className="border-l-2 border-emerald-500 pl-3 space-y-4">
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

                  const services = Array.isArray(v.services) && v.services.length > 0
                    ? v.services.join(', ')
                    : v.confirmed_fields?.services_given || null;

                  return (
                    <div key={v.id || idx} className="relative">
                      <div className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-600" />
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-800">
                          {v.visit_date || 'Date not recorded'}
                        </p>
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                          Confirmed ✅
                        </span>
                      </div>

                      {v.transcript && (
                        <p className="text-[11px] text-slate-600 italic bg-slate-50 p-2 rounded mt-1 border border-slate-100">
                          "{v.transcript}"
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 text-[11px] mt-1.5 text-slate-700">
                        {bp && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded">
                            BP: <strong>{bp}</strong>
                          </span>
                        )}
                        {weight && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded">
                            Weight: <strong>{weight}</strong>
                          </span>
                        )}
                        {services && (
                          <span className="bg-slate-100 px-2 py-0.5 rounded">
                            Services: <strong>{services}</strong>
                          </span>
                        )}
                      </div>

                      {/* Associated follow-ups */}
                      {Array.isArray(v.followups) && v.followups.length > 0 && (
                        <div className="mt-1.5 text-[11px] text-indigo-700 bg-indigo-50/70 p-1.5 rounded border border-indigo-100">
                          📅 Follow-up scheduled: <strong>{v.followups[0].due_date}</strong> (
                          {v.followups[0].reason || 'Review'})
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
          className="w-full flex items-center justify-center bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[44px] shadow-sm"
        >
          ➕ Record Another Household Visit
        </Link>
        <Link
          to="/"
          className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-medium py-2.5 px-4 rounded-xl text-xs hover:bg-slate-200 min-h-[44px]"
        >
          {t('btn_return_dashboard')}
        </Link>
      </div>
    </div>
  );
}
