import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowLeft, ArrowUp, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField, useUnsavedChangesWarning } from '../../components/forms/FormField.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Button, Card, Checkbox, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';
import { MediaPicker } from '../media/MediaPicker.jsx';

const gallerySchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(180),
  slug: z.string().trim().toLowerCase().min(1, 'Slug is required.').max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  description: z.string().trim().max(3000).optional(),
  event: z.string().trim().optional(),
  attributionStatus: z.enum(['pending', 'verified', 'disputed']),
  featured: z.boolean(),
  displayOrder: z.coerce.number().int().min(0).max(10_000),
});

export default function GalleryEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];

  const { data: doc, isLoading, refetch } = useCmsDetail('galleries', id, !isNew);
  const { data: eventsRes } = useCmsList('events', { page: 1, limit: 50 });
  const { create, update, lifecycle, remove } = useCmsMutations('galleries');

  const [coverMedia, setCoverMedia] = useState(null);
  const [items, setItems] = useState([]);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(gallerySchema),
    defaultValues: { title: '', slug: '', description: '', event: '', attributionStatus: 'pending', featured: false, displayOrder: 0 },
  });

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      title: doc.title || '',
      slug: doc.slug || '',
      description: doc.description || '',
      event: doc.event || '',
      attributionStatus: doc.attributionStatus || 'pending',
      featured: Boolean(doc.featured),
      displayOrder: doc.displayOrder ?? 0,
    });
    setCoverMedia(doc.coverMedia || null);
    setItems(doc.items ?? []);
  }, [doc, reset]);

  const moveItem = (idx, dir) => {
    const next = [...items];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setItems(next);
  };

  const syncSelectedIds = (selectedIds) => {
    const unique = [...new Set(selectedIds.map(String))];
    setItems(prev => unique.map(mId => prev.find(p => String(p.media) === mId) ?? { media: mId, caption: '', altOverride: '' }));
  };

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      title: values.title,
      description: values.description || null,
      event: values.event || null,
      coverMedia,
      items: items.map(i => ({ media: i.media, caption: i.caption || null, altOverride: i.altOverride || null })),
      attributionStatus: values.attributionStatus,
      featured: values.featured,
      displayOrder: values.displayOrder,
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Gallery draft created', tone: 'success' });
        navigate(`/galleries/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Gallery saved', tone: 'success' });
      }
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  });

  if (!isNew && isLoading) return <LoadingSkeleton lines={5} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isNew ? 'Create gallery' : (doc?.title || 'Edit gallery')}
        breadcrumbs={[{ label: 'Galleries', to: '/galleries' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/galleries" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back to galleries</Link>}
      />

      <ContentEditorShell
        doc={doc}
        isNew={isNew}
        isDirty={isDirty}
        isSaving={create.isPending || update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'galleries:create' : 'galleries:update')}
        canPublish={can(permissions, 'galleries:publish')}
        canArchive={can(permissions, 'galleries:archive')}
        canDelete={can(permissions, 'galleries:delete')}
        errorMessage={apiError}
        onSaveDraft={onSave}
        onDiscard={() => reset()}
        onPublish={async () => {
          try {
            await lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } });
            toast?.pushToast({ title: 'Gallery published', tone: 'success' });
          } catch (err) {
            if (err.isConflict) setConflictOpen(true);
            else setApiError(err.message);
          }
        }}
        onUnpublish={() => lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } })}
        onArchive={() => lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } })}
        onRestore={() => lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } })}
        onDelete={async () => {
          await remove.mutateAsync({ id, body: { version: doc.__v } });
          navigate('/galleries', { replace: true });
        }}
      >
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="gal-title" label="Gallery title" required error={errors.title?.message}>
              <Input id="gal-title" {...register('title')} />
            </FormField>
            <FormField id="gal-slug" label="Slug" required error={errors.slug?.message}>
              <Input id="gal-slug" disabled={!isNew} {...register('slug')} />
            </FormField>
            <FormField id="gal-event" label="Associated event (optional)">
              <Select id="gal-event" {...register('event')}>
                <option value="">Independent club gallery</option>
                {(eventsRes?.data ?? []).map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
              </Select>
            </FormField>
            <FormField id="gal-attr" label="Attribution status">
              <Select id="gal-attr" {...register('attributionStatus')}>
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="disputed">Disputed</option>
              </Select>
            </FormField>
          </div>
          <FormField id="gal-desc" label="Description">
            <Textarea id="gal-desc" rows={3} {...register('description')} />
          </FormField>
          <div className="flex flex-wrap items-center gap-6">
            <Checkbox label="Featured gallery" {...register('featured')} />
            <FormField id="gal-order" label="Display order">
              <Input id="gal-order" type="number" min="0" className="w-28" {...register('displayOrder')} />
            </FormField>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Cover & Photographs</h2>
          <MediaPicker label="Select cover image" value={coverMedia} defaultCategory="gallery" onChange={setCoverMedia} />
          <MediaPicker
            label="Add / manage gallery photographs"
            multiple
            value={items.map(i => i.media)}
            defaultCategory="gallery"
            onChange={syncSelectedIds}
          />
          <p className="text-xs text-muted">Removing a photograph here removes only the gallery relationship; the underlying media asset stays in the Media Library.</p>

          <div className="space-y-2">
            {items.map((item, idx) => (
              <div key={item.media} className="grid gap-2 rounded-md border border-border bg-raised p-3 sm:grid-cols-[auto_1fr_1fr_auto] sm:items-center">
                <span className="font-mono text-xs text-muted">#{idx + 1} ({String(item.media).slice(-6)})</span>
                <Input
                  value={item.caption || ''}
                  onChange={(e) => setItems(prev => prev.map((it, i) => (i === idx ? { ...it, caption: e.target.value } : it)))}
                  placeholder="Photo caption"
                />
                <Input
                  value={item.altOverride || ''}
                  onChange={(e) => setItems(prev => prev.map((it, i) => (i === idx ? { ...it, altOverride: e.target.value } : it)))}
                  placeholder="Alt text override"
                />
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" aria-label={`Move photo ${idx + 1} up`} disabled={idx === 0} onClick={() => moveItem(idx, -1)}><ArrowUp size={14} /></Button>
                  <Button variant="ghost" size="sm" aria-label={`Move photo ${idx + 1} down`} disabled={idx === items.length - 1} onClick={() => moveItem(idx, 1)}><ArrowDown size={14} /></Button>
                  <Button variant="ghost" size="sm" aria-label={`Remove photo ${idx + 1}`} onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}><Trash2 size={14} className="text-red-600" /></Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {!isNew && (
          <RevisionHistory
            resource="galleries"
            idOrPage={id}
            currentDoc={doc}
            canRollback={can(permissions, 'galleries:update')}
            isRollingBack={lifecycle.isPending}
            onRollback={(revisionId) => lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } })}
          />
        )}
      </ContentEditorShell>

      <VersionConflictDialog isOpen={conflictOpen} onKeepLocal={() => setConflictOpen(false)} onReload={async () => { setConflictOpen(false); await refetch(); }} />
    </div>
  );
}
