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
import { Card, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';
import { MediaPicker } from '../media/MediaPicker.jsx';

const schema = z.object({
  title: z.string().trim().min(1).max(180),
  slug: z.string().trim().toLowerCase().min(1).max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  description: z.string().trim().min(1).max(8000),
  category: z.enum(['competition', 'project', 'recognition', 'community', 'other']),
  date: z.string().trim().optional(),
  verificationStatus: z.enum(['pending', 'verified', 'disputed']),
  displayOrder: z.coerce.number().int().min(0).max(10_000),
});

export default function AchievementEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { data: doc, isLoading, refetch } = useCmsDetail('achievements', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('achievements');
  const [mediaIds, setMediaIds] = useState([]);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', slug: '', description: '', category: 'competition', date: '', verificationStatus: 'pending', displayOrder: 0 },
  });
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      title: doc.title || '', slug: doc.slug || '', description: doc.description || '',
      category: doc.category || 'competition', date: doc.date || '',
      verificationStatus: doc.verificationStatus || 'pending', displayOrder: doc.displayOrder ?? 0,
    });
    setMediaIds(doc.media ?? []);
  }, [doc, reset]);

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      title: values.title,
      description: values.description,
      category: values.category,
      date: values.date || null,
      media: mediaIds,
      verificationStatus: values.verificationStatus,
      displayOrder: values.displayOrder,
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Achievement draft created', tone: 'success' });
        navigate(`/achievements/${created._id}`, { replace: true });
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
        title={isNew ? 'Create achievement' : (doc?.title || 'Edit achievement')}
        breadcrumbs={[{ label: 'Achievements', to: '/achievements' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/achievements" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back</Link>}
      />

      <ContentEditorShell
        doc={doc} isNew={isNew} isDirty={isDirty}
        isSaving={create.isPending || update.isPending} isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'achievements:create' : 'achievements:update')}
        canPublish={can(permissions, 'achievements:publish')} canArchive={can(permissions, 'achievements:archive')} canDelete={can(permissions, 'achievements:delete')}
        errorMessage={apiError} onSaveDraft={onSave} onDiscard={() => reset()}
        onPublish={async () => {
          try {
            await lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } });
            toast?.pushToast({ title: 'Achievement published', tone: 'success' });
          } catch (err) {
            setApiError(err.message);
          }
        }}
        onUnpublish={() => lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } })}
        onArchive={() => lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } })}
        onRestore={() => lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } })}
        onDelete={async () => { await remove.mutateAsync({ id, body: { version: doc.__v } }); navigate('/achievements', { replace: true }); }}
      >
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ach-title" label="Title" required error={errors.title?.message}><Input id="ach-title" {...register('title')} /></FormField>
            <FormField id="ach-slug" label="Slug" required error={errors.slug?.message}><Input id="ach-slug" disabled={!isNew} {...register('slug')} /></FormField>
            <FormField id="ach-cat" label="Category"><Select id="ach-cat" {...register('category')}><option value="competition">Competition</option><option value="project">Project</option><option value="recognition">Recognition</option><option value="community">Community</option><option value="other">Other</option></Select></FormField>
            <FormField id="ach-date" label="Date (YYYY-MM-DD)"><Input id="ach-date" placeholder="2026-03-15" {...register('date')} /></FormField>
            <FormField id="ach-ver" label="Verification status" hint="Only verified achievements can be published."><Select id="ach-ver" {...register('verificationStatus')}><option value="pending">Pending</option><option value="verified">Verified</option><option value="disputed">Disputed</option></Select></FormField>
            <FormField id="ach-order" label="Display order"><Input id="ach-order" type="number" min="0" className="w-28" {...register('displayOrder')} /></FormField>
          </div>
          <FormField id="ach-desc" label="Description" required error={errors.description?.message}><Textarea id="ach-desc" rows={4} {...register('description')} /></FormField>
          <MediaPicker label="Supporting media" multiple value={mediaIds} onChange={setMediaIds} />
        </Card>
        {!isNew && <RevisionHistory resource="achievements" idOrPage={id} currentDoc={doc} canRollback={can(permissions, 'achievements:update')} isRollingBack={lifecycle.isPending} onRollback={(revisionId) => lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } })} />}
      </ContentEditorShell>

      <VersionConflictDialog isOpen={conflictOpen} onKeepLocal={() => setConflictOpen(false)} onReload={async () => { setConflictOpen(false); await refetch(); }} />
    </div>
  );
}
