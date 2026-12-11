import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, Lock, RefreshCw } from 'lucide-react';
import { Button, Card } from '../ui/Primitives.jsx';

export function LoadingSkeleton({ lines = 3, className = '' }) {
  return (
    <div role="status" aria-live="polite" className={`space-y-3 ${className}`}>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="h-4 animate-pulse rounded bg-raised" style={{ width: `${90 - idx * 12}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action = null }) {
  return (
    <Card className="text-center py-10">
      <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </Card>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <Card className="border-red-300 dark:border-red-800">
      <div role="alert" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle size={20} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            {message && <p className="mt-0.5 text-sm text-muted">{message}</p>}
          </div>
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={14} aria-hidden="true" /> Retry
          </Button>
        )}
      </div>
    </Card>
  );
}

export function InlineAlert({ tone = 'info', title, children }) {
  const styles = {
    info: 'border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100',
    warning: 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100',
    error: 'border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100',
  };
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-md border p-3 text-sm ${styles[tone] ?? styles.info}`}>
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function PermissionDeniedState({ requiredPermission }) {
  return (
    <Card className="max-w-xl">
      <div className="flex items-start gap-3">
        <Lock size={20} className="mt-0.5 shrink-0 text-amber-600 dark:text-gold" aria-hidden="true" />
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Permission required</h2>
          <p className="mt-1 text-sm text-muted">
            Your administrator role does not grant access to this module
            {requiredPermission ? ` (${requiredPermission})` : ''}.
          </p>
        </div>
      </div>
    </Card>
  );
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      onCancel={(e) => { e.preventDefault(); onCancel?.(); }}
      className="w-full max-w-md rounded-lg border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/60"
    >
      <h2 id="confirm-dialog-title" className="font-display text-2xl font-semibold">{title}</h2>
      {description && <p className="mt-2 text-sm text-muted">{description}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={isBusy}>{cancelLabel}</Button>
        <Button variant={variant} onClick={onConfirm} disabled={isBusy}>
          {isBusy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      className={`w-full ${maxWidth} rounded-lg border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/60`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
        <Button type="button" size="sm" variant="ghost" onClick={onClose} aria-label="Close dialog">
          Close
        </Button>
      </div>
      {children}
    </dialog>
  );
}
