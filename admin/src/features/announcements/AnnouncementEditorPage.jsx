import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField, useUnsavedChangesWarning } from '../../components/forms/FormField.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Card, Checkbox, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';

const schema = z.object({
  title: z.string().trim().min(1).max(180),
  slug: z.string().trim().toLowerCase().min(1).max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  description: z.string().trim().min(1).max(6000),
  category: z.enum(['club', 'event', 'membership', 'opportunity', 'other']),
  priority: z.enum(['normal', 'high', 'urgent']),
  startsAt: z.string().trim().optional(),
  expiresAt: z.string().trim().optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaDestination: z.string().trim().max(2048).optional(),
  featured: z.boolean(),
});

export default function AnnouncementEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { data: doc, isLoading, refetch } = useCmsDetail('announcements', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('announcements');
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', slug: '', description: '', category: 'club', priority: 'normal', startsAt: '', expiresAt: '', ctaLabel: '', ctaDestination: '', featured: false },
  });
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      title: doc.title || '', slug: doc.slug || '', description: doc.description || '',
      category: doc.category || 'club', priority: doc.priority || 'normal',
      startsAt: doc.startsAt ? doc.startsAt.slice(0, 16) : '',
      expiresAt: doc.expiresAt ? doc.expiresAt.slice(0, 16) : '',
      ctaLabel: doc.cta?.label || '', ctaDestination: doc.cta?.destination || '',
      featured: Boolean(doc.featured),
    });
  }, [doc, reset]);

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      title: values.title,
      description: values.description,
      category: values.category,
      priority: values.priority,
      startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : null,
      expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : null,
      cta: values.ctaLabel && values.ctaDestination ? { label: values.ctaLabel, destination: values.ctaDestination } : null,
      featured: values.featured,
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Announcement created', tone: 'success' });
        navigate(`/announcements/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Draft saved', tone: 'success' });
      }
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  });

  if (!isNew && isLoading) return <LoadingSkeleton lines={4} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isNew ? 'Create announcement' : (doc?.title || 'Edit announcement')}
        breadcrumbs={[{ label: 'Announcements', to: '/announcements' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/announcements" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back</Link>}
      />

      <ContentEditorShell
        doc={doc} isNew={isNew} isDirty={isDirty}
        isSaving={create.isPending || update.isPending} isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'announcements:create' : 'announcements:update')}
        canPublish={can(permissions, 'announcements:publish')} canArchive={can(permissions, 'announcements:archive')} canDelete={can(permissions, 'announcements:delete')}
        errorMessage={apiError} onSaveDraft={onSave} onDiscard={() => reset()}
        onPublish={() => lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } })}
        onUnpublish={() => lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } })}
        onArchive={() => lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } })}
        onRestore={() => lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } })}
        onDelete={async () => { await remove.mutateAsync({ id, body: { version: doc.__v } }); navigate('/announcements', { replace: true }); }}
      >
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ann-title" label="Title" required error={errors.title?.message}><Input id="ann-title" {...register('title')} /></FormField>
            <FormField id="ann-slug" label="Slug" required error={errors.slug?.message}><Input id="ann-slug" disabled={!isNew} {...register('slug')} /></FormField>
            <FormField id="ann-cat" label="Category"><Select id="ann-cat" {...register('category')}><option value="club">Club</option><option value="event">Event</option><option value="membership">Membership</option><option value="opportunity">Opportunity</option><option value="other">Other</option></Select></FormField>
            <FormField id="ann-pri" label="Priority"><Select id="ann-pri" {...register('priority')}><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></Select></FormField>
            <FormField id="ann-start" label="Visibility starts"><Input id="ann-start" type="datetime-local" {...register('startsAt')} /></FormField>
            <FormField id="ann-end" label="Expires at"><Input id="ann-end" type="datetime-local" {...register('expiresAt')} /></FormField>
            <FormField id="ann-ctal" label="CTA label (optional)"><Input id="ann-ctal" {...register('ctaLabel')} /></FormField>
            <FormField id="ann-ctad" label="CTA destination (optional)"><Input id="ann-ctad" placeholder="/events or https://..." {...register('ctaDestination')} /></FormField>
          </div>
          <FormField id="ann-desc" label="Description" required error={errors.description?.message}><Textarea id="ann-desc" rows={4} {...register('description')} /></FormField>
          <Checkbox label="Featured announcement" {...register('featured')} />
        </Card>
        {!isNew && <RevisionHistory resource="announcements" idOrPage={id} currentDoc={doc} canRollback={can(permissions, 'announcements:update')} isRollingBack={lifecycle.isPending} onRollback={(revisionId) => lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } })} />}
      </ContentEditorShell>

      <VersionConflictDialog isOpen={conflictOpen} onKeepLocal={() => setConflictOpen(false)} onReload={async () => { setConflictOpen(false); await refetch(); }} />
    </div>
  );
}
