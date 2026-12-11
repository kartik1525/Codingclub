import { useState } from 'react';
import { Archive, CheckCircle2, Globe, RotateCcw, Save, Trash2 } from 'lucide-react';
import { ConfirmDialog, InlineAlert } from '../../components/feedback/Feedback.jsx';
import { Button, Card } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

export function ContentEditorShell({
  doc,
  isNew = false,
  isDirty = false,
  isSaving = false,
  isPublishing = false,
  canEdit = false,
  canPublish = false,
  canArchive = false,
  canDelete = false,
  errorMessage = null,
  onSaveDraft,
  onDiscard,
  onPublish,
  onUnpublish,
  onArchive,
  onRestore,
  onDelete,
  children,
}) {
  const [confirmAction, setConfirmAction] = useState(null);
  const status = doc?.publicationStatus || 'draft';
  const isPublished = status === 'published';
  const isArchived = status === 'archived';

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="space-y-6">
        {errorMessage && (
          <InlineAlert tone="error" title="Operation failed">
            {errorMessage}
          </InlineAlert>
        )}
        {children}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20">
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">Publication</h2>
            <StatusBadge status={status} />
          </div>

          {!isNew && (
            <dl className="space-y-1.5 text-xs text-muted">
              <div className="flex justify-between gap-2">
                <dt>Version</dt>
                <dd className="font-mono text-ink">v{doc?.__v ?? 0}</dd>
              </div>
              {doc?.updatedAt && (
                <div className="flex justify-between gap-2">
                  <dt>Last saved</dt>
                  <dd className="text-ink">{new Date(doc.updatedAt).toLocaleString()}</dd>
                </div>
              )}
              {isPublished && isDirty && (
                <p className="rounded bg-amber-50 px-2 py-1 font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  Unsaved local edits will stay in draft until published.
                </p>
              )}
            </dl>
          )}

          <div className="flex flex-col gap-2">
            {canEdit && !isArchived && (
              <Button type="button" onClick={onSaveDraft} disabled={isSaving || isPublishing}>
                <Save size={15} aria-hidden="true" />
                {isSaving ? 'Saving draft…' : isNew ? 'Create draft' : 'Save draft'}
              </Button>
            )}

            {isDirty && onDiscard && (
              <Button type="button" variant="secondary" onClick={onDiscard} disabled={isSaving}>
                <RotateCcw size={15} aria-hidden="true" /> Discard local changes
              </Button>
            )}

            {!isNew && canPublish && !isArchived && (
              <Button
                type="button"
                variant={isPublished ? 'secondary' : 'primary'}
                onClick={() => setConfirmAction({
                  title: isPublished ? 'Republish updated snapshot?' : 'Publish this content?',
                  description: 'Publishing validates all referenced media and creates an immutable public revision snapshot.',
                  confirmLabel: isPublished ? 'Republish' : 'Publish',
                  variant: 'primary',
                  run: onPublish,
                })}
                disabled={isPublishing || isSaving}
              >
                <Globe size={15} aria-hidden="true" />
                {isPublishing ? 'Publishing…' : isPublished ? 'Republish snapshot' : 'Publish'}
              </Button>
            )}

            {!isNew && canPublish && isPublished && onUnpublish && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmAction({
                  title: 'Unpublish content?',
                  description: 'This removes the item from public endpoints and returns it to draft status.',
                  confirmLabel: 'Unpublish',
                  variant: 'danger',
                  run: onUnpublish,
                })}
              >
                Unpublish to draft
              </Button>
            )}

            {!isNew && canArchive && !isArchived && onArchive && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmAction({
                  title: 'Archive content?',
                  description: 'Archived content is hidden from public endpoints and cannot be edited until restored.',
                  confirmLabel: 'Archive',
                  variant: 'danger',
                  run: onArchive,
                })}
              >
                <Archive size={15} aria-hidden="true" /> Archive
              </Button>
            )}

            {!isNew && canArchive && isArchived && onRestore && (
              <Button type="button" onClick={onRestore}>
                <CheckCircle2 size={15} aria-hidden="true" /> Restore to draft
              </Button>
            )}

            {!isNew && canDelete && !isPublished && onDelete && (
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmAction({
                  title: 'Soft-delete this record?',
                  description: 'Soft deletion hides this record from administrative lists. Blocking references will prevent deletion.',
                  confirmLabel: 'Delete',
                  variant: 'danger',
                  run: onDelete,
                })}
              >
                <Trash2 size={15} aria-hidden="true" /> Delete
              </Button>
            )}
          </div>
        </Card>
      </aside>

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant}
        isBusy={isPublishing || isSaving}
        onConfirm={async () => {
          const fn = confirmAction?.run;
          setConfirmAction(null);
          if (fn) await fn();
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
