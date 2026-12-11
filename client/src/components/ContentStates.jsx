import { RefreshCw } from 'lucide-react';

export function ContentLoadingState({ label = 'Loading content…' }) {
  return (
    <div className="section-space" role="status" aria-live="polite">
      <div className="page-container">
        <p className="text-sm text-bbs-muted">{label}</p>
      </div>
    </div>
  );
}

export function ContentErrorState({
  title = 'Unable to load content',
  message = 'A network or server error interrupted loading. Please try again.',
  onRetry,
}) {
  return (
    <section className="section-space" role="alert">
      <div className="page-container in-empty">
        <h2>{title}</h2>
        <p>{message}</p>
        {onRetry && (
          <button type="button" className="membership-link" onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" /> Try again
          </button>
        )}
      </div>
    </section>
  );
}

export function ContentEmptyState({ title = 'No items published yet', description }) {
  return (
    <section className="section-space">
      <div className="page-container in-empty">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
    </section>
  );
}

export function BackgroundSyncIndicator({ isFetching }) {
  if (!isFetching) return null;
  return (
    <span className="sr-only" role="status" aria-live="polite">
      Refreshing content…
    </span>
  );
}
