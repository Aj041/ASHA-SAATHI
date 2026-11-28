import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

/**
 * Confirm Visit Screen (Route: /confirm)
 * Fully localized with t(key).
 */
export default function ConfirmScreen() {
  const { t } = useLanguage();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('confirm_title')}</h2>
          <p className="text-xs text-slate-500">{t('confirm_subtitle')}</p>
        </div>
        <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">
          {t('screen_label')} /confirm
        </span>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
        <p className="font-semibold">{t('confirmation_required_title')}</p>
        <p className="text-[11px] mt-0.5">
          {t('confirmation_required_desc')}
        </p>
      </div>

      {/* Extracted Fields Draft Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          {t('proposed_fields')}
        </h3>

        <div className="space-y-2 text-xs">
          <div className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center">
            <span className="text-slate-500 font-medium">{t('beneficiary_name_label')}</span>
            <span className="font-semibold text-slate-800">{t('beneficiary_name_val')} ({t('status_stated')})</span>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center">
            <span className="text-slate-500 font-medium">{t('visit_type_label')}</span>
            <span className="font-semibold text-slate-800">{t('visit_type_val')} ({t('status_stated')})</span>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center">
            <span className="text-slate-500 font-medium">{t('blood_pressure_label')}</span>
            <span className="font-semibold text-slate-800">{t('blood_pressure_val')} ({t('status_stated')})</span>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center">
            <span className="text-slate-500 font-medium">{t('next_followup_label')}</span>
            <span className="font-semibold text-slate-800">{t('next_followup_val')} ({t('status_stated')})</span>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center">
            <span className="text-slate-500 font-medium">{t('maternal_weight_label')}</span>
            <span className="italic text-slate-400">{t('status_missing')}</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col gap-2">
          <Link
            to="/beneficiary/BEN-101"
            className="w-full flex items-center justify-center bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-xs hover:bg-emerald-800 min-h-[48px]"
          >
            {t('btn_confirm_save')}
          </Link>
          <Link
            to="/record"
            className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-medium py-2 px-4 rounded-xl text-xs hover:bg-slate-200"
          >
            {t('btn_back_record')}
          </Link>
        </div>
      </div>
    </div>
  );
}
