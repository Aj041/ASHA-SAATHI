import React from 'react';

/**
 * Shared Error Message Component (Prompt 3.3)
 * Provides consistent, plain-language error messaging with retry and fallback actions.
 * Explicitly confirms when server is down that nothing was saved and no offline operation is promised.
 * 
 * @param {Object} props
 * @param {string} props.title - Error heading
 * @param {string} props.message - Descriptive plain-language message
 * @param {Function} [props.onRetry] - Callback to retry failed action
 * @param {string} [props.retryLabel='Retry 🔄'] - Custom label for retry button
 * @param {Function} [props.onFallback] - Optional fallback callback (e.g. continue with typed text)
 * @param {string} [props.fallbackLabel] - Label for fallback action
 * @param {boolean} [props.isServerDown=false] - Whether this is an unreachable server/network error
 * @param {Function} [props.onDismiss] - Optional dismiss callback
 */
export default function ErrorMessage({
  title = 'Operation Failed',
  message,
  onRetry,
  retryLabel = 'Retry 🔄',
  onFallback,
  fallbackLabel = 'Continue with Typed Input 📝',
  isServerDown = false,
  onDismiss,
  className = '',
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`p-3.5 bg-red-50 border-2 border-red-300 rounded-2xl space-y-2.5 text-xs text-red-900 shadow-sm ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="font-bold flex items-center gap-1.5 text-red-950">
          <span>⚠️</span> {title}
        </span>
        {isServerDown && (
          <span className="text-[10px] bg-red-200 text-red-900 font-bold px-2 py-0.5 rounded uppercase tracking-wider">
            Service Unavailable
          </span>
        )}
      </div>

      <p className="text-[11px] text-red-800 leading-relaxed whitespace-pre-line">
        {message}
      </p>

      {isServerDown && (
        <div className="p-2 bg-red-100/70 border border-red-200 rounded-lg text-[10px] text-red-950 font-medium">
          ℹ️ The server is currently unreachable. No data has been saved. Your draft is preserved in this session.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3.5 py-1.5 bg-red-700 hover:bg-red-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs min-h-[36px]"
          >
            {retryLabel}
          </button>
        )}

        {onFallback && (
          <button
            type="button"
            onClick={onFallback}
            className="px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold rounded-xl text-xs transition-colors min-h-[36px]"
          >
            {fallbackLabel}
          </button>
        )}

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-1.5 text-red-700 hover:text-red-900 font-semibold text-xs ml-auto"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
