import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, KeyRound, Plus, QrCode, RotateCw, ShieldOff } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { cmsApi } from '../../api/cms-api.js';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, LoadingSkeleton, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Card, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail } from '../../hooks/useCmsResource.js';
import {
  useAttendanceMutations,
  useAttendanceRecords,
  useAttendanceSessions,
  useAttendanceSummary,
  useCheckInCredentials,
  useEligibleAttendees,
} from '../../hooks/useEventAttendance.js';
import { can } from '../../lib/permissions.js';

const QrScannerPanel = lazy(() => import('./QrScannerPanel.jsx'));

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'scanner', label: 'QR Scanner' },
  { id: 'manual', label: 'Manual Check-in' },
  { id: 'records', label: 'Records & Corrections' },
  { id: 'credentials', label: 'QR Credentials' },
];

export default function EventAttendancePage() {
  const { id } = useParams();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'attendance:manage');
  const canCheckIn = can(permissions, 'attendance:check-in');
  const canCheckOut = can(permissions, 'attendance:check-out');
  const canCorrect = can(permissions, 'attendance:correct');
  const canCreds = can(permissions, 'attendance:manage-credentials');
  const canExport = can(permissions, 'attendance:export');

  const [tab, setTab] = useState('overview');
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [scanMode, setScanMode] = useState('check-in');
  const [scanResult, setScanResult] = useState(null);
  const [manualSearch, setManualSearch] = useState('');
  const [recordSearch, setRecordSearch] = useState('');
  const [recordSessionFilter, setRecordSessionFilter] = useState('');

  const [sessionModal, setSessionModal] = useState(false);
  const [newSession, setNewSession] = useState({ title: '', sessionDate: '', requiresCheckOut: false, status: 'open' });
  const [correctTarget, setCorrectTarget] = useState(null);
  const [correctForm, setCorrectForm] = useState({ status: 'present', reason: '', notes: '' });
  const [issuedTokenInfo, setIssuedTokenInfo] = useState(null);

  const { data: eventDoc } = useCmsDetail('events', id, true);
  const { data: summary, isLoading } = useAttendanceSummary(id);
  const { data: sessions = [] } = useAttendanceSessions(id);
  const { data: eligible = [] } = useEligibleAttendees(id, { search: manualSearch }, tab === 'manual' || tab === 'credentials');
  const { data: recordsData, isLoading: recordsLoading, refetch: refetchRecords } = useAttendanceRecords(id, {
    ...(recordSearch ? { search: recordSearch } : {}),
    ...(recordSessionFilter ? { session: recordSessionFilter } : {}),
  }, tab === 'records');
  const { data: credentials = [] } = useCheckInCredentials(id, tab === 'credentials' && canCreds);

  const mutations = useAttendanceMutations(id);

  useEffect(() => {
    if (!selectedSessionId && sessions.length > 0) {
      const openOne = sessions.find(s => s.status === 'open') || sessions[0];
      setSelectedSessionId(openOne._id);
    }
  }, [sessions, selectedSessionId]);

  const handleScanToken = useCallback(async (token) => {
    if (!selectedSessionId) return;
    setScanResult(null);
    try {
      if (scanMode === 'check-out') {
        const res = await mutations.checkOut.mutateAsync({ sessionId: selectedSessionId, body: { method: 'qr', token } });
        setScanResult({
          ok: true,
          tone: res.outcome === 'already_checked_out' ? 'warning' : 'success',
          title: res.outcome === 'already_checked_out' ? 'Already checked out' : 'Check-out successful',
          message: `${res.record?.attendeeName} (${res.record?.attendeeCategory})`,
        });
      } else {
        const res = await mutations.checkIn.mutateAsync({ sessionId: selectedSessionId, body: { method: 'qr', token } });
        setScanResult({
          ok: true,
          tone: res.outcome === 'already_checked_in' ? 'warning' : 'success',
          title: res.outcome === 'already_checked_in' ? 'Already checked in' : 'Check-in successful',
          message: `${res.record?.attendeeName}${res.record?.teamName ? ` · ${res.record.teamName}` : ''}`,
        });
      }
    } catch (err) {
      setScanResult({ ok: false, tone: 'error', title: err.code || 'Scan rejected', message: err.message });
    }
  }, [selectedSessionId, scanMode, mutations.checkIn, mutations.checkOut]);

  const handleExport = async () => {
    try {
      const csv = await cmsApi.attendanceGet(id, 'export', recordSessionFilter ? { session: recordSessionFilter } : {}, {
        permissions,
        actorId: auth?.administrator?._id,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `event-${eventDoc?.slug || id}-attendance.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast?.pushToast({ title: 'Attendance CSV exported', tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    }
  };

  if (isLoading) return <LoadingSkeleton lines={5} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Attendance: ${eventDoc?.title || summary?.event?.title || 'Event'}`}
        description="Manage attendance sessions, QR & manual check-in, optional check-out, corrections, and attendance reports."
        breadcrumbs={[{ label: 'Events', to: '/events' }, { label: eventDoc?.title || 'Event', to: `/events/${id}` }, { label: 'Attendance' }]}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            {canExport && (
              <Button type="button" variant="secondary" onClick={handleExport}>
                <Download size={15} /> Export CSV
              </Button>
            )}
            <Link to={`/events/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
              <ArrowLeft size={15} /> Event details
            </Link>
          </div>
        )}
      />

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2" role="tablist">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              tab === item.id ? 'bg-navy text-white dark:bg-gold dark:text-navy' : 'text-muted hover:bg-surface-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && summary && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs uppercase tracking-wider text-muted">Participants Checked In</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {summary.checkedInParticipants} <span className="text-base font-normal text-muted">/ {summary.confirmedParticipants} ({summary.participantAttendanceRate}%)</span>
              </p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-muted">Volunteers Checked In</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {summary.checkedInVolunteers} <span className="text-base font-normal text-muted">/ {summary.eligibleVolunteers}</span>
              </p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-muted">Confirmed Teams</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">{summary.confirmedTeams}</p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-muted">Not Checked In</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">{summary.participantsNotCheckedIn}</p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-ink">Attendance by Session</h2>
              {(summary.sessions ?? []).map(s => (
                <div key={s._id} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0">
                  <div>
                    <p className="font-medium text-ink">{s.title}</p>
                    <p className="text-xs text-muted">{s.status} {s.requiresCheckOut ? '· check-out required' : ''}</p>
                  </div>
                  <Badge tone="info">{s.presentCount ?? 0} present</Badge>
                </div>
              ))}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-ink">Recent Check-ins</h2>
              {(summary.recentCheckIns ?? []).length === 0 ? (
                <p className="text-sm text-muted">No check-ins recorded yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {summary.recentCheckIns.map(r => (
                    <li key={r._id} className="flex justify-between border-b border-border pb-1.5 last:border-0">
                      <span><strong>{r.attendeeName}</strong> ({r.attendeeCategory}) via {r.checkInMethod}</span>
                      <span className="font-mono text-muted">{new Date(r.checkedInAt).toLocaleTimeString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <Button type="button" onClick={() => setSessionModal(true)}>
                <Plus size={16} /> New attendance session
              </Button>
            </div>
          )}
          <DataTable
            columns={[
              { key: 'title', label: 'Session', render: (row) => <div><p className="font-medium text-ink">{row.title}</p><p className="text-xs text-muted">{row.sessionDate || '—'}</p></div> },
              { key: 'checkout', label: 'Check-out', render: (row) => <Badge>{row.requiresCheckOut ? 'Required' : 'Optional'}</Badge> },
              {
                key: 'status',
                label: 'Status',
                render: (row) => canManage ? (
                  <Select
                    aria-label={`Session status for ${row.title}`}
                    value={row.status}
                    onChange={e => mutations.updateSession.mutateAsync({ sessionId: row._id, body: { status: e.target.value } })}
                    className="h-8 text-xs"
                  >
                    {['scheduled', 'open', 'closed', 'cancelled'].map(st => <option key={st} value={st}>{st}</option>)}
                  </Select>
                ) : <Badge>{row.status}</Badge>,
              },
            ]}
            rows={sessions}
          />
        </div>
      )}

      {tab === 'scanner' && (
        <Suspense fallback={<LoadingSkeleton lines={4} />}>
          <QrScannerPanel
            sessions={sessions}
            selectedSessionId={selectedSessionId}
            onSelectSession={setSelectedSessionId}
            mode={scanMode}
            onModeChange={setScanMode}
            isBusy={mutations.checkIn.isPending || mutations.checkOut.isPending}
            lastResult={scanResult}
            onScanToken={handleScanToken}
          />
        </Suspense>
      )}

      {tab === 'manual' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Target session" value={selectedSessionId} onChange={e => setSelectedSessionId(e.target.value)}>
              <option value="">Select attendance session…</option>
              {sessions.map(s => <option key={s._id} value={s._id}>{s.title} ({s.status})</option>)}
            </Select>
          </div>
          <DataTable
            columns={[
              {
                key: 'name',
                label: 'Attendee',
                render: (row) => (
                  <div>
                    <p className="font-medium text-ink">{row.attendeeName}</p>
                    <p className="text-xs text-muted">{row.teamName ? `Team: ${row.teamName} · ` : ''}{row.roleLabel} {row.referenceNumber ? `· ${row.referenceNumber}` : ''}</p>
                  </div>
                ),
              },
              { key: 'category', label: 'Category', render: (row) => <Badge>{row.attendeeCategory}</Badge> },
            ]}
            rows={eligible}
            rowKey={r => `${r.attendeeCategory}:${r.attendeeKey}`}
            searchValue={manualSearch}
            onSearchChange={setManualSearch}
            searchPlaceholder="Search name, team, or reference…"
            renderActions={(row) => (
              <div className="flex gap-1.5">
                {canCheckIn && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!selectedSessionId || mutations.checkIn.isPending}
                    onClick={async () => {
                      try {
                        const res = await mutations.checkIn.mutateAsync({
                          sessionId: selectedSessionId,
                          body: {
                            method: 'manual',
                            attendeeCategory: row.attendeeCategory,
                            attendeeKey: row.attendeeKey,
                            registrationId: row.registrationId,
                            participantMemberId: row.participantMemberId,
                            volunteerAssignmentId: row.volunteerAssignmentId,
                          },
                        });
                        toast?.pushToast({ title: res.outcome === 'already_checked_in' ? 'Already checked in' : `Checked in ${row.attendeeName}`, tone: res.outcome === 'already_checked_in' ? 'warning' : 'success' });
                      } catch (err) {
                        toast?.pushToast({ title: err.message, tone: 'error' });
                      }
                    }}
                  >
                    <CheckCircle2 size={14} /> Check in
                  </Button>
                )}
                {canCheckOut && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!selectedSessionId || mutations.checkOut.isPending}
                    onClick={async () => {
                      try {
                        const res = await mutations.checkOut.mutateAsync({
                          sessionId: selectedSessionId,
                          body: { method: 'manual', attendeeCategory: row.attendeeCategory, attendeeKey: row.attendeeKey },
                        });
                        toast?.pushToast({ title: res.outcome === 'already_checked_out' ? 'Already checked out' : `Checked out ${row.attendeeName}`, tone: 'success' });
                      } catch (err) {
                        toast?.pushToast({ title: err.message, tone: 'error' });
                      }
                    }}
                  >
                    Check out
                  </Button>
                )}
              </div>
            )}
          />
        </div>
      )}

      {tab === 'records' && (
        <DataTable
          columns={[
            { key: 'attendee', label: 'Attendee', render: (row) => <div><p className="font-medium text-ink">{row.attendeeName}</p><p className="text-xs text-muted">{row.teamName || row.attendeeCategory}</p></div> },
            { key: 'session', label: 'Session', render: (row) => <span className="text-xs">{row.session?.title || '—'}</span> },
            { key: 'method', label: 'Method', render: (row) => <Badge>{row.checkInMethod}</Badge> },
            { key: 'status', label: 'Status', render: (row) => <Badge tone={row.status === 'present' ? 'success' : row.status === 'invalidated' ? 'error' : 'neutral'}>{row.status}</Badge> },
            { key: 'in', label: 'Checked In', render: (row) => <span className="font-mono text-xs text-muted">{new Date(row.checkedInAt).toLocaleString()}</span> },
            { key: 'out', label: 'Checked Out', render: (row) => <span className="font-mono text-xs text-muted">{row.checkedOutAt ? `${new Date(row.checkedOutAt).toLocaleTimeString()} (${row.durationMinutes ?? 0}m)` : '—'}</span> },
          ]}
          rows={recordsData?.data ?? []}
          isLoading={recordsLoading}
          onRetry={refetchRecords}
          searchValue={recordSearch}
          onSearchChange={setRecordSearch}
          filters={
            <Select aria-label="Session filter" value={recordSessionFilter} onChange={e => setRecordSessionFilter(e.target.value)}>
              <option value="">All sessions</option>
              {sessions.map(s => <option key={s._id} value={s._id}>{s.title}</option>)}
            </Select>
          }
          renderActions={(row) => canCorrect && (
            <Button type="button" size="sm" variant="ghost" onClick={() => { setCorrectForm({ status: row.status, reason: '', notes: row.notes || '' }); setCorrectTarget(row); }}>
              Correct
            </Button>
          )}
        />
      )}

      {tab === 'credentials' && (
        <div className="space-y-4">
          {issuedTokenInfo && (
            <InlineAlert tone="warning" title="Generated QR Check-in Token (shown once)">
              <p className="text-sm">
                For <strong>{issuedTokenInfo.credential?.attendeeName}</strong>: <code className="rounded bg-surface-muted px-2 py-0.5 font-mono text-xs">{issuedTokenInfo.token}</code>
              </p>
            </InlineAlert>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-ink">Issue Pass for Eligible Attendee</h2>
              {eligible.slice(0, 20).map(e => (
                <div key={`${e.attendeeCategory}:${e.attendeeKey}`} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0">
                  <div>
                    <p className="font-medium text-ink">{e.attendeeName}</p>
                    <p className="text-xs text-muted">{e.attendeeCategory} {e.teamName ? `· ${e.teamName}` : ''}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        const res = await mutations.issueCredential.mutateAsync({ attendeeCategory: e.attendeeCategory, attendeeKey: e.attendeeKey, rotateExisting: true });
                        setIssuedTokenInfo(res);
                        toast?.pushToast({ title: 'QR credential issued', tone: 'success' });
                      } catch (err) {
                        toast?.pushToast({ title: err.message, tone: 'error' });
                      }
                    }}
                  >
                    <QrCode size={14} /> Issue / Rotate
                  </Button>
                </div>
              ))}
            </Card>
            <Card className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-ink">Issued Credentials ({credentials.length})</h2>
              {credentials.map(c => (
                <div key={c._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-sm last:border-0">
                  <div>
                    <p className="font-medium text-ink">{c.attendeeName}</p>
                    <p className="font-mono text-xs text-muted">{c.tokenPrefix}… · {c.status}</p>
                  </div>
                  {c.status === 'active' && (
                    <div className="flex gap-1.5">
                      <Button type="button" size="sm" variant="ghost" onClick={async () => setIssuedTokenInfo(await mutations.rotateCredential.mutateAsync(c._id))}>
                        <RotateCw size={14} /> Rotate
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => mutations.revokeCredential.mutateAsync({ credentialId: c._id, body: { reason: 'Revoked by organizer' } })}>
                        <ShieldOff size={14} /> Revoke
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      <Modal open={sessionModal} onClose={() => setSessionModal(false)} title="Create Attendance Session">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newSession.title.trim()) return;
            await mutations.createSession.mutateAsync(newSession);
            toast?.pushToast({ title: 'Attendance session created', tone: 'success' });
            setSessionModal(false);
          }}
          className="space-y-4"
        >
          <FormField id="as-title" label="Session Title" required>
            <Input id="as-title" value={newSession.title} onChange={e => setNewSession(p => ({ ...p, title: e.target.value }))} placeholder="Hackathon Day 1 Check-in" />
          </FormField>
          <FormField id="as-date" label="Session Date (IST)">
            <Input id="as-date" type="date" value={newSession.sessionDate} onChange={e => setNewSession(p => ({ ...p, sessionDate: e.target.value }))} />
          </FormField>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={newSession.requiresCheckOut} onChange={e => setNewSession(p => ({ ...p, requiresCheckOut: e.target.checked }))} />
            Require check-out
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSessionModal(false)}>Cancel</Button>
            <Button type="submit">Create session</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(correctTarget)} onClose={() => setCorrectTarget(null)} title={`Correct Attendance: ${correctTarget?.attendeeName || ''}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!correctForm.reason.trim()) return;
            await mutations.correctRecord.mutateAsync({ recordId: correctTarget._id, body: correctForm });
            toast?.pushToast({ title: 'Attendance record corrected', tone: 'success' });
            setCorrectTarget(null);
          }}
          className="space-y-4"
        >
          <FormField id="cor-status" label="Status">
            <Select id="cor-status" value={correctForm.status} onChange={e => setCorrectForm(p => ({ ...p, status: e.target.value }))}>
              {['present', 'absent', 'excused', 'invalidated'].map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </FormField>
          <FormField id="cor-reason" label="Correction Reason" required>
            <Textarea id="cor-reason" rows={2} required value={correctForm.reason} onChange={e => setCorrectForm(p => ({ ...p, reason: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCorrectTarget(null)}>Cancel</Button>
            <Button type="submit">Save correction</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
