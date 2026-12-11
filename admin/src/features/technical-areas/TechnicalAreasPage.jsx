import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function TechnicalAreasPage() {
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

  const { data, isLoading, isError, error, refetch } = useCmsList('technical-areas', {
    page: 1, limit: 50, ...(search ? { search } : {}), ...(publicationStatus ? { publicationStatus } : {}),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Technical Areas"
        description="Manage club technical tracks, approved icons, topics, and tools."
        breadcrumbs={[{ label: 'Content Management' }, { label: 'Technical Areas' }]}
        actions={can(permissions, 'technical-areas:create') && (
          <Link to="/technical-areas/new" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy">
            <Plus size={16} /> New area
          </Link>
        )}
      />

      <DataTable
        columns={[
          { key: 'name', label: 'Area', render: (row) => (
            <div>
              <Link to={`/technical-areas/${row._id}`} className="font-medium text-ink hover:underline">{row.name}</Link>
              <p className="text-xs text-muted">{row.slug}</p>
            </div>
          ) },
          { key: 'icon', label: 'Icon', render: (row) => <Badge>{row.icon}</Badge> },
          { key: 'order', label: 'Order', render: (row) => row.displayOrder ?? 0 },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.publicationStatus} /> },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={(v) => updateParam('search', v)}
        filters={
          <Select value={publicationStatus} onChange={(e) => updateParam('publicationStatus', e.target.value)} className="w-40">
            <option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
          </Select>
        }
        renderActions={(row) => <Link to={`/technical-areas/${row._id}`} className="text-xs font-medium text-navy hover:underline dark:text-gold">Edit</Link>}
      />
    </div>
  );
}
