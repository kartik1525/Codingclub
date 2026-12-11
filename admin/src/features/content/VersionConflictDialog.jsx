import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../../components/ui/Primitives.jsx';

export function VersionConflictDialog({ isOpen, onReload, onKeepLocal }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (isOpen && !d.open) d.showModal();
    if (!isOpen && d.open) d.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="conflict-dialog-title"
      onCancel={(e) => { e.preventDefault(); onKeepLocal?.(); }}
      className="w-full max-w-md rounded-lg border border-amber-400 bg-surface p-6 text-ink shadow-xl backdrop:bg-black/60"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle size={22} className="mt-0.5 shrink-0 text-amber-600 dark:text-gold" aria-hidden="true" />
        <div>
          <h2 id="conflict-dialog-title" className="font-display text-2xl font-semibold">Version conflict (409)</h2>
          <p className="mt-2 text-sm text-muted">
            Another administrator updated this record while you were editing. Your unsaved changes are preserved in the form.
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onKeepLocal}>Keep my edits</Button>
        <Button onClick={onReload}>Reload latest server version</Button>
      </div>
    </dialog>
  );
}
