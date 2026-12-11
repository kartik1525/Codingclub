import { CalendarClock, ClipboardList, HandHeart, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { Badge, Card } from '../../components/ui/Primitives.jsx';
import { isMockMode } from '../../lib/env.js';
import { useRecruitmentSummary } from '../../hooks/useRecruitment.js';

export default function RecruitmentOverviewPage() {
  const { data: summary, isLoading, isError, error } = useRecruitmentSummary();

  if (isLoading) return <LoadingSkeleton lines={5} />;
  if (isError) return <InlineAlert tone="error" title="Could not load recruitment summary">{error?.message}</InlineAlert>;

  const stats = [
    { label: 'Active Drives', value: summary?.activeDrives ?? 0, icon: ClipboardList, to: '/recruitment/drives' },
    { label: 'Awaiting Review', value: summary?.awaitingReview ?? 0, icon: CalendarClock, to: '/recruitment/applications?status=submitted' },
    { label: 'Active Permanent Volunteers', value: summary?.activeVolunteers ?? 0, icon: HandHeart, to: '/volunteers' },
    { label: 'Event Assignments', value: summary?.activeEventAssignments ?? 0, icon: Users, to: '/event-volunteers' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment & Community Overview"
        description="Monitor core team, permanent volunteer, and event-specific volunteer pipelines. WhatsApp community participation requires no application."
        breadcrumbs={[{ label: 'Community & Recruitment' }, { label: 'Overview' }]}
      />

      {import.meta.env.DEV && isMockMode && (
        <InlineAlert tone="info" title="Fictional development mock data">
          Displaying deterministic fictional recruitment metrics for offline CMS development.
        </InlineAlert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <Link key={item.label} to={item.to} className="block">
              <Card className="transition hover:border-navy dark:hover:border-gold">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted">{item.label}</span>
                  <Icon size={16} className="text-muted" aria-hidden="true" />
                </div>
                <p className="mt-2 font-display text-3xl font-semibold text-ink">{item.value}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-ink">Applications by Pathway</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Core Team</dt><dd className="font-mono font-semibold text-ink">{summary?.applicationsByType?.CORE_TEAM ?? 0}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Permanent Volunteers</dt><dd className="font-mono font-semibold text-ink">{summary?.applicationsByType?.PERMANENT_VOLUNTEER ?? 0}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Event-Specific Volunteers</dt><dd className="font-mono font-semibold text-ink">{summary?.applicationsByType?.EVENT_VOLUNTEER ?? 0}</dd></div>
          </dl>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-ink">Upcoming Recruitment Deadlines</h2>
          {summary?.upcomingDeadlines?.length ? (
            <ul className="space-y-2 text-sm">
              {summary.upcomingDeadlines.map(d => (
                <li key={d._id} className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-0">
                  <Link to={`/recruitment/drives/${d._id}`} className="font-medium text-ink hover:underline">{d.title}</Link>
                  <Badge tone="info">{d.closesAt ? new Date(d.closesAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Open'}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No open drives with upcoming deadlines.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
