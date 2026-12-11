import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField, useUnsavedChangesWarning } from '../../components/forms/FormField.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Card, Checkbox, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';
import { MediaPicker } from '../media/MediaPicker.jsx';

const httpsOptional = z.string().trim().refine(v => !v || /^https:\/\//i.test(v), 'Must be a valid HTTPS URL.');

const eventSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(180),
  slug: z.string().trim().toLowerCase().min(1, 'Slug is required.').max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, 'Use lowercase letters, numbers, dots, or hyphens.'),
  summary: z.string().trim().min(1, 'Summary is required.').max(500),
  description: z.string().trim().max(12_000).optional(),
  category: z.enum(['hackathon', 'workshop', 'community', 'contest', 'other']),
  venue: z.string().trim().max(250).optional(),
  startsOn: z.string().trim().optional(),
  endsOn: z.string().trim().optional(),
  scheduleVerification: z.enum(['unconfirmed', 'confirmed']),
  eventWebsiteUrl: httpsOptional.optional(),
  registrationMode: z.enum(['internal', 'external', 'none']),
  registrationEnabled: z.boolean(),
  externalUrl: httpsOptional.optional(),
  registrationFormat: z.enum(['individual', 'team', 'both']).default('individual'),
  minTeamSize: z.coerce.number().int().min(1).max(20).default(2),
  maxTeamSize: z.coerce.number().int().min(1).max(20).default(4),
  maxAttendees: z.string().trim().optional(),
  maxTeams: z.string().trim().optional(),
  approvalMode: z.enum(['automatic', 'manual']).default('automatic'),
  waitlistEnabled: z.boolean().default(false),
  eligibility: z.string().trim().max(1500).optional(),
  instructions: z.string().trim().max(2000).optional(),
  registrationNotice: z.string().trim().max(1000).optional(),
  outcome: z.enum(['unconfirmed', 'completed', 'cancelled', 'postponed']),
  featured: z.boolean(),
  displayOrder: z.coerce.number().int().min(0).max(10_000),
}).refine(v => !(v.registrationMode === 'none' && v.registrationEnabled), {
  message: 'Disable registration when mode is "none".',
  path: ['registrationEnabled'],
}).refine(v => !(v.registrationMode === 'external' && v.registrationEnabled && !v.externalUrl && !v.eventWebsiteUrl), {
  message: 'External registration requires an external registration URL or dedicated event website.',
  path: ['externalUrl'],
});

