import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Users, XCircle } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { cmsApi } from '../../api/cms-api.js';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Card, Input, Select } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsList } from '../../hooks/useCmsResource.js';
import { useEventOrganizers, useEventRegistrationMutations, useEventRegistrations } from '../../hooks/useEventRegistrations.js';
import { can } from '../../lib/permissions.js';

const REG_STATUSES = ['pending', 'confirmed', 'waitlisted', 'rejected', 'cancelled'];
const ORG_CAPABILITIES = ['view', 'review', 'decide', 'manage', 'export'];

export default function EventParticipantsPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canDecide = can(permissions, 'event-registrations:decide');
  const canManage = can(permissions, 'event-registrations:manage');
  const canExport = can(permissions, 'event-registrations:export');
  const canAssignOrg = can(permissions, 'events:assign-organizers');

  const statusFilter = params.get('status') || '';
  const typeFilter = params.get('registrationType') || '';
  const search = params.get('search') || '';
  const page = Number(params.get('page') || 1);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data: eventDoc } = useCmsDetail('events', id, true);
  const { data: regData, isLoading, isError, error, refetch } = useEventRegistrations(id, {
    page,
    limit: 25,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(typeFilter ? { registrationType: typeFilter } : {}),
    ...(search ? { search } : {}),
  });
  const { data: organizers = [] } = useEventOrganizers(id);
  const { data: usersData } = useCmsList('users', { page: 1, limit: 100 }, canAssignOrg);
  const { transitionStatus, modifyTeam, organizerAction } = useEventRegistrationMutations(id);

  const [confirmAction, setConfirmAction] = useState(null);
  const [teamTarget, setTeamTarget] = useState(null);
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [newOrg, setNewOrg] = useState({ administrator: '', roleLabel: 'Event Coordinator', capabilities: ['view', 'review', 'decide'] });

  const summary = regData?.pagination?.summary;

  const handleExport = async () => {
    try {
      const csv = await cmsApi.exportEventRegistrationsCsv(id, statusFilter ? { status: statusFilter } : {}, { permissions });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `event-${eventDoc?.slug || id}-participants.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast?.pushToast({ title: 'Participants CSV exported', tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    }
  };

  const runTransition = async (regId, status, reason) => {
    try {
      await transitionStatus.mutateAsync({ regId, status, reason });
      toast?.pushToast({ title: `Registration ${status}`, tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    } finally {
      setConfirmAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Participants: ${eventDoc?.title || 'Event'}`}
        description="Manage internal participant registrations, team allocations, waitlists, capacity, and scoped event organizers."
        breadcrumbs={[{ label: 'Events', to: '/events' }, { label: eventDoc?.title || 'Event', to: `/events/${id}` }, { label: 'Participants' }]}
        actions={(
          <div className="flex items-center gap-2">
            {canExport && (
              <Button type="button" variant="secondary" onClick={handleExport}>
                <Download size={15} /> Export CSV
              </Button>
            )}
            <Link to={`/events/${id}/attendance`} className="text-sm font-medium text-brand-navy underline dark:text-brand-gold">
              Attendance &amp; QR Check-in
            </Link>
            <Link to={`/events/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
              <ArrowLeft size={15} /> Event details
            </Link>
          </div>
        )}
      />

      {summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Confirmed Attendees</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {summary.confirmedAttendeesCount ?? 0}
              {summary.maxAttendees != null ? <span className="text-base font-normal text-muted"> / {summary.maxAttendees}</span> : ''}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Confirmed Teams</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {summary.confirmedTeamsCount ?? 0}
              {summary.maxTeams != null ? <span className="text-base font-normal text-muted"> / {summary.maxTeams}</span> : ''}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Pending / Waitlisted</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {(summary.byStatus?.pending?.count ?? 0)} / {(summary.byStatus?.waitlisted?.count ?? 0)}
            </p>
          </Card>
        </div>
      )}

      <DataTable
        columns={[
          {
            key: 'participant',
            label: 'Participant / Team',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">
                  {row.registrationType === 'team' ? `${row.teamName} (${row.participantCount} members)` : row.participants?.[0]?.fullName}
                </p>
                <p className="font-mono text-xs text-muted">
                  {row.referenceNumber} · {row.participants?.map(p => p.email).join(', ')}
                </p>
              </div>
            ),
          },
          { key: 'format', label: 'Format', render: (row) => <Badge>{row.registrationType}</Badge> },
          {
            key: 'status',
            label: 'Status',
            render: (row) => (
              <div className="flex items-center gap-1.5">
                <Badge tone={row.status === 'confirmed' ? 'success' : row.status === 'waitlisted' ? 'warning' : row.status === 'rejected' || row.status === 'cancelled' ? 'error' : 'info'}>
                  {row.status}
                </Badge>
                {row.status === 'waitlisted' && row.waitlistPosition && <span className="font-mono text-xs text-muted">#{row.waitlistPosition}</span>}
              </div>
            ),
          },
        ]}
        rows={regData?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={v => updateParam('search', v)}
        searchPlaceholder="Search name, team, email, or reference…"
        pagination={regData?.pagination}
        onPageChange={p => updateParam('page', String(p))}
        filters={
          <>
            <Select aria-label="Format filter" value={typeFilter} onChange={e => updateParam('registrationType', e.target.value)}>
              <option value="">All formats</option>
              <option value="individual">Individual</option>
              <option value="team">Team</option>
            </Select>
            <Select aria-label="Status filter" value={statusFilter} onChange={e => updateParam('status', e.target.value)}>
              <option value="">All statuses</option>
              {REG_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </>
        }
        renderActions={(row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {canDecide && (row.status === 'pending' || row.status === 'waitlisted') && (
              <Button type="button" size="sm" variant="secondary" onClick={() => runTransition(row._id, 'confirmed')}>
                <CheckCircle2 size={14} /> Confirm
              </Button>
            )}
            {canManage && row.registrationType === 'team' && !['rejected', 'cancelled'].includes(row.status) && (
              <Button type="button" size="sm" variant="ghost" onClick={() => { setTeamTarget(row); setTeamNameDraft(row.teamName || ''); }}>
                <Users size={14} /> Edit team
              </Button>
            )}
            {canDecide && ['pending', 'confirmed', 'waitlisted'].includes(row.status) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmAction({ regId: row._id, status: row.status === 'confirmed' ? 'cancelled' : 'rejected', label: row.status === 'confirmed' ? 'Cancel registration' : 'Reject registration' })}
              >
                <XCircle size={14} /> {row.status === 'confirmed' ? 'Cancel' : 'Reject'}
              </Button>
            )}
          </div>
        )}
      />

      <Card className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">Scoped Event Organizers ({organizers.length})</h2>
        {organizers.map(o => (
          <div key={o._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-sm last:border-0">
            <div>
              <p className="font-medium text-ink">{o.administrator?.fullName || o.administrator?.email}</p>
              <p className="text-xs text-muted">{o.roleLabel || 'Organizer'} · {(o.capabilities ?? []).join(', ')}</p>
            </div>
            {canAssignOrg && (
              <Button type="button" size="sm" variant="ghost" onClick={() => organizerAction.mutateAsync({ action: 'remove', body: { assignmentId: o._id } })}>
                Remove
              </Button>
            )}
          </div>
        ))}
        {canAssignOrg && (
          <div className="space-y-3 border-t border-border pt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select value={newOrg.administrator} onChange={e => setNewOrg(p => ({ ...p, administrator: e.target.value }))}>
                <option value="">Select administrator…</option>
                {(usersData?.data ?? []).map(u => <option key={u._id} value={u._id}>{u.fullName} ({u.role})</option>)}
              </Select>
              <Input placeholder="Role label" value={newOrg.roleLabel} onChange={e => setNewOrg(p => ({ ...p, roleLabel: e.target.value }))} />
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {ORG_CAPABILITIES.map(cap => (
                <label key={cap} className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={newOrg.capabilities.includes(cap)}
                    onChange={() => setNewOrg(p => ({
                      ...p,
                      capabilities: p.capabilities.includes(cap) ? p.capabilities.filter(c => c !== cap) : [...p.capabilities, cap],
                    }))}
                  />
                  {cap}
                </label>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!newOrg.administrator}
              onClick={() => organizerAction.mutateAsync({ action: 'assign', body: newOrg })}
            >
              Assign event organizer
            </Button>
          </div>
        )}
      </Card>

      <Modal open={Boolean(teamTarget)} onClose={() => setTeamTarget(null)} title={`Edit Team: ${teamTarget?.teamName || ''}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!teamTarget || !teamNameDraft.trim()) return;
            await modifyTeam.mutateAsync({ regId: teamTarget._id, body: { teamName: teamNameDraft.trim() } });
            toast?.pushToast({ title: 'Team updated', tone: 'success' });
            setTeamTarget(null);
          }}
          className="space-y-4"
        >
          <FormField id="edit-team-name" label="Team Name" required>
            <Input id="edit-team-name" value={teamNameDraft} onChange={e => setTeamNameDraft(e.target.value)} />
          </FormField>
          <div className="text-xs text-muted">
            Members: {teamTarget?.participants?.map(p => `${p.fullName} (${p.email})`).join(', ')}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTeamTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={modifyTeam.isPending}>Save team</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => confirmAction && runTransition(confirmAction.regId, confirmAction.status)}
        title={`${confirmAction?.label || 'Confirm action'}?`}
        description="Cancelling a confirmed registration atomically releases its reserved attendee and team capacity."
        confirmLabel={confirmAction?.label || 'Confirm'}
        variant="danger"
      />
    </div>
  );
}
