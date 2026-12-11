import { useState } from 'react';
import { Copy, KeyRound, Plus, ShieldAlert, UserX } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cmsApi } from '../../api/cms-api.js';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, InlineAlert, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Input, Select } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { cmsKeys, useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

const ROLES = ['ADMIN', 'EDITOR', 'VIEWER'];

export default function AdministratorsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const currentUserId = auth?.administrator?._id;
  const canManage = can(permissions, 'admins:manage');
  const canTransfer = can(permissions, 'ownership:transfer');

  const [createOpen, setCreateOpen] = useState(false);
  const [createdSecret, setCreatedSecret] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferPassword, setTransferPassword] = useState('');
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [form, setForm] = useState({ fullName: '', email: '', role: 'EDITOR' });

  const { data, isLoading, isError, error, refetch } = useCmsList('users', { page: 1, limit: 50 });
  const { create } = useCmsMutations('users');

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.fullName.trim() || !form.email.trim()) {
      setFormError('Full name and email are required.');
      return;
    }
    try {
      const result = await create.mutateAsync({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
      });
      setCreatedSecret({
        email: result.administrator?.email || form.email,
        temporaryPassword: result.temporaryPassword,
      });
      setCreateOpen(false);
      setForm({ fullName: '', email: '', role: 'EDITOR' });
      toast?.pushToast({ title: 'Administrator provisioned', tone: 'success' });
    } catch (err) {
      setFormError(err.message);
    }
  };

  const runUserAction = async (id, act, body, successMessage) => {
    try {
      await cmsApi.adminUserAction(id, act, body, { permissions });
      await queryClient.invalidateQueries({ queryKey: cmsKeys.all('users') });
      toast?.pushToast({ title: successMessage, tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!transferTarget || !transferPassword) return;
    setFormError(null);
    try {
      await cmsApi.adminUserAction(transferTarget._id, 'transfer', {
        targetId: transferTarget._id,
        password: transferPassword,
      }, { permissions });
      setTransferTarget(null);
      setTransferPassword('');
      await queryClient.invalidateQueries();
      toast?.pushToast({ title: 'Super Admin ownership transferred', tone: 'success' });
    } catch (err) {
      setFormError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrators"
        description="Provision accounts, update roles, suspend access, revoke active sessions, or transfer Super Admin ownership."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Administrators' }]}
        actions={canManage && (
          <Button type="button" onClick={() => { setFormError(null); setCreateOpen(true); }}>
            <Plus size={16} /> Provision administrator
          </Button>
        )}
      />

      {createdSecret?.temporaryPassword && (
        <InlineAlert tone="warning" title="One-time temporary password">
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              Share this temporary password securely with <strong>{createdSecret.email}</strong>. They will be forced to change it on first login:{' '}
              <code className="rounded bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                {createdSecret.temporaryPassword}
              </code>
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(createdSecret.temporaryPassword);
                  toast?.pushToast({ title: 'Temporary password copied', tone: 'success' });
                }}
              >
                <Copy size={14} /> Copy
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCreatedSecret(null)}>Dismiss</Button>
            </div>
          </div>
        </InlineAlert>
      )}

      <DataTable
        columns={[
          {
            key: 'name',
            label: 'Administrator',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">
                  {row.fullName}
                  {row._id === currentUserId && <Badge tone="info" className="ml-2">You</Badge>}
                </p>
                <p className="text-xs text-muted">{row.email}</p>
              </div>
            ),
          },
          {
            key: 'role',
            label: 'Role',
            render: (row) => (
              canManage && row.role !== 'SUPER_ADMIN' && row._id !== currentUserId ? (
                <Select
                  aria-label={`Role for ${row.fullName}`}
                  value={row.role}
                  onChange={e => runUserAction(row._id, 'role', { role: e.target.value }, `Role updated to ${e.target.value}`)}
                  className="h-8 text-xs"
                >
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </Select>
              ) : (
                <Badge tone={row.role === 'SUPER_ADMIN' ? 'warning' : 'neutral'}>{row.role}</Badge>
              )
            ),
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => (
              <Badge tone={row.status === 'active' ? 'success' : 'error'}>{row.status}</Badge>
            ),
          },
          {
            key: 'lastLogin',
            label: 'Last Login',
            render: (row) => <span className="text-xs text-muted">{row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : 'Never'}</span>,
          },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        renderActions={(row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {canManage && row._id !== currentUserId && row.role !== 'SUPER_ADMIN' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => runUserAction(
                    row._id,
                    'status',
                    { status: row.status === 'active' ? 'suspended' : 'active' },
                    row.status === 'active' ? 'Account suspended' : 'Account reactivated',
                  )}
                >
                  <UserX size={14} /> {row.status === 'active' ? 'Suspend' : 'Activate'}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setRevokeTarget(row)}>
                  <KeyRound size={14} /> Revoke sessions
                </Button>
              </>
            )}
            {canTransfer && row._id !== currentUserId && row.status === 'active' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => { setFormError(null); setTransferPassword(''); setTransferTarget(row); }}
              >
                <ShieldAlert size={14} /> Transfer ownership
              </Button>
            )}
          </div>
        )}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Provision Administrator">
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && <InlineAlert tone="error" title="Could not create administrator">{formError}</InlineAlert>}
          <FormField id="adm-name" label="Full Name" required>
            <Input id="adm-name" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} />
          </FormField>
          <FormField id="adm-email" label="Email Address" required>
            <Input id="adm-email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
          </FormField>
          <FormField id="adm-role" label="Assigned Role">
            <Select id="adm-role" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>Create administrator</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(transferTarget)} onClose={() => setTransferTarget(null)} title="Transfer Super Admin Ownership">
        <form onSubmit={handleTransfer} className="space-y-4">
          <InlineAlert tone="warning" title="Irreversible privilege change">
            Transferring ownership promotes <strong>{transferTarget?.fullName}</strong> to `SUPER_ADMIN` and demotes your own account to `ADMIN`.
          </InlineAlert>
          {formError && <InlineAlert tone="error" title="Transfer failed">{formError}</InlineAlert>}
          <FormField id="transfer-pw" label="Confirm your current password" required>
            <Input
              id="transfer-pw"
              type="password"
              value={transferPassword}
              onChange={e => setTransferPassword(e.target.value)}
              autoComplete="current-password"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm ownership transfer</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(revokeTarget)}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={async () => {
          if (!revokeTarget) return;
          await runUserAction(revokeTarget._id, 'revoke-sessions', {}, `Revoked all sessions for ${revokeTarget.fullName}`);
          setRevokeTarget(null);
        }}
        title={`Revoke sessions for ${revokeTarget?.fullName || 'administrator'}?`}
        description="This immediately terminates all active cookie sessions for this administrator."
        confirmLabel="Revoke sessions"
        variant="danger"
      />
    </div>
  );
}