export default function EventEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];

  const { data: doc, isLoading, refetch } = useCmsDetail('events', id, !isNew);
  const { create, update, lifecycle, remove } = useCmsMutations('events');
  const [coverMedia, setCoverMedia] = useState(null);
  const [posterMedia, setPosterMedia] = useState(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { register, handleSubmit, watch, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: '', slug: '', summary: '', description: '', category: 'workshop',
      venue: '', startsOn: '', endsOn: '', scheduleVerification: 'unconfirmed',
      eventWebsiteUrl: '', registrationMode: 'none', registrationEnabled: false,
      externalUrl: '', registrationFormat: 'individual', minTeamSize: 2, maxTeamSize: 4,
      maxAttendees: '', maxTeams: '', approvalMode: 'automatic', waitlistEnabled: false,
      eligibility: '', instructions: '', registrationNotice: '',
      outcome: 'unconfirmed', featured: false, displayOrder: 0,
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
      category: doc.category || 'workshop',
      venue: doc.venue || '',
      startsOn: doc.schedule?.startsOn || '',
      endsOn: doc.schedule?.endsOn || '',
      scheduleVerification: doc.schedule?.verification || 'unconfirmed',
      eventWebsiteUrl: doc.eventWebsiteUrl || '',
      registrationMode: doc.registration?.mode || 'none',
      registrationEnabled: Boolean(doc.registration?.enabled),
      externalUrl: doc.registration?.externalUrl || '',
      registrationFormat: doc.registration?.format || 'individual',
      minTeamSize: doc.registration?.minTeamSize ?? 2,
      maxTeamSize: doc.registration?.maxTeamSize ?? 4,
      maxAttendees: doc.registration?.maxAttendees ? String(doc.registration.maxAttendees) : '',
      maxTeams: doc.registration?.maxTeams ? String(doc.registration.maxTeams) : '',
      approvalMode: doc.registration?.approvalMode || 'automatic',
      waitlistEnabled: Boolean(doc.registration?.waitlistEnabled),
      eligibility: doc.registration?.eligibility || '',
      instructions: doc.registration?.instructions || '',
      registrationNotice: doc.registration?.notice || '',
      outcome: doc.outcome || 'unconfirmed',
      featured: Boolean(doc.featured),
      displayOrder: doc.displayOrder ?? 0,
    });
    setCoverMedia(doc.coverMedia || null);
    setPosterMedia(doc.posterMedia || null);
  }, [doc, reset]);

  const regMode = watch('registrationMode');
  const regEnabled = watch('registrationEnabled');
  const websiteUrl = watch('eventWebsiteUrl');
  const externalUrl = watch('externalUrl');

  const toPayload = (values) => ({
    ...(isNew ? { slug: values.slug } : {}),
    title: values.title,
    summary: values.summary,
    description: values.description || null,
    category: values.category,
    venue: values.venue || null,
    eventWebsiteUrl: values.eventWebsiteUrl || null,
    schedule: {
      timezone: 'Asia/Kolkata',
      verification: values.scheduleVerification,
      startsOn: values.startsOn || null,
      endsOn: values.endsOn || null,
    },
    registration: {
      mode: values.registrationMode,
      enabled: values.registrationEnabled,
      externalUrl: values.registrationMode === 'external' ? (values.externalUrl || null) : null,
      format: values.registrationFormat,
      minTeamSize: Number(values.minTeamSize) || 2,
      maxTeamSize: Number(values.maxTeamSize) || 4,
      maxAttendees: values.registrationMode === 'internal' && values.maxAttendees ? Number(values.maxAttendees) : null,
      maxTeams: values.registrationMode === 'internal' && values.maxTeams ? Number(values.maxTeams) : null,
      approvalMode: values.approvalMode,
      waitlistEnabled: Boolean(values.waitlistEnabled),
      eligibility: values.eligibility || null,
      instructions: values.instructions || null,
      notice: values.registrationNotice || null,
    },
    coverMedia,
    posterMedia,
    outcome: values.outcome,
    featured: values.featured,
    displayOrder: values.displayOrder,
  });

  const onSave = handleSubmit(async (values) => {
    setApiError(null);
    try {
      const payload = toPayload(values);
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Event draft created', tone: 'success' });
        navigate(`/events/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Draft saved', tone: 'success' });
      }
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  });

  if (!isNew && isLoading) return <LoadingSkeleton lines={6} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isNew ? 'Create event' : (doc?.title || 'Edit event')}
        breadcrumbs={[{ label: 'Events', to: '/events' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={
          <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
            <ArrowLeft size={15} /> Back to events
          </Link>
        }
      />

      <ContentEditorShell
        doc={doc}
        isNew={isNew}
        isDirty={isDirty}
        isSaving={create.isPending || update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={can(permissions, isNew ? 'events:create' : 'events:update')}
        canPublish={can(permissions, 'events:publish')}
        canArchive={can(permissions, 'events:archive')}
        canDelete={can(permissions, 'events:delete')}
        errorMessage={apiError}
        onSaveDraft={onSave}
        onDiscard={() => reset()}
        onPublish={async () => {
          try {
            await lifecycle.mutateAsync({ id, act: 'publish', body: { version: doc.__v } });
            toast?.pushToast({ title: 'Event published', tone: 'success' });
          } catch (err) {
            if (err.isConflict) setConflictOpen(true);
            else setApiError(err.message);
          }
        }}
        onUnpublish={async () => {
          await lifecycle.mutateAsync({ id, act: 'unpublish', body: { version: doc.__v } });
          toast?.pushToast({ title: 'Event unpublished to draft' });
        }}
        onArchive={async () => {
          await lifecycle.mutateAsync({ id, act: 'archive', body: { version: doc.__v } });
          toast?.pushToast({ title: 'Event archived' });
        }}
        onRestore={async () => {
          await lifecycle.mutateAsync({ id, act: 'restore', body: { version: doc.__v } });
          toast?.pushToast({ title: 'Event restored to draft' });
        }}
        onDelete={async () => {
          await remove.mutateAsync({ id, body: { version: doc.__v } });
          toast?.pushToast({ title: 'Event deleted' });
          navigate('/events', { replace: true });
        }}
      >
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Core details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ev-title" label="Event title" required error={errors.title?.message}>
              <Input id="ev-title" {...register('title')} />
            </FormField>
            <FormField id="ev-slug" label="Slug" required error={errors.slug?.message}>
              <Input id="ev-slug" disabled={!isNew} {...register('slug')} />
            </FormField>
            <FormField id="ev-cat" label="Category" required>
              <Select id="ev-cat" {...register('category')}>
                <option value="workshop">Workshop</option>
                <option value="hackathon">Hackathon</option>
                <option value="community">Community</option>
                <option value="contest">Contest</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
            <FormField id="ev-venue" label="Venue">
              <Input id="ev-venue" {...register('venue')} />
            </FormField>
          </div>
          <FormField id="ev-summary" label="Short summary" required error={errors.summary?.message}>
            <Textarea id="ev-summary" rows={2} {...register('summary')} />
          </FormField>
          <FormField id="ev-desc" label="Detailed description">
            <Textarea id="ev-desc" rows={5} {...register('description')} />
          </FormField>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Schedule (Asia/Kolkata) & Outcome</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField id="ev-start" label="Start date (YYYY-MM-DD)">
              <Input id="ev-start" placeholder="2026-09-07" {...register('startsOn')} />
            </FormField>
            <FormField id="ev-end" label="End date (YYYY-MM-DD)">
              <Input id="ev-end" placeholder="2026-09-08" {...register('endsOn')} />
            </FormField>
            <FormField id="ev-sver" label="Schedule verification">
              <Select id="ev-sver" {...register('scheduleVerification')}>
                <option value="unconfirmed">Unconfirmed</option>
                <option value="confirmed">Confirmed</option>
              </Select>
            </FormField>
            <FormField id="ev-outcome" label="Outcome">
              <Select id="ev-outcome" {...register('outcome')}>
                <option value="unconfirmed">Unconfirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="postponed">Postponed</option>
              </Select>
            </FormField>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Event Website & Registration</h2>
          <FormField id="ev-web" label="Dedicated event website URL (optional)" error={errors.eventWebsiteUrl?.message} hint="Remains accessible even after registration closes.">
            <Input id="ev-web" placeholder="https://example.edu/hackathon" {...register('eventWebsiteUrl')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ev-rmode" label="Registration mode">
              <Select id="ev-rmode" {...register('registrationMode')}>
                <option value="none">None (no registration)</option>
                <option value="external">External registration</option>
                <option value="internal">Internal (platform-managed)</option>
              </Select>
            </FormField>
            <div className="flex items-end pb-2">
              <Checkbox label="Registration enabled" disabled={regMode === 'none'} {...register('registrationEnabled')} />
            </div>
          </div>

          {errors.registrationEnabled?.message && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">{errors.registrationEnabled.message}</p>
          )}

          {regMode === 'external' && (
            <FormField id="ev-exturl" label="External registration URL" error={errors.externalUrl?.message} hint="Falls back to the dedicated event website if omitted.">
              <Input id="ev-exturl" placeholder="https://docs.google.com/forms/..." {...register('externalUrl')} />
            </FormField>
          )}

          {regMode === 'internal' && (
            <div className="space-y-4 rounded-md border border-border p-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="ev-rformat" label="Registration format">
                  <Select id="ev-rformat" {...register('registrationFormat')}>
                    <option value="individual">Individual only</option>
                    <option value="team">Team only</option>
                    <option value="both">Individual &amp; Team</option>
                  </Select>
                </FormField>
                <FormField id="ev-rapproval" label="Approval mode">
                  <Select id="ev-rapproval" {...register('approvalMode')}>
                    <option value="automatic">Automatic confirmation</option>
                    <option value="manual">Manual organizer approval</option>
                  </Select>
                </FormField>
                <div className="flex items-end pb-2">
                  <Checkbox label="Enable waitlist when full" {...register('waitlistEnabled')} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <FormField id="ev-max" label="Max attendees">
                  <Input id="ev-max" type="number" min="1" {...register('maxAttendees')} />
                </FormField>
                <FormField id="ev-maxteams" label="Max teams">
                  <Input id="ev-maxteams" type="number" min="1" {...register('maxTeams')} />
                </FormField>
                <FormField id="ev-mint" label="Min team size">
                  <Input id="ev-mint" type="number" min="1" max="20" {...register('minTeamSize')} />
                </FormField>
                <FormField id="ev-maxt" label="Max team size">
                  <Input id="ev-maxt" type="number" min="1" max="20" {...register('maxTeamSize')} />
                </FormField>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="ev-elig" label="Participant eligibility">
                  <Input id="ev-elig" {...register('eligibility')} />
                </FormField>
                <FormField id="ev-inst" label="Registration instructions">
                  <Input id="ev-inst" {...register('instructions')} />
                </FormField>
              </div>
            </div>
          )}

          <FormField id="ev-rnotice" label="Registration notice (optional)">
            <Input id="ev-rnotice" {...register('registrationNotice')} />
          </FormField>

          <div className="rounded-md border border-border bg-raised p-3 text-xs">
            <p className="mb-1.5 font-semibold text-ink">Public CTA Preview:</p>
            <div className="flex flex-wrap items-center gap-2">
              {websiteUrl && <Badge tone="info"><ExternalLink size={12} /> Visit Event Website</Badge>}
              {regMode === 'external' && regEnabled && (externalUrl || websiteUrl) && externalUrl !== websiteUrl && (
                <Badge tone="success">Register for event</Badge>
              )}
              {regMode === 'internal' && <Badge tone="success">{regEnabled ? 'Internal Registration Active' : 'Internal Registration Disabled'}</Badge>}
              {!isNew && regMode === 'internal' && (
                <Link to={`/events/${id}/participants`} className="ml-2 font-medium text-brand-navy underline dark:text-brand-gold">
                  Open Participants &amp; Teams Workspace
                </Link>
              )}
              {!isNew && (
                <Link to={`/events/${id}/attendance`} className="ml-2 font-medium text-brand-navy underline dark:text-brand-gold">
                  Open Attendance &amp; QR Check-in
                </Link>
              )}
              {regMode === 'none' && !websiteUrl && <span className="text-muted">No registration CTA displayed.</span>}
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink">Media & Display</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <MediaPicker label="Cover image" value={coverMedia} defaultCategory="event" onChange={setCoverMedia} />
            <MediaPicker label="Poster image" value={posterMedia} defaultCategory="event" onChange={setPosterMedia} />
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Checkbox label="Featured event" {...register('featured')} />
            <FormField id="ev-order" label="Display order">
              <Input id="ev-order" type="number" min="0" className="w-28" {...register('displayOrder')} />
            </FormField>
          </div>
        </Card>

        {!isNew && (
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Event Volunteers &amp; Recruitment</h2>
            <p className="text-sm text-muted">
              Manage permanent-pool or event-specific volunteer assignments independently of participant registration.
            </p>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link to={`/event-volunteers?event=${id}`} className="font-medium text-brand-navy underline dark:text-brand-gold">
                View event volunteers
              </Link>
              <Link to="/recruitment/drives/new" className="text-muted underline hover:text-ink">
                Create event volunteer drive
              </Link>
            </div>
          </Card>
        )}

        {!isNew && (
          <RevisionHistory
            resource="events"
            idOrPage={id}
            currentDoc={doc}
            canRollback={can(permissions, 'events:update')}
            isRollingBack={lifecycle.isPending}
            onRollback={async (revisionId) => {
              await lifecycle.mutateAsync({ id, act: 'rollback', body: { revisionId, version: doc.__v } });
              toast?.pushToast({ title: 'Restored revision to draft' });
            }}
          />
        )}
      </ContentEditorShell>

      <VersionConflictDialog
        isOpen={conflictOpen}
        onKeepLocal={() => setConflictOpen(false)}
        onReload={async () => {
          setConflictOpen(false);
          await refetch();
        }}
      />
    </div>
  );
}
