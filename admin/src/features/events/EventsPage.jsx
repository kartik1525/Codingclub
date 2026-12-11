import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function EventsPage() {
  const [params, setParams] = useSearchParams();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];

  const page = Number(params.get('page') || 1);
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const publicationStatus = params.get('publicationStatus') || '';
  const outcome = params.get('outcome') || '';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('events', {
    page,
    limit: 20,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(publicationStatus ? { publicationStatus } : {}),
    ...(outcome ? { outcome } : {}),
  });

  const columns = [
    { key: 'title', label: 'Event', render: (row) => (
      <div>
        <Link to={`/events/${row._id}`} className="font-medium text-ink hover:underline">{row.title}</Link>
        <p className="text-xs text-muted">{row.slug} · {row.category}</p>
      </div>
    ) },
    { key: 'schedule', label: 'Date (IST)', render: (row) => row.schedule?.startsOn || 'Unconfirmed' },
    { key: 'reg', label: 'Registration', render: (row) => <Badge>{row.registration?.mode || 'none'}</Badge> },
    { key: 'outcome', label: 'Outcome', render: (row) => <Badge>{row.outcome || 'unconfirmed'}</Badge> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.publicationStatus} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        description="Manage workshops, hackathons, schedules, dedicated event websites, and registration modes."
        breadcrumbs={[{ label: 'Content Management' }, { label: 'Events' }]}
        actions={can(permissions, 'events:create') && (
          <Link
            to="/events/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy"
          >
            <Plus size={16} aria-hidden="true" /> New event
          </Link>
        )}
      />

      <DataTable
        columns={columns}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={(val) => updateParam('search', val)}
        searchPlaceholder="Search events…"
        pagination={data?.pagination}
        onPageChange={(p) => updateParam('page', String(p))}
        filters={
          <>
            <Select value={category} onChange={(e) => updateParam('category', e.target.value)} className="w-36" aria-label="Filter by category">
              <option value="">All categories</option>
              <option value="hackathon">Hackathon</option>
              <option value="workshop">Workshop</option>
              <option value="community">Community</option>
              <option value="contest">Contest</option>
              <option value="other">Other</option>
            </Select>
            <Select value={publicationStatus} onChange={(e) => updateParam('publicationStatus', e.target.value)} className="w-36" aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </Select>
            <Select value={outcome} onChange={(e) => updateParam('outcome', e.target.value)} className="w-36" aria-label="Filter by outcome">
              <option value="">All outcomes</option>
              <option value="unconfirmed">Unconfirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="postponed">Postponed</option>
            </Select>
          </>
        }
        renderActions={(row) => (
          <Link to={`/events/${row._id}`} className="text-xs font-medium text-navy hover:underline dark:text-gold">
            Edit
          </Link>
        )}
      />
    </div>
  );
}
