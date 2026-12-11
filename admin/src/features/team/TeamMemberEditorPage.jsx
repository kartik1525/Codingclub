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

const memberSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  slug: z.string().trim().toLowerCase().min(1, 'Slug is required').max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  initials: z.string().trim().max(4).optional(),
  biography: z.string().trim().max(3000).optional(),
  responsibilitiesText: z.string().trim().optional(),
  interestsCsv: z.string().trim().optional(),
  visibility: z.enum(['public', 'private']),
});

export default function TeamMemberEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { data: doc, isLoading, refetch } = useCmsDetail('team-members', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('team-members');
  const [portrait, setPortrait] = useState(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      slug: '',
      initials: '',
      biography: '',
      responsibilitiesText: '',
      interestsCsv: '',
      visibility: 'public',
    },
  });
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    reset({
      name: doc.name || '',
      slug: doc.slug || '',
      initials: doc.initials || '',
      biography: doc.biography || '',
      responsibilitiesText: (doc.responsibilities ?? []).join('\n'),
      interestsCsv: (doc.technicalInterests ?? []).join(', '),
      visibility: doc.visibility || 'public',
    });
    setPortrait(doc.portrait ?? null);
  }, [doc, reset]);

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    const payload = {
      ...(isNew ? { slug: values.slug } : {}),
      name: values.name,
      initials: values.initials?.trim() || null,
      biography: values.biography?.trim() || null,
      portrait: portrait?._id ?? portrait ?? null,
      responsibilities: values.responsibilitiesText
        ? values.responsibilitiesText.split('\n').map(s => s.trim()).filter(Boolean)
        : [],
      technicalInterests: values.interestsCsv
        ? values.interestsCsv.split(',').map(s => s.trim()).filter(Boolean)
        : [],
      visibility: values.visibility,
    };

    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Team member created', tone: 'success' });
        navigate(`/team/members/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Member draft saved', tone: 'success' });
      }
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  });

  const runLifecycle = async (act, label) => {
    setApiError(null);
    try {
      await lifecycle.mutateAsync({ id, action: act, body: { version: doc.__v } });
      toast?.pushToast({ title: label, tone: 'success' });
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  };

  if (!isNew && isLoading) return <LoadingSkeleton lines={5} />;
  const canManage = can(permissions, 'team:manage');

  return (
    <div className="space-y-6">
      <PageHeader
        title={isNew ? 'New Team Member' : (doc?.name || 'Edit Team Member')}
        breadcrumbs={[{ label: 'Team Members', to: '/team/members' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={<Link to="/team/members" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back</Link>}
      />

      <ContentEditorShell
        doc={doc}
        isNew={isNew}
        isDirty={isDirty}
        isSaving={create.isPending || update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={canManage}
        canPublish={canManage}
        canArchive={canManage}
        canDelete={canManage}
        errorMessage={apiError}
        onSaveDraft={onSave}
        onPublish={() => runLifecycle('publish', 'Member profile published')}
        onUnpublish={() => runLifecycle('unpublish', 'Member profile unpublished')}
        onArchive={() => runLifecycle('archive', 'Member profile archived')}
        onRestore={() => runLifecycle('restore', 'Member profile restored')}
        onDelete={async () => {
          await remove.mutateAsync({ id, body: { version: doc.__v } });
          toast?.pushToast({ title: 'Member deleted', tone: 'success' });
          navigate('/team/members');
        }}
      >
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="member-name" label="Full Name" error={errors.name?.message} required>
              <Input id="member-name" disabled={!canManage} {...register('name')} />
            </FormField>
            <FormField id="member-slug" label="Slug" error={errors.slug?.message} required>
              <Input id="member-slug" disabled={!canManage || !isNew} {...register('slug')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="member-initials" label="Fallback Initials" hint="Shown if portrait is unavailable" error={errors.initials?.message}>
              <Input id="member-initials" maxLength={4} disabled={!canManage} {...register('initials')} />
            </FormField>
            <FormField id="member-visibility" label="Public Visibility" error={errors.visibility?.message}>
              <Select id="member-visibility" disabled={!canManage} {...register('visibility')}>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </Select>
            </FormField>
          </div>

          <FormField id="member-bio" label="Biography" error={errors.biography?.message}>
            <Textarea id="member-bio" rows={4} disabled={!canManage} {...register('biography')} />
          </FormField>

          <FormField id="member-resp" label="Responsibilities" hint="One responsibility per line" error={errors.responsibilitiesText?.message}>
            <Textarea id="member-resp" rows={3} disabled={!canManage} {...register('responsibilitiesText')} />
          </FormField>

          <FormField id="member-interests" label="Technical Interests" hint="Comma-separated" error={errors.interestsCsv?.message}>
            <Input id="member-interests" disabled={!canManage} {...register('interestsCsv')} />
          </FormField>

          <MediaPicker
            label="Member Portrait"
            category="team"
            value={portrait}
            disabled={!canManage}
            onChange={(val) => setPortrait(val)}
          />
        </Card>

        {!isNew && (
          <RevisionHistory
            resource="team-members"
            idOrPage={id}
            currentPublishedRevision={doc?.publishedRevision}
            canRollback={canManage}
            version={doc?.__v}
            onRollbackSuccess={() => refetch()}
          />
        )}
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
