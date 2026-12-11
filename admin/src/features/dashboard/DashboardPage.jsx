import { CalendarDays, FolderKanban, GraduationCap, Images, Megaphone, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ErrorState, InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { Badge, Card } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useDashboardSummary } from '../../hooks/useDashboard.js';
import { ADMIN_DATA_SOURCE, API_BASE_URL, isMockMode } from '../../lib/env.js';
import { can } from '../../lib/permissions.js';

function MetricCard({ label, value, icon: Icon, to }) {
  const content = (
    <Card className="flex items-center justify-between gap-3 hover:border-navy/40 dark:hover:border-gold/40">
      <div>
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="mt-1 font-display text-3xl font-semibold text-ink">
          {value === null || value === undefined ? 'Unavailable' : value}
        </p>
      </div>
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-raised text-navy dark:text-gold">
        <Icon size={20} aria-hidden="true" />
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block">{content}</Link> : content;
}

export default function DashboardPage() {
  const { data: authData } = useCurrentAdmin();
  const admin = authData?.administrator;
  const permissions = authData?.permissions ?? [];
  const { data, isLoading, isError, error, refetch } = useDashboardSummary(permissions, Boolean(admin));

  const quickActions = [
    { label: 'Events', to: '/events', permission: 'events:read' },
    { label: 'Media Library', to: '/media', permission: 'media:read' },
    { label: 'Projects', to: '/projects', permission: 'projects:read' },
    { label: 'Team Members', to: '/team/members', permission: 'team:read' },
    { label: 'Security & Sessions', to: '/sessions', permission: null },
  ].filter(item => can(permissions, item.permission));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${admin?.fullName || 'Administrator'}`}
        description="BBS Coding Club administrative overview and system status."
        breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="info">{admin?.role}</Badge>
            <Badge tone={isMockMode ? 'warning' : 'success'}>
              {isMockMode ? 'Mock Mode' : 'API Connected'}
            </Badge>
          </div>
        }
      />

      {data?.isSampleData && (
        <InlineAlert tone="warning" title="Development sample metrics">
          These counts are deterministic sample values for offline UI development.
        </InlineAlert>
      )}

      {isLoading ? (
        <Card><LoadingSkeleton lines={4} /></Card>
      ) : isError ? (
        <ErrorState title="Unable to load dashboard summary" message={error?.message} onRetry={refetch} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Events" value={data?.counts?.events} icon={CalendarDays} to={can(permissions, 'events:read') ? '/events' : null} />
            <MetricCard label="Galleries" value={data?.counts?.galleries} icon={Images} to={can(permissions, 'galleries:read') ? '/galleries' : null} />
            <MetricCard label="Projects" value={data?.counts?.projects} icon={FolderKanban} to={can(permissions, 'projects:read') ? '/projects' : null} />
            <MetricCard label="Team Members" value={data?.counts?.teamMembers} icon={Users} to={can(permissions, 'team:read') ? '/team/members' : null} />
            <MetricCard label="Media Assets" value={data?.counts?.mediaAssets} icon={Images} to={can(permissions, 'media:read') ? '/media' : null} />
            <MetricCard label="Pending Media Verification" value={data?.counts?.pendingMedia} icon={ShieldCheck} to={can(permissions, 'media:read') ? '/media' : null} />
            <MetricCard label="Announcements" value={data?.counts?.announcements} icon={Megaphone} to={can(permissions, 'announcements:read') ? '/announcements' : null} />
            <MetricCard
              label="Current Academic Session"
              value={data?.currentSession?.name ?? 'Not configured'}
              icon={GraduationCap}
              to={can(permissions, 'academic-sessions:read') ? '/academic-sessions' : null}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="font-display text-xl font-semibold text-ink">Quick access</h2>
              <p className="mt-1 text-xs text-muted">Modules available for your current role permissions.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {quickActions.map(action => (
                  <Link
                    key={action.to}
                    to={action.to}
                    className="rounded-md border border-border bg-raised px-3 py-1.5 text-sm font-medium text-ink hover:border-navy dark:hover:border-gold"
                  >
                    {action.label}
                  </Link>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="font-display text-xl font-semibold text-ink">System connectivity</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-4 border-b border-border pb-1.5">
                  <dt className="text-muted">Data source</dt>
                  <dd className="font-medium text-ink">{ADMIN_DATA_SOURCE}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-1.5">
                  <dt className="text-muted">API base URL</dt>
                  <dd className="truncate font-mono text-xs text-ink">{API_BASE_URL}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Draft / Published totals</dt>
                  <dd className="text-ink">
                    {data?.counts?.drafts != null ? `${data.counts.drafts} drafts · ${data.counts.published} published` : 'Available per module'}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
