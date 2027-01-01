import React from 'react';
import { useLang } from '../contexts/LanguageContext';

/** Consistent loading / error / empty states (Phase 1 design system). */
export const LoadingState: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useLang();
  return (
  <div className="tv-state" role="status" aria-live="polite">
    <div className="spinner" aria-hidden="true" />
    <p>{label ?? t('loading')}</p>
  </div>
  );
};

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => {
  const { t } = useLang();
  return (
  <div className="tv-state tv-state--error" role="alert">
    <h3>{t('somethingWentWrong')}</h3>
    <p>{message}</p>
    {onRetry && <button type="button" className="btn btn-primary" onClick={onRetry}>{t('tryAgain')}</button>}
  </div>
  );
};

export const EmptyState: React.FC<{
  title: string; message?: string; actionLabel?: string; onAction?: () => void;
  /** Next journey step, shown as a quiet secondary action. */
  nextStepLabel?: string; onNextStep?: () => void;
}> = ({ title, message, actionLabel, onAction, nextStepLabel, onNextStep }) => (
  <div className="tv-state">
    <h3>{title}</h3>
    {message && <p>{message}</p>}
    {(actionLabel && onAction) || (nextStepLabel && onNextStep) ? (
      <div className="tv-actions">
        {actionLabel && onAction && (
          <button type="button" className="btn btn-primary" onClick={onAction}>{actionLabel}</button>
        )}
        {nextStepLabel && onNextStep && (
          <button type="button" className="btn btn-ghost" onClick={onNextStep}>{nextStepLabel}</button>
        )}
      </div>
    ) : null}
  </div>
);

export const StatCard: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="tv-stat">
    <span className="tv-stat__label">{label}</span>
    <span className="tv-stat__value">{value}</span>
    {hint && <span className="tv-stat__hint">{hint}</span>}
  </div>
);
