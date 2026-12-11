import { useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { ConfirmDialog, EmptyState, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { Badge, Button, Card } from '../../components/ui/Primitives.jsx';
import { useCmsRevisions } from '../../hooks/useCmsResource.js';

function diffKeys(currentDoc, snapshot) {
  if (!currentDoc || !snapshot) return [];
  const keys = new Set([...Object.keys(snapshot)]);
  const changed = [];
  for (const key of keys) {
    if (['_id', '__v', 'createdAt', 'updatedAt', 'publishedRevision', 'publicationStatus'].includes(key)) continue;
    if (JSON.stringify(currentDoc[key] ?? null) !== JSON.stringify(snapshot[key] ?? null)) {
      changed.push(key);
    }
  }
  return changed;
}

export function RevisionHistory({ resource, idOrPage, currentDoc, canRollback, onRollback, isRollingBack }) {
  const { data, isLoading } = useCmsRevisions(resource, idOrPage, Boolean(idOrPage));
  const [selected, setSelected] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const revisions = data?.data ?? [];

  if (!idOrPage) return null;

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2">
        <History size={18} className="text-navy dark:text-gold" aria-hidden="true" />
        <h2 className="font-display text-xl font-semibold text-ink">Revision history</h2>
      </div>

      {isLoading ? (
        <LoadingSkeleton lines={3} />
      ) : revisions.length === 0 ? (
        <EmptyState title="No published revisions yet" description="Publish this record to create its first immutable revision snapshot." />
      ) : (
        <div className="space-y-2">
          {revisions.map(rev => {
            const isCurrentPublished = currentDoc?.publishedRevision && String(currentDoc.publishedRevision) === String(rev._id);
            const changed = diffKeys(currentDoc, rev.snapshot);
            return (
              <div key={rev._id} className="rounded-md border border-border bg-raised p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">Revision v{rev.version}</span>
                    {isCurrentPublished && <Badge tone="success">Published snapshot</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(selected?._id === rev._id ? null : rev)}>
                      {selected?._id === rev._id ? 'Hide diff' : 'Compare'}
                    </Button>
                    {canRollback && (
                      <Button variant="secondary" size="sm" onClick={() => setConfirmTarget(rev)}>
                        <RotateCcw size={13} aria-hidden="true" /> Rollback to draft
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Created {new Date(rev.createdAt).toLocaleString()}
                  {changed.length > 0 ? ` · Differs from current draft in: ${changed.join(', ')}` : ' · Matches current draft'}
                </p>

                {selected?._id === rev._id && (
                  <div className="mt-3 max-h-60 overflow-auto rounded border border-border bg-surface p-2.5 font-mono text-xs">
                    {changed.length === 0 ? (
                      <p className="text-muted">No field differences between this revision and the current draft.</p>
                    ) : (
                      changed.map(field => (
                        <div key={field} className="mb-2 border-b border-border pb-2 last:border-0">
                          <p className="font-semibold text-ink">{field}</p>
                          <p className="text-red-700 dark:text-red-400">- draft: {JSON.stringify(currentDoc[field])}</p>
                          <p className="text-emerald-700 dark:text-emerald-400">+ v{rev.version}: {JSON.stringify(rev.snapshot?.[field])}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        title={`Restore revision v${confirmTarget?.version} into draft?`}
        description="This restores the historical snapshot into the editable draft without erasing revision history. You must explicitly publish afterward to update the live website."
        confirmLabel="Restore to draft"
        variant="primary"
        isBusy={isRollingBack}
        onConfirm={async () => {
          await onRollback(confirmTarget._id);
          setConfirmTarget(null);
        }}
        onCancel={() => setConfirmTarget(null)}
      />
    </Card>
  );
}
