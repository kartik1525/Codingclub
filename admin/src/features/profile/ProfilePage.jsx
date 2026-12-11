import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Button, Card } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin, useLogout } from '../../hooks/useAuth.js';

function formatDate(value) {
  if (!value) return 'Not recorded';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not recorded' : d.toLocaleString();
}

export default function ProfilePage() {
  const { data } = useCurrentAdmin();
  const logoutMutation = useLogout();
  const navigate = useNavigate();
  const admin = data?.administrator;
  const permissions = data?.permissions ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Your administrator account details and security actions."
        breadcrumbs={[{ label: 'Administration' }, { label: 'My Profile' }]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-display text-xl font-semibold text-ink">Account identity</h2>
          <dl className="mt-4 divide-y divide-border text-sm">
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Full name</dt>
              <dd className="font-medium text-ink">{admin?.fullName}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Email</dt>
              <dd className="font-medium text-ink">{admin?.email}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Role</dt>
              <dd><Badge tone="info">{admin?.role}</Badge></dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Account status</dt>
              <dd><StatusBadge status={admin?.status || 'active'} /></dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Last sign-in</dt>
              <dd className="text-ink">{formatDate(admin?.lastLoginAt)}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2.5">
              <dt className="text-muted">Account created</dt>
              <dd className="text-ink">{formatDate(admin?.createdAt)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-ink">Security actions</h2>
          <p className="text-xs text-muted">
            Granted {permissions.length} permission(s) by your {admin?.role} role.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link
              to="/change-password"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-raised"
            >
              <KeyRound size={15} aria-hidden="true" /> Change password
            </Link>
            <Link
              to="/sessions"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-raised"
            >
              <ShieldCheck size={15} aria-hidden="true" /> Manage active sessions
            </Link>
            <Button
              variant="secondary"
              onClick={async () => {
                await logoutMutation.mutateAsync();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
