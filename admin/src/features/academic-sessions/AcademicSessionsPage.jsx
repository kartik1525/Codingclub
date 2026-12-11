import { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Input, Textarea } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function AcademicSessionsPage() {
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'academic-sessions:manage');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activateTarget, setActivateTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', startsOn: '', endsOn: '', description: '' });

  const { data, isLoading, isError, error, refetch } = useCmsList('academic-sessions', { page: 1, limit: 50 });
  const { create, update, lifecycle } = useCmsMutations('academic-sessions');

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({ name: '', slug: '', startsOn: '', endsOn: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setFormError(null);
    setForm({
      name: row.name || '',
      slug: row.slug || '',
      startsOn: row.startsOn ? String(row.startsOn).slice(0, 10) : '',
      endsOn: row.endsOn ? String(row.endsOn).slice(0, 10) : '',
      description: row.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name.trim() || !form.slug.trim()) {
      setFormError('Session name and slug are required.');
      return;
    }
    const payload = {
      ...(editing ? {} : { slug: form.slug.trim().toLowerCase() }),
      name: form.name.trim(),
      startsOn: form.startsOn || null,
      endsOn: form.endsOn || null,
      description: form.description.trim() || null,
    };
    try {
      if (editing) {
        await update.mutateAsync({ id: editing._id, body: { ...payload, version: editing.__v } });
        toast?.pushToast({ title: 'Session updated', tone: 'success' });
      } else {
        await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Session created', tone: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleActivate = async () => {
    if (!activateTarget) return;
    try {
      await lifecycle.mutateAsync({ id: activateTarget._id, action: 'activate', body: { version: activateTarget.__v } });
      toast?.pushToast({ title: `${activateTarget.name} is now the active session`, tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    } finally {
      setActivateTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Sessions"
        description="Manage current and historical club terms. Activating a session atomically transitions the single current session while preserving historical appointments."
        breadcrumbs={[{ label: 'Community Management' }, { label: 'Academic Sessions' }]}
        actions={canManage && (
          <Button type="button" onClick={openCreate}>
            <Plus size={16} /> New session
          </Button>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'name',
            label: 'Session',
            render: (row) => (
              <div className="flex items-center gap-2">
                <div>
                  <p className="font-medium text-ink">{row.name}</p>
                  <p className="text-xs text-muted">{row.slug}</p>
                </div>
                {row.isCurrent && <Badge tone="success">Current</Badge>}
              </div>
            ),
          },
          {
            key: 'dates',
            label: 'Period',
            render: (row) => (
              <span className="text-xs text-muted">
                {row.startsOn ? String(row.startsOn).slice(0, 10) : '—'} → {row.endsOn ? String(row.endsOn).slice(0, 10) : '—'}
              </span>
            ),
          },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.publicationStatus} /> },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        renderActions={(row) => canManage && (
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => openEdit(row)}>Edit</Button>
            {!row.isCurrent && row.publicationStatus !== 'archived' && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setActivateTarget(row)}>
                <CheckCircle2 size={14} /> Activate
              </Button>
            )}
            {!row.isCurrent && row.publicationStatus !== 'archived' && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => lifecycle.mutateAsync({ id: row._id, action: 'archive', body: { version: row.__v } })}
              >
                Archive
              </Button>
            )}
          </div>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Academic Session' : 'Create Academic Session'}>
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <InlineAlert tone="error" title="Validation error">{formError}</InlineAlert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="sess-name" label="Session Name" required>
              <Input id="sess-name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="2025-26" />
            </FormField>
            <FormField id="sess-slug" label="Slug" required>
              <Input id="sess-slug" value={form.slug} disabled={Boolean(editing)} onChange={e => setForm(p => ({ ...p, slug: e.target.value }))} placeholder="2025-26" />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="sess-start" label="Starts On">
              <Input id="sess-start" type="date" value={form.startsOn} onChange={e => setForm(p => ({ ...p, startsOn: e.target.value }))} />
            </FormField>
            <FormField id="sess-end" label="Ends On">
              <Input id="sess-end" type="date" value={form.endsOn} onChange={e => setForm(p => ({ ...p, endsOn: e.target.value }))} />
            </FormField>
          </div>
          <FormField id="sess-desc" label="Description">
            <Textarea id="sess-desc" rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending || update.isPending}>
              {editing ? 'Save changes' : 'Create session'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(activateTarget)}
        onCancel={() => setActivateTarget(null)}
        onConfirm={handleActivate}
        title={`Activate ${activateTarget?.name || 'session'}?`}
        description="Only one academic session can be current at a time. The previous current session will become historical without deleting its appointments."
        confirmLabel="Activate session"
        isBusy={lifecycle.isPending}
      />
    </div>
  );
}
