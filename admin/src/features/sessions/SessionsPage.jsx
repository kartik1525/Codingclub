import { useState } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, ErrorState, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { Badge, Button, Card } from '../../components/ui/Primitives.jsx';
import { useLogoutAll, useRevokeSession, useSessions } from '../../hooks/useAuth.js';

function formatTimestamp(value) {
  if (!value) return 'Not available';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not available' : d.toLocaleString();
}

export default function SessionsPage() {
  const { data, isLoading, isError, error, refetch } = useSessions(true);
  const revokeMutation = useRevokeSession();
  const logoutAllMutation = useLogoutAll();
  const toast = useToast();
  const navigate = useNavigate();

  const [pendingRevoke, setPendingRevoke] = useState(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const sessions = data?.items ?? [];

  const handleRevoke = async () => {
    if (!pendingRevoke) return;
    try {
      await revokeMutation.mutateAsync(pendingRevoke.id);
      toast?.pushToast({ title: 'Session revoked', message: 'That session can no longer access the CMS.' });
    } catch (err) {
      toast?.pushToast({ title: 'Unable to revoke session', message: err?.message, tone: 'error' });
    } finally {
      setPendingRevoke(null);
    }
  };

  const handleLogoutAll = async () => {
    try {
      await logoutAllMutation.mutateAsync();
      navigate('/login', { replace: true });
    } finally {
      setConfirmLogoutAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Sessions"
        description="Active administrator sessions for your account."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Security & Sessions' }]}
        actions={
          <Button variant="danger" size="sm" onClick={() => setConfirmLogoutAll(true)}>
            <LogOut size={14} aria-hidden="true" /> Sign out all sessions
          </Button>
        }
      />

      {isLoading ? (
        <Card><LoadingSkeleton lines={4} /></Card>
      ) : isError ? (
        <ErrorState title="Unable to load sessions" message={error?.message} onRetry={refetch} />
      ) : (
        <div className="space-y-3">
          {sessions.map(session => (
            <Card key={session.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{session.device || 'Browser session'}</span>
                  {session.current && <Badge tone="success">Current session</Badge>}
                </div>
                <p className="text-xs text-muted">
                  Created: {formatTimestamp(session.createdAt)} · Last activity: {formatTimestamp(session.lastUsedAt)} · Expires: {formatTimestamp(session.expiresAt)}
                </p>
              </div>
              {!session.current && (
                <Button variant="secondary" size="sm" onClick={() => setPendingRevoke(session)}>
                  <Trash2 size={14} aria-hidden="true" /> Revoke
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingRevoke)}
        title="Revoke session?"
        description="This will immediately sign out the selected device."
        confirmLabel="Revoke session"
        isBusy={revokeMutation.isPending}
        onConfirm={handleRevoke}
        onCancel={() => setPendingRevoke(null)}
      />

      <ConfirmDialog
        isOpen={confirmLogoutAll}
        title="Sign out of all sessions?"
        description="Every active session for your account, including this one, will be terminated."
        confirmLabel="Sign out everywhere"
        isBusy={logoutAllMutation.isPending}
        onConfirm={handleLogoutAll}
        onCancel={() => setConfirmLogoutAll(false)}
      />
    </div>
  );
}
