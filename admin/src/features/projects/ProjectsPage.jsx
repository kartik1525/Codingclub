import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];

  const page = Number(params.get('page') || 1);
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const publicationStatus = params.get('publicationStatus') || '';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('projects', {
    page,
    limit: 20,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(publicationStatus ? { publicationStatus } : {}),
  });

  const columns = [
    { key: 'title', label: 'Project', render: (row) => (
      <div>
        <Link to={`/projects/${row._id}`} className="font-medium text-ink hover:underline">{row.title}</Link>
        <p className="text-xs text-muted">{row.slug} · {row.category}</p>
      </div>
    ) },
    { key: 'devStatus', label: 'Stage', render: (row) => <Badge>{row.developmentStatus}</Badge> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.publicationStatus} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage student software builds, technology stacks, and verified repository/demo links."
        breadcrumbs={[{ label: 'Content Management' }, { label: 'Projects' }]}
        actions={can(permissions, 'projects:create') && (
          <Link to="/projects/new" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy">
            <Plus size={16} /> New project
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
        searchPlaceholder="Search projects…"
        pagination={data?.pagination}
        onPageChange={(p) => updateParam('page', String(p))}
        filters={
          <>
            <Select value={category} onChange={(e) => updateParam('category', e.target.value)} className="w-36">
              <option value="">All categories</option>
              <option value="web">Web</option>
              <option value="hackathon">Hackathon</option>
              <option value="community">Community</option>
              <option value="other">Other</option>
            </Select>
            <Select value={publicationStatus} onChange={(e) => updateParam('publicationStatus', e.target.value)} className="w-36">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </Select>
          </>
        }
        renderActions={(row) => <Link to={`/projects/${row._id}`} className="text-xs font-medium text-navy hover:underline dark:text-gold">Edit</Link>}
      />
    </div>
  );
}
