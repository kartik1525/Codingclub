import { useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

const TEAM_GROUPS = ['president', 'executive', 'leads', 'coordinators', 'other'];

export default function AppointmentsPage() {
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'team:manage');

  const [sessionFilter, setSessionFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState(null);

  const [form, setForm] = useState({
    member: '',
    academicSession: '',
    roleKey: '',
    designation: '',
    academicProgram: '',
    teamGroup: 'leads',
    responsibilitiesText: '',
    displayOrder: 0,
    isActive: true,
    featured: false,
  });

  const { data, isLoading, isError, error, refetch } = useCmsList('team-appointments', {
    page: 1,
    limit: 50,
    ...(sessionFilter ? { academicSession: sessionFilter } : {}),
    ...(groupFilter ? { teamGroup: groupFilter } : {}),
    ...(search ? { search } : {}),
  });
  const { data: membersData } = useCmsList('team-members', { page: 1, limit: 100 });
  const { data: sessionsData } = useCmsList('academic-sessions', { page: 1, limit: 50 });
  const { create, update, lifecycle } = useCmsMutations('team-appointments');

  const members = membersData?.data ?? [];
  const sessions = sessionsData?.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      member: members[0]?._id || '',
      academicSession: sessions.find(s => s.isCurrent)?._id || sessions[0]?._id || '',
      roleKey: '',
      designation: '',
      academicProgram: '',
      teamGroup: 'leads',
      responsibilitiesText: '',
      displayOrder: 0,
      isActive: true,
      featured: false,
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setFormError(null);
    setForm({
      member: row.member?._id || row.member || '',
      academicSession: row.academicSession?._id || row.academicSession || '',
      roleKey: row.roleKey || '',
      designation: row.designation || '',
      academicProgram: row.academicProgram || '',
      teamGroup: row.teamGroup || 'leads',
      responsibilitiesText: (row.responsibilities ?? []).join('\n'),
      displayOrder: row.displayOrder ?? 0,
      isActive: row.isActive !== false,
      featured: Boolean(row.featured),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.member || !form.academicSession || !form.designation.trim() || !form.roleKey.trim()) {
      setFormError('Member, academic session, role key, and designation are required.');
      return;
    }
    const payload = {
      member: form.member,
      academicSession: form.academicSession,
      roleKey: form.roleKey.trim(),
      designation: form.designation.trim(),
      academicProgram: form.academicProgram.trim() || null,
      teamGroup: form.teamGroup,
      responsibilities: form.responsibilitiesText
        ? form.responsibilitiesText.split('\n').map(s => s.trim()).filter(Boolean)
        : [],
      displayOrder: Number(form.displayOrder) || 0,
      isActive: Boolean(form.isActive),
      featured: Boolean(form.featured),
    };
    try {
      if (editing) {
        await update.mutateAsync({ id: editing._id, body: { ...payload, version: editing.__v } });
        toast?.pushToast({ title: 'Appointment updated', tone: 'success' });
      } else {
        await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Appointment created', tone: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leadership Appointments"
        description="Assign team members to academic sessions, designations, and leadership groups."
        breadcrumbs={[{ label: 'Community Management' }, { label: 'Appointments' }]}
        actions={canManage && (
          <Button type="button" onClick={openCreate}>
            <Plus size={16} /> New appointment
          </Button>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'member',
            label: 'Member & Role',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">{row.member?.name || 'Member'}</p>
                <p className="text-xs text-muted">{row.designation}</p>
              </div>
            ),
          },
          {
            key: 'session',
            label: 'Session',
            render: (row) => (
              <span className="text-xs text-ink">
                {row.academicSession?.name || 'Session'}
                {row.academicSession?.isCurrent && <Badge tone="info" className="ml-1.5">Current</Badge>}
              </span>
            ),
          },
          { key: 'group', label: 'Group', render: (row) => <Badge>{row.teamGroup}</Badge> },
          { key: 'active', label: 'Active', render: (row) => <Badge tone={row.isActive ? 'success' : 'neutral'}>{row.isActive ? 'Active' : 'Inactive'}</Badge> },
          { key: 'status', label: 'Publication', render: (row) => <StatusBadge status={row.publicationStatus} /> },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search designations…"
        filters={
          <>
            <Select aria-label="Session filter" value={sessionFilter} onChange={e => setSessionFilter(e.target.value)}>
              <option value="">All sessions</option>
              {sessions.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Select>
            <Select aria-label="Group filter" value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
              <option value="">All groups</option>
              {TEAM_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
            </Select>
          </>
        }
        renderActions={(row) => canManage && (
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => openEdit(row)}>Edit</Button>
            {row.publicationStatus !== 'published' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => lifecycle.mutateAsync({ id: row._id, action: 'publish', body: { version: row.__v } })}
              >
                Publish
              </Button>
            )}
          </div>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Appointment' : 'Create Appointment'}>
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <InlineAlert tone="error" title="Validation error">{formError}</InlineAlert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="appt-member" label="Team Member" required>
              <Select id="appt-member" value={form.member} onChange={e => setForm(p => ({ ...p, member: e.target.value }))}>
                <option value="">Select member…</option>
                {members.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
              </Select>
            </FormField>
            <FormField id="appt-session" label="Academic Session" required>
              <Select id="appt-session" value={form.academicSession} onChange={e => setForm(p => ({ ...p, academicSession: e.target.value }))}>
                <option value="">Select session…</option>
                {sessions.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="appt-designation" label="Designation" required>
              <Input id="appt-designation" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} placeholder="Club President" />
            </FormField>
            <FormField id="appt-rolekey" label="Role Key" required>
              <Input id="appt-rolekey" value={form.roleKey} onChange={e => setForm(p => ({ ...p, roleKey: e.target.value }))} placeholder="president" />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="appt-group" label="Team Group">
              <Select id="appt-group" value={form.teamGroup} onChange={e => setForm(p => ({ ...p, teamGroup: e.target.value }))}>
                {TEAM_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
              </Select>
            </FormField>
            <FormField id="appt-order" label="Display Order">
              <Input id="appt-order" type="number" value={form.displayOrder} onChange={e => setForm(p => ({ ...p, displayOrder: e.target.value }))} />
            </FormField>
          </div>
          <FormField id="appt-program" label="Academic Program">
            <Input id="appt-program" value={form.academicProgram} onChange={e => setForm(p => ({ ...p, academicProgram: e.target.value }))} placeholder="B.Tech CSE" />
          </FormField>
          <FormField id="appt-resp" label="Appointment Responsibilities" hint="One per line">
            <Textarea id="appt-resp" rows={3} value={form.responsibilitiesText} onChange={e => setForm(p => ({ ...p, responsibilitiesText: e.target.value }))} />
          </FormField>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={form.isActive} onChange={e => setForm(p => ({ ...p, isActive: e.target.checked }))} />
              Active appointment
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={form.featured} onChange={e => setForm(p => ({ ...p, featured: e.target.checked }))} />
              Featured on homepage
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending || update.isPending}>
              {editing ? 'Save changes' : 'Create appointment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
