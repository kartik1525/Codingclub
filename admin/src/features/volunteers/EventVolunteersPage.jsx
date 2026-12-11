import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Input, Select } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

const ASSIGNMENT_STATUSES = ['assigned', 'confirmed', 'declined', 'cancelled', 'completed'];

export default function EventVolunteersPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'event-volunteers:manage');

  const eventFilter = params.get('event') || '';
  const statusFilter = params.get('status') || '';
  const sourceFilter = params.get('assignmentSource') || '';
  const search = params.get('search') || '';

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [form, setForm] = useState({ event: '', volunteerProfile: '', participantName: '', participantEmail: '', responsibility: '', notes: '' });

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data: eventsData } = useCmsList('events', { page: 1, limit: 100 });
  const { data: volunteersData } = useCmsList('volunteers', { page: 1, limit: 100, status: 'active' }, can(permissions, 'volunteers:read'));
  const { data, isLoading, isError, error, refetch } = useCmsList('event-volunteers', {
    page: 1,
    limit: 50,
    ...(eventFilter ? { event: eventFilter } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(sourceFilter ? { assignmentSource: sourceFilter } : {}),
    ...(search ? { search } : {}),
  });
  const { create, update } = useCmsMutations('event-volunteers');

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.event || !form.responsibility.trim()) {
      setFormError('Event and responsibility are required.');
      return;
    }
    try {
      await create.mutateAsync({
        event: form.event,
        ...(form.volunteerProfile ? { volunteerProfile: form.volunteerProfile } : { participantName: form.participantName, participantEmail: form.participantEmail }),
        responsibility: form.responsibility.trim(),
        notes: form.notes.trim() || undefined,
      });
      toast?.pushToast({ title: 'Event volunteer assigned', tone: 'success' });
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Event Volunteer Assignments"
        description="Track permanent-pool and event-specific volunteer assignments independently of participant registration."
        breadcrumbs={[{ label: 'Community & Recruitment' }, { label: 'Event Volunteers' }]}
        actions={canManage && (
          <Button type="button" onClick={() => { setFormError(null); setForm({ event: eventsData?.data?.[0]?._id || '', volunteerProfile: '', participantName: '', participantEmail: '', responsibility: '', notes: '' }); setModalOpen(true); }}>
            <Plus size={16} /> Assign volunteer
          </Button>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'participant',
            label: 'Volunteer',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">{row.participantName}</p>
                <p className="text-xs text-muted">{row.participantEmail}</p>
              </div>
            ),
          },
          { key: 'event', label: 'Event', render: (row) => <span className="text-xs text-ink">{row.event?.title || 'Event'}</span> },
          { key: 'resp', label: 'Responsibility', render: (row) => <span className="text-xs font-medium text-ink">{row.responsibility}</span> },
          { key: 'source', label: 'Source', render: (row) => <Badge>{row.assignmentSource}</Badge> },
          {
            key: 'status',
            label: 'Status',
            render: (row) => canManage ? (
              <Select
                aria-label={`Assignment status for ${row.participantName}`}
                value={row.status}
                onChange={e => update.mutateAsync({ id: row._id, body: { status: e.target.value, version: row.__v } })}
                className="h-8 text-xs"
              >
                {ASSIGNMENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </Select>
            ) : <Badge>{row.status}</Badge>,
          },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={v => updateParam('search', v)}
        searchPlaceholder="Search volunteer or responsibility…"
        filters={
          <>
            <Select aria-label="Event filter" value={eventFilter} onChange={e => updateParam('event', e.target.value)}>
              <option value="">All events</option>
              {(eventsData?.data ?? []).map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
            </Select>
            <Select aria-label="Source filter" value={sourceFilter} onChange={e => updateParam('assignmentSource', e.target.value)}>
              <option value="">All sources</option>
              <option value="permanent_pool">Permanent Pool</option>
              <option value="event_recruitment">Event Recruitment</option>
              <option value="manual">Manual</option>
            </Select>
            <Select aria-label="Status filter" value={statusFilter} onChange={e => updateParam('status', e.target.value)}>
              <option value="">All statuses</option>
              {ASSIGNMENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </>
        }
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Assign Event Volunteer">
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && <InlineAlert tone="error" title="Could not assign">{formError}</InlineAlert>}
          <FormField id="evv-ev" label="Event" required>
            <Select id="evv-ev" value={form.event} onChange={e => setForm(p => ({ ...p, event: e.target.value }))}>
              <option value="">Select event…</option>
              {(eventsData?.data ?? []).map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
            </Select>
          </FormField>
          <FormField id="evv-vol" label="From Permanent Volunteer Pool (optional)">
            <Select id="evv-vol" value={form.volunteerProfile} onChange={e => setForm(p => ({ ...p, volunteerProfile: e.target.value }))}>
              <option value="">Manual entry…</option>
              {(volunteersData?.data ?? []).map(v => <option key={v._id} value={v._id}>{v.fullName} ({v.volunteerCode})</option>)}
            </Select>
          </FormField>
          {!form.volunteerProfile && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="evv-name" label="Volunteer Name" required><Input id="evv-name" value={form.participantName} onChange={e => setForm(p => ({ ...p, participantName: e.target.value }))} /></FormField>
              <FormField id="evv-email" label="Volunteer Email" required><Input id="evv-email" type="email" value={form.participantEmail} onChange={e => setForm(p => ({ ...p, participantEmail: e.target.value }))} /></FormField>
            </div>
          )}
          <FormField id="evv-resp" label="Assigned Responsibility" required>
            <Input id="evv-resp" value={form.responsibility} onChange={e => setForm(p => ({ ...p, responsibility: e.target.value }))} placeholder="Registration Desk" />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>Assign volunteer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
