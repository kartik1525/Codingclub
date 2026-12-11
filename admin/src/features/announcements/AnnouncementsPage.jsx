import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

function getWindowLabel(row) {
  const now = Date.now();
  const start = row.startsAt ? new Date(row.startsAt).getTime() : null;
  const end = row.expiresAt ? new Date(row.expiresAt).getTime() : null;
  if (end && end <= now) return <Badge tone="danger">Expired</Badge>;
  if (start && start > now) return <Badge tone="info">Scheduled</Badge>;
  return <Badge tone="success">Visible window</Badge>;
}

export default function AnnouncementsPage() {
  const [params, setParams] = useSearchParams();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const search = params.get('search') || '';
  const publicationStatus = params.get('publicationStatus') || '';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('announcements', {
    page: 1, limit: 20, ...(search ? { search } : {}), ...(publicationStatus ? { publicationStatus } : {}),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Manage scheduled, currently visible, and expired club announcements."
        breadcrumbs={[{ label: 'Content Management' }, { label: 'Announcements' }]}
        actions={can(permissions, 'announcements:create') && (
          <Link to="/announcements/new" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy">
            <Plus size={16} /> New announcement
          </Link>
        )}
      />

      <DataTable
        columns={[
          { key: 'title', label: 'Announcement', render: (row) => <Link to={`/announcements/${row._id}`} className="font-medium text-ink hover:underline">{row.title}</Link> },
          { key: 'priority', label: 'Priority', render: (row) => <Badge>{row.priority}</Badge> },
          { key: 'window', label: 'Visibility', render: getWindowLabel },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.publicationStatus} /> },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading} isError={isError} errorMessage={error?.message} onRetry={refetch}
        searchValue={search} onSearchChange={(v) => updateParam('search', v)}
        filters={
          <Select value={publicationStatus} onChange={(e) => updateParam('publicationStatus', e.target.value)} className="w-40">
            <option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
          </Select>
        }
        renderActions={(row) => <Link to={`/announcements/${row._id}`} className="text-xs font-medium text-navy hover:underline dark:text-gold">Edit</Link>}
      />
    </div>
  );
}
