import { useEffect, useState } from 'react';
import { Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react';
import { InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField, useUnsavedChangesWarning } from '../../components/forms/FormField.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Button, Card, Input, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';
import { MediaPicker } from '../media/MediaPicker.jsx';

function clonePageDraft(doc) {
  return {
    title: doc?.title || '',
    sections: (doc?.sections ?? []).map(sec => ({
      key: sec.key || '',
      type: sec.type || 'rich-text',
      heading: sec.heading || '',
      description: sec.description || '',
      paragraphs: [...(sec.paragraphs ?? [])],
      media: sec.media ?? null,
      items: [...(sec.items ?? [])],
      ctas: [...(sec.ctas ?? [])],
      visible: sec.visible !== false,
      displayOrder: Number(sec.displayOrder ?? 0),
    })),
    seo: {
      title: doc?.seo?.title || '',
      description: doc?.seo?.description || '',
    },
  };
}

export default function PageEditorPage({ page = 'home' }) {
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { data: doc, isLoading, isError, error, refetch } = useCmsDetail('pages', page, true);
  const { update, lifecycle } = useCmsMutations('pages');

  const [draft, setDraft] = useState(() => clonePageDraft(null));
  const [isDirty, setIsDirty] = useState(false);
  const [expandedKey, setExpandedKey] = useState(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    const next = clonePageDraft(doc);
    setDraft(next);
    setIsDirty(false);
    if (next.sections.length > 0) {
      setExpandedKey(prev => (next.sections.some(s => s.key === prev) ? prev : next.sections[0].key));
    }
  }, [doc]);

  const updateSection = (index, patch) => {
    setDraft(prev => ({
      ...prev,
      sections: prev.sections.map((sec, idx) => (idx === index ? { ...sec, ...patch } : sec)),
    }));
    setIsDirty(true);
  };

  const moveSection = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= draft.sections.length) return;
    setDraft(prev => {
      const next = [...prev.sections];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        sections: next.map((sec, idx) => ({ ...sec, displayOrder: idx })),
      };
    });
    setIsDirty(true);
  };

  const onSaveDraft = async () => {
    setApiError(null);
    if (!draft.title.trim()) {
      setApiError('Page title is required.');
      return;
    }
    try {
      await update.mutateAsync({
        id: page,
        body: {
          title: draft.title.trim(),
          sections: draft.sections.map((sec, idx) => ({
            ...sec,
            heading: sec.heading?.trim() || null,
            description: sec.description?.trim() || null,
            paragraphs: (sec.paragraphs ?? []).map(p => p.trim()).filter(Boolean),
            media: sec.media?._id ?? sec.media ?? null,
            displayOrder: Number.isFinite(sec.displayOrder) ? sec.displayOrder : idx,
          })),
          seo: {
            title: draft.seo.title?.trim() || null,
            description: draft.seo.description?.trim() || null,
          },
          version: doc.__v,
        },
      });
      setIsDirty(false);
      toast?.pushToast({ title: 'Page draft saved', tone: 'success' });
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  };

  const onDiscard = () => {
    if (!doc) return;
    setDraft(clonePageDraft(doc));
    setIsDirty(false);
    setApiError(null);
  };

  const runLifecycle = async (act, label) => {
    setApiError(null);
    try {
      await lifecycle.mutateAsync({ id: page, action: act, body: { version: doc.__v } });
      toast?.pushToast({ title: label, tone: 'success' });
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  };

  if (isLoading) return <LoadingSkeleton lines={5} />;
  if (isError) return <InlineAlert tone="error" title="Could not load page">{error?.message}</InlineAlert>;

  const pageLabel = page === 'about' ? 'About Page' : 'Homepage';
  const canEdit = can(permissions, 'pages:update');
  const canPublish = can(permissions, 'pages:publish');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${pageLabel} Content`}
        description="Edit structured copy, section visibility, imagery, and SEO metadata without altering institutional layout."
        breadcrumbs={[{ label: 'Website Management' }, { label: pageLabel }]}
      />

      <ContentEditorShell
        doc={doc}
        isDirty={isDirty}
        isSaving={update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={canEdit}
        canPublish={canPublish}
        errorMessage={apiError}
        onSaveDraft={onSaveDraft}
        onDiscard={onDiscard}
        onPublish={() => runLifecycle('publish', `${pageLabel} published`)}
        onUnpublish={() => runLifecycle('unpublish', `${pageLabel} unpublished`)}
      >
        <Card className="space-y-4">
          <FormField id="page-title" label="Page Title" required>
            <Input
              id="page-title"
              value={draft.title}
              disabled={!canEdit}
              onChange={(e) => {
                setDraft(prev => ({ ...prev, title: e.target.value }));
                setIsDirty(true);
              }}
            />
          </FormField>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">Structured Sections ({draft.sections.length})</h2>
            <p className="text-xs text-muted">Section keys and types are schema-locked to preserve layout.</p>
          </div>

          {draft.sections.map((section, idx) => {
            const isExpanded = expandedKey === section.key;
            return (
              <Card key={section.key || idx} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isExpanded ? null : section.key)}
                    className="flex items-center gap-2 text-left font-medium text-ink hover:text-brand-navy dark:hover:text-brand-gold"
                  >
                    <span className="font-mono text-xs text-muted">#{idx + 1}</span>
                    <span>{section.heading || section.key}</span>
                    <span className="rounded bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-muted">{section.type}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!canEdit}
                      onClick={() => updateSection(idx, { visible: !section.visible })}
                      title={section.visible ? 'Hide section' : 'Show section'}
                    >
                      {section.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      {section.visible ? 'Visible' : 'Hidden'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!canEdit || idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label={`Move ${section.key} up`}
                    >
                      <ChevronUp size={14} />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!canEdit || idx === draft.sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      aria-label={`Move ${section.key} down`}
                    >
                      <ChevronDown size={14} />
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-4 border-t border-border pt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField id={`sec-${idx}-heading`} label="Section Heading">
                        <Input
                          id={`sec-${idx}-heading`}
                          value={section.heading}
                          disabled={!canEdit}
                          onChange={e => updateSection(idx, { heading: e.target.value })}
                        />
                      </FormField>
                      <FormField id={`sec-${idx}-order`} label="Display Order">
                        <Input
                          id={`sec-${idx}-order`}
                          type="number"
                          value={section.displayOrder}
                          disabled={!canEdit}
                          onChange={e => updateSection(idx, { displayOrder: Number(e.target.value) })}
                        />
                      </FormField>
                    </div>

                    <FormField id={`sec-${idx}-desc`} label="Description">
                      <Textarea
                        id={`sec-${idx}-desc`}
                        rows={2}
                        value={section.description}
                        disabled={!canEdit}
                        onChange={e => updateSection(idx, { description: e.target.value })}
                      />
                    </FormField>

                    <FormField id={`sec-${idx}-paragraphs`} label="Paragraphs" hint="One paragraph per line">
                      <Textarea
                        id={`sec-${idx}-paragraphs`}
                        rows={4}
                        value={(section.paragraphs ?? []).join('\n')}
                        disabled={!canEdit}
                        onChange={e => updateSection(idx, { paragraphs: e.target.value.split('\n') })}
                      />
                    </FormField>

                    <MediaPicker
                      label="Section Media"
                      value={section.media}
                      disabled={!canEdit}
                      onChange={mediaId => updateSection(idx, { media: mediaId })}
                    />
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">SEO Metadata</h2>
          <FormField id="page-seo-title" label="SEO Title">
            <Input
              id="page-seo-title"
              value={draft.seo.title}
              disabled={!canEdit}
              onChange={e => {
                setDraft(prev => ({ ...prev, seo: { ...prev.seo, title: e.target.value } }));
                setIsDirty(true);
              }}
            />
          </FormField>
          <FormField id="page-seo-desc" label="SEO Description">
            <Textarea
              id="page-seo-desc"
              rows={2}
              value={draft.seo.description}
              disabled={!canEdit}
              onChange={e => {
                setDraft(prev => ({ ...prev, seo: { ...prev.seo, description: e.target.value } }));
                setIsDirty(true);
              }}
            />
          </FormField>
        </Card>

        <RevisionHistory
          resource="pages"
          idOrPage={page}
          currentPublishedRevision={doc?.publishedRevision}
          canRollback={canEdit}
          version={doc?.__v}
          onRollbackSuccess={() => refetch()}
        />
      </ContentEditorShell>

      <VersionConflictDialog
        open={conflictOpen}
        onClose={() => setConflictOpen(false)}
        onReload={() => {
          setConflictOpen(false);
          refetch();
        }}
      />
    </div>
  );
}
