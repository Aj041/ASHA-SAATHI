import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Beneficiary History Screen (Route: /beneficiary/:id)
 * Fully localized with t(key).
 */
export default function BeneficiaryScreen() {
  const { id } = useParams();
  const { t } = useLanguage();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('beneficiary_profile')}</h2>
          <p className="text-xs text-slate-500">ID: {id || 'BEN-101'}</p>
        </div>
        <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-medium">
          {t('screen_label')} /beneficiary/:id
        </span>
      </div>

      {/* Beneficiary Details Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg">
            SD
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-sm">{t('beneficiary_sample_name')}</h3>
            <p className="text-xs text-slate-500">{t('age_label')}</p>
            <p className="text-[11px] text-emerald-700 font-medium mt-0.5">{t('category_anc')}</p>
          </div>
        </div>
      </div>

      {/* Past Visits Timeline */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          {t('visit_history')}
        </h3>

        <div className="border-l-2 border-emerald-500 pl-3 space-y-3">
          <div className="relative">
            <div className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-600" />
            <p className="text-xs font-bold text-slate-800">{t('visit_1_date')}</p>
            <p className="text-xs text-slate-600">{t('visit_1_desc')}</p>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
              {t('confirmed_badge')}
            </span>
          </div>

          <div className="relative pt-2">
            <div className="absolute -left-[19px] top-3 w-2.5 h-2.5 rounded-full bg-slate-300" />
            <p className="text-xs font-bold text-slate-800">{t('visit_2_date')}</p>
            <p className="text-xs text-slate-600">{t('visit_2_desc')}</p>
            <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
              {t('confirmed_badge')}
            </span>
          </div>
        </div>
      </div>

      <Link
        to="/"
        className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-medium py-3 px-4 rounded-xl text-xs hover:bg-slate-200 min-h-[44px]"
      >
        {t('btn_return_dashboard')}
      </Link>
    </div>
  );
}
