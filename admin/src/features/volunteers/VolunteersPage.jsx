import { useState } from 'react';
import { CalendarPlus, Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { cmsApi } from '../../api/cms-api.js';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Input, Select } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { useRecruitmentMutations } from '../../hooks/useRecruitment.js';
import { can } from '../../lib/permissions.js';

const VOLUNTEER_STATUSES = ['active', 'inactive', 'suspended', 'alumni', 'resigned'];

export default function VolunteersPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'volunteers:manage');
  const canAssign = can(permissions, 'volunteers:assign');
  const canExport = can(permissions, 'applications:export');

  const search = params.get('search') || '';
  const status = params.get('status') || '';
  const [selectedId, setSelectedId] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignForm, setAssignForm] = useState({ event: '', responsibility: '', notes: '' });
  const [assignError, setAssignError] = useState(null);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('volunteers', {
    page: 1,
    limit: 50,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  });
  const { data: detail } = useCmsDetail('volunteers', selectedId, Boolean(selectedId));
  const { data: eventsData } = useCmsList('events', { page: 1, limit: 100 });
  const { update } = useCmsMutations('volunteers');
  const { assignVolunteerToEvent } = useRecruitmentMutations();

  const handleExport = async () => {
    try {
      const csv = await cmsApi.exportRecruitmentCsv('volunteers', {}, { permissions });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'permanent-volunteers.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast?.pushToast({ title: 'Volunteers CSV exported', tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setAssignError(null);
    if (!assignForm.event || !assignForm.responsibility.trim()) {
      setAssignError('Event and responsibility are required.');
      return;
    }
    try {
      await assignVolunteerToEvent.mutateAsync({
        volunteerId: assignTarget._id,
        body: { event: assignForm.event, responsibility: assignForm.responsibility.trim(), notes: assignForm.notes.trim() || undefined },
      });
      toast?.pushToast({ title: 'Volunteer assigned to event', tone: 'success' });
      setAssignTarget(null);
    } catch (err) {
      setAssignError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permanent Volunteers"
        description="Private directory of approved club volunteers. Never exposed through public website APIs."
        breadcrumbs={[{ label: 'Community & Recruitment' }, { label: 'Permanent Volunteers' }]}
        actions={canExport && (
          <Button type="button" variant="secondary" onClick={handleExport}>
            <Download size={15} /> Export CSV
          </Button>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'name',
            label: 'Volunteer',
            render: (row) => (
              <div>
                <button type="button" onClick={() => setSelectedId(row._id)} className="font-medium text-ink hover:underline">{row.fullName}</button>
                <p className="font-mono text-xs text-muted">{row.volunteerCode} · {row.email}</p>
              </div>
            ),
          },
          { key: 'skills', label: 'Skills', render: (row) => <span className="text-xs text-muted">{(row.skills ?? []).slice(0, 3).join(', ') || '—'}</span> },
          {
            key: 'status',
            label: 'Status',
            render: (row) => canManage ? (
              <Select
                aria-label={`Status for ${row.fullName}`}
                value={row.status}
                onChange={e => update.mutateAsync({ id: row._id, body: { status: e.target.value, version: row.__v } })}
                className="h-8 text-xs"
              >
                {VOLUNTEER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
        searchPlaceholder="Search volunteers…"
        filters={
          <Select aria-label="Status filter" value={status} onChange={e => updateParam('status', e.target.value)}>
            <option value="">All statuses</option>
            {VOLUNTEER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </Select>
        }
        renderActions={(row) => (
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedId(row._id)}>Details</Button>
            {canAssign && row.status === 'active' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setAssignError(null);
                  setAssignForm({ event: eventsData?.data?.[0]?._id || '', responsibility: row.preferredResponsibilities?.[0] || '', notes: '' });
                  setAssignTarget(row);
                }}
              >
                <CalendarPlus size={14} /> Assign event
              </Button>
            )}
          </div>
        )}
      />

      <Modal open={Boolean(selectedId)} onClose={() => setSelectedId(null)} title={detail?.profile?.fullName || 'Volunteer Details'}>
        {detail?.profile && (
          <div className="space-y-4 text-sm">
            <p className="font-mono text-xs text-muted">{detail.profile.volunteerCode} · {detail.profile.email}</p>
            <p><strong>Availability:</strong> {detail.profile.availability || '—'}</p>
            <p><strong>Preferred Responsibilities:</strong> {(detail.profile.preferredResponsibilities ?? []).join(', ') || '—'}</p>
            <div className="border-t border-border pt-3">
              <p className="font-semibold text-ink">Event Assignments ({detail.assignments?.length ?? 0})</p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {(detail.assignments ?? []).map(a => (
                  <li key={a._id} className="flex justify-between">
                    <span>{a.event?.title || 'Event'} — {a.responsibility}</span>
                    <Badge>{a.status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title={`Assign ${assignTarget?.fullName || 'Volunteer'} to Event`}>
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {assignError && <InlineAlert tone="error" title="Assignment failed">{assignError}</InlineAlert>}
          <FormField id="asg-ev" label="Event" required>
            <Select id="asg-ev" value={assignForm.event} onChange={e => setAssignForm(p => ({ ...p, event: e.target.value }))}>
              <option value="">Select event…</option>
              {(eventsData?.data ?? []).map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
            </Select>
          </FormField>
          <FormField id="asg-resp" label="Responsibility" required>
            <Input id="asg-resp" value={assignForm.responsibility} onChange={e => setAssignForm(p => ({ ...p, responsibility: e.target.value }))} placeholder="Registration Desk" />
          </FormField>
          <FormField id="asg-notes" label="Notes">
            <Input id="asg-notes" value={assignForm.notes} onChange={e => setAssignForm(p => ({ ...p, notes: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={assignVolunteerToEvent.isPending}>Assign volunteer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
