import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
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

const ALLOWED_ICONS = ['code-2', 'brain-circuit', 'network', 'trophy', 'terminal', 'cpu', 'globe', 'database', 'shield', 'layers', 'git-branch', 'sparkles'];

const areaSchema = z.object({
  name: z.string().trim().min(1).max(150),
  shortName: z.string().trim().max(80).optional(),
  slug: z.string().trim().toLowerCase().min(1).max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  summary: z.string().trim().min(1).max(500),
  overview: z.string().trim().max(8000).optional(),
  icon: z.enum(ALLOWED_ICONS),
  topicsCsv: z.string().trim().optional(),
  toolsCsv: z.string().trim().optional(),
  displayOrder: z.coerce.number().int().min(0).max(10_000),
});

export default function TechnicalAreaEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { data: doc, isLoading, refetch } = useCmsDetail('technical-areas', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('technical-areas');
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(areaSchema),
    defaultValues: { name: '', shortName: '', slug: '', summary: '', overview: '', icon: 'code-2', topicsCsv: '', toolsCsv: '', displayOrder: 0 },
  });
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      name: doc.name || '', shortName: doc.shortName || '', slug: doc.slug || '',
      summary: doc.summary || '', overview: doc.overview || '', icon: doc.icon || 'code-2',
      topicsCsv: (doc.topics ?? []).join(', '), toolsCsv: (doc.tools ?? []).join(', '), displayOrder: doc.displayOrder ?? 0,
    });
  }, [doc, reset]);

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      name: values.name,
      shortName: values.shortName || null,
      summary: values.summary,
      overview: values.overview || null,
      icon: values.icon,
      topics: values.topicsCsv ? values.topicsCsv.split(',').map(s => s.trim()).filter(Boolean) : [],
      tools: values.toolsCsv ? values.toolsCsv.split(',').map(s => s.trim()).filter(Boolean) : [],
      displayOrder: values.displayOrder,
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Technical area created', tone: 'success' });
        navigate(`/technical-areas/${created._id}`, { replace: true });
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
        title={isNew ? 'Create technical area' : (doc?.name || 'Edit technical area')}
        breadcrumbs={[{ label: 'Technical Areas', to: '/technical-areas' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/technical-areas" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back</Link>}
      />

      <ContentEditorShell
        doc={doc} isNew={isNew} isDirty={isDirty}
        isSaving={create.isPending || update.isPending} isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'technical-areas:create' : 'technical-areas:update')}
        canPublish={can(permissions, 'technical-areas:publish')} canArchive={can(permissions, 'technical-areas:archive')} canDelete={can(permissions, 'technical-areas:delete')}
        errorMessage={apiError} onSaveDraft={onSave} onDiscard={() => reset()}
        onPublish={() => lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } })}
        onUnpublish={() => lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } })}
        onArchive={() => lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } })}
        onRestore={() => lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } })}
        onDelete={async () => { await remove.mutateAsync({ id, body: { version: doc.__v } }); navigate('/technical-areas', { replace: true }); }}
      >
        {!isNew && <InlineAlert tone="info">Slugs are immutable to preserve public <code>/explore?area=...</code> and <code>/departments</code> links.</InlineAlert>}
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ta-name" label="Name" required error={errors.name?.message}><Input id="ta-name" {...register('name')} /></FormField>
            <FormField id="ta-short" label="Short title"><Input id="ta-short" {...register('shortName')} /></FormField>
            <FormField id="ta-slug" label="Slug" required error={errors.slug?.message}><Input id="ta-slug" disabled={!isNew} {...register('slug')} /></FormField>
            <FormField id="ta-icon" label="Approved icon">
              <Select id="ta-icon" {...register('icon')}>
                {ALLOWED_ICONS.map(ic => <option key={ic} value={ic}>{ic}</option>)}
              </Select>
            </FormField>
          </div>
          <FormField id="ta-summary" label="Summary" required error={errors.summary?.message}><Textarea id="ta-summary" rows={2} {...register('summary')} /></FormField>
          <FormField id="ta-overview" label="Detailed overview"><Textarea id="ta-overview" rows={4} {...register('overview')} /></FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ta-topics" label="Topics (comma-separated)"><Input id="ta-topics" {...register('topicsCsv')} /></FormField>
            <FormField id="ta-tools" label="Tools (comma-separated)"><Input id="ta-tools" {...register('toolsCsv')} /></FormField>
          </div>
          <FormField id="ta-order" label="Display order"><Input id="ta-order" type="number" min="0" className="w-28" {...register('displayOrder')} /></FormField>
        </Card>
        {!isNew && <RevisionHistory resource="technical-areas" idOrPage={id} currentDoc={doc} canRollback={can(permissions, 'technical-areas:update')} isRollingBack={lifecycle.isPending} onRollback={(revisionId) => lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } })} />}
      </ContentEditorShell>

      <VersionConflictDialog isOpen={conflictOpen} onKeepLocal={() => setConflictOpen(false)} onReload={async () => { setConflictOpen(false); await refetch(); }} />
    </div>
  );
}
