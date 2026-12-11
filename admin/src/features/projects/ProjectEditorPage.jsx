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
import { MediaPicker } from '../media/MediaPicker.jsx';

const httpsOptional = z.string().trim().refine(v => !v || /^https:\/\//i.test(v), 'Must be a valid HTTPS URL.');

const projectSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(180),
  slug: z.string().trim().toLowerCase().min(1, 'Slug is required.').max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  summary: z.string().trim().min(1, 'Summary is required.').max(500),
  description: z.string().trim().max(12_000).optional(),
  category: z.enum(['web', 'hackathon', 'community', 'other']),
  developmentStatus: z.enum(['concept', 'prototype', 'in-development', 'active', 'maintained', 'retired']),
  year: z.string().trim().optional(),
  techStackCsv: z.string().trim().optional(),
  contributorsCsv: z.string().trim().optional(),
  repoUrl: httpsOptional.optional(),
  repoVerified: z.enum(['pending', 'verified', 'disputed']),
  demoUrl: httpsOptional.optional(),
  demoVerified: z.enum(['pending', 'verified', 'disputed']),
  featured: z.boolean(),
  displayOrder: z.coerce.number().int().min(0).max(10_000),
});

export default function ProjectEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];

  const { data: doc, isLoading, refetch } = useCmsDetail('projects', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('projects');
  const [coverMedia, setCoverMedia] = useState(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      title: '', slug: '', summary: '', description: '', category: 'web', developmentStatus: 'prototype',
      year: '', techStackCsv: '', contributorsCsv: '', repoUrl: '', repoVerified: 'pending', demoUrl: '', demoVerified: 'pending',
      featured: false, displayOrder: 0,
    },
  });

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      title: doc.title || '',
      slug: doc.slug || '',
      summary: doc.summary || '',
      description: doc.description || '',
      category: doc.category || 'web',
      developmentStatus: doc.developmentStatus || 'concept',
      year: doc.year ? String(doc.year) : '',
      techStackCsv: (doc.technologyStack ?? []).join(', '),
      contributorsCsv: (doc.contributors ?? []).map(c => c.name).join(', '),
      repoUrl: doc.repository?.url || '',
      repoVerified: doc.repository?.verificationStatus || 'pending',
      demoUrl: doc.demonstration?.url || '',
      demoVerified: doc.demonstration?.verificationStatus || 'pending',
      featured: Boolean(doc.featured),
      displayOrder: doc.displayOrder ?? 0,
    });
    setCoverMedia(doc.coverMedia || null);
  }, [doc, reset]);

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      title: values.title,
      summary: values.summary,
      description: values.description || null,
      category: values.category,
      developmentStatus: values.developmentStatus,
      year: values.year ? Number(values.year) : null,
      technologyStack: values.techStackCsv ? values.techStackCsv.split(',').map(s => s.trim()).filter(Boolean) : [],
      contributors: values.contributorsCsv ? values.contributorsCsv.split(',').map(name => ({ name: name.trim() })).filter(c => c.name) : [],
      coverMedia,
      repository: values.repoUrl ? { url: values.repoUrl, verificationStatus: values.repoVerified, verifiedAt: values.repoVerified === 'verified' ? new Date().toISOString() : null } : null,
      demonstration: values.demoUrl ? { url: values.demoUrl, verificationStatus: values.demoVerified, verifiedAt: values.demoVerified === 'verified' ? new Date().toISOString() : null } : null,
      featured: values.featured,
      displayOrder: values.displayOrder,
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Project draft created', tone: 'success' });
        navigate(`/projects/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Project saved', tone: 'success' });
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
        title={isNew ? 'Create project' : (doc?.title || 'Edit project')}
        breadcrumbs={[{ label: 'Projects', to: '/projects' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back to projects</Link>}
      />

      <ContentEditorShell
        doc={doc}
        isNew={isNew}
        isDirty={isDirty}
        isSaving={create.isPending || update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'projects:create' : 'projects:update')}
        canPublish={can(permissions, 'projects:publish')}
        canArchive={can(permissions, 'projects:archive')}
        canDelete={can(permissions, 'projects:delete')}
        errorMessage={apiError}
        onSaveDraft={onSave}
        onDiscard={() => reset()}
        onPublish={() => lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } })}
        onUnpublish={() => lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } })}
        onArchive={() => lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } })}
        onRestore={() => lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } })}
        onDelete={async () => {
          await remove.mutateAsync({ id, body: { version: doc.__v } });
          navigate('/projects', { replace: true });
        }}
      >
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="proj-title" label="Project title" required error={errors.title?.message}><Input id="proj-title" {...register('title')} /></FormField>
            <FormField id="proj-slug" label="Slug" required error={errors.slug?.message}><Input id="proj-slug" disabled={!isNew} {...register('slug')} /></FormField>
            <FormField id="proj-cat" label="Category">
              <Select id="proj-cat" {...register('category')}>
                <option value="web">Web</option><option value="hackathon">Hackathon</option><option value="community">Community</option><option value="other">Other</option>
              </Select>
            </FormField>
            <FormField id="proj-stage" label="Development status">
              <Select id="proj-stage" {...register('developmentStatus')}>
                <option value="concept">Concept</option><option value="prototype">Prototype</option><option value="in-development">In development</option>
                <option value="active">Active</option><option value="maintained">Maintained</option><option value="retired">Retired</option>
              </Select>
            </FormField>
          </div>
          <FormField id="proj-summary" label="Summary" required error={errors.summary?.message}><Textarea id="proj-summary" rows={2} {...register('summary')} /></FormField>
          <FormField id="proj-desc" label="Description"><Textarea id="proj-desc" rows={4} {...register('description')} /></FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="proj-tech" label="Technology stack (comma-separated)"><Input id="proj-tech" placeholder="React, Node.js, MongoDB" {...register('techStackCsv')} /></FormField>
            <FormField id="proj-contrib" label="Contributors (comma-separated)"><Input id="proj-contrib" placeholder="Student Core Developers" {...register('contributorsCsv')} /></FormField>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Links & Media</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="proj-repo" label="Repository URL (optional)" error={errors.repoUrl?.message}><Input id="proj-repo" placeholder="https://github.com/..." {...register('repoUrl')} /></FormField>
            <FormField id="proj-rver" label="Repository verification"><Select id="proj-rver" {...register('repoVerified')}><option value="pending">Pending</option><option value="verified">Verified</option><option value="disputed">Disputed</option></Select></FormField>
            <FormField id="proj-demo" label="Demonstration URL (optional)" error={errors.demoUrl?.message}><Input id="proj-demo" placeholder="https://..." {...register('demoUrl')} /></FormField>
            <FormField id="proj-dver" label="Demonstration verification"><Select id="proj-dver" {...register('demoVerified')}><option value="pending">Pending</option><option value="verified">Verified</option><option value="disputed">Disputed</option></Select></FormField>
          </div>
          <MediaPicker label="Cover image" value={coverMedia} defaultCategory="project" onChange={setCoverMedia} />
          <div className="flex items-center gap-6">
            <Checkbox label="Featured project" {...register('featured')} />
            <FormField id="proj-order" label="Display order"><Input id="proj-order" type="number" min="0" className="w-28" {...register('displayOrder')} /></FormField>
          </div>
        </Card>

        {!isNew && (
          <RevisionHistory resource="projects" idOrPage={id} currentDoc={doc} canRollback={can(permissions, 'projects:update')} isRollingBack={lifecycle.isPending} onRollback={(revisionId) => lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } })} />
        )}
      </ContentEditorShell>

      <VersionConflictDialog isOpen={conflictOpen} onKeepLocal={() => setConflictOpen(false)} onReload={async () => { setConflictOpen(false); await refetch(); }} />
    </div>
  );
}
