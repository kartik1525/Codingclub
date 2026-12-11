import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function TeamMembersPage() {
  const [params, setParams] = useSearchParams();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const search = params.get('search') || '';
  const publicationStatus = params.get('publicationStatus') || '';
  const visibility = params.get('visibility') || '';
  const page = Number(params.get('page') || 1);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('team-members', {
    page,
    limit: 20,
    ...(search ? { search } : {}),
    ...(publicationStatus ? { publicationStatus } : {}),
    ...(visibility ? { visibility } : {}),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Members"
        description="Manage student member identities, biographies, portraits, and public visibility independently of session roles."
        breadcrumbs={[{ label: 'Community Management' }, { label: 'Team Members' }]}
        actions={can(permissions, 'team:manage') && (
          <Link to="/team/members/new" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy">
            <Plus size={16} /> New member
          </Link>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'name',
            label: 'Member',
            render: (row) => (
              <div className="flex items-center gap-3">
                {row.portrait?.variants?.thumb?.url || row.portrait?.secureUrl ? (
                  <img
                    src={row.portrait?.variants?.thumb?.url || row.portrait?.secureUrl}
                    alt={row.portrait?.altText || row.name}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted font-mono text-xs font-semibold text-ink">
                    {row.initials || row.name?.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <Link to={`/team/members/${row._id}`} className="font-medium text-ink hover:underline">{row.name}</Link>
                  <p className="text-xs text-muted">{row.slug}</p>
                </div>
              </div>
            ),
          },
          {
            key: 'visibility',
            label: 'Visibility',
            render: (row) => <Badge tone={row.visibility === 'public' ? 'info' : 'neutral'}>{row.visibility || 'public'}</Badge>,
          },
          {
            key: 'interests',
            label: 'Interests',
            render: (row) => <span className="text-xs text-muted">{(row.technicalInterests ?? []).slice(0, 3).join(', ') || '—'}</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.publicationStatus} />,
          },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={v => updateParam('search', v)}
        searchPlaceholder="Search members…"
        pagination={data?.pagination}
        onPageChange={p => updateParam('page', String(p))}
        filters={
          <>
            <Select aria-label="Visibility filter" value={visibility} onChange={e => updateParam('visibility', e.target.value)}>
              <option value="">All visibility</option>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </Select>
            <Select aria-label="Publication status" value={publicationStatus} onChange={e => updateParam('publicationStatus', e.target.value)}>
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </Select>
          </>
        }
        renderActions={(row) => (
          <Link to={`/team/members/${row._id}`} className="text-xs font-medium text-brand-navy hover:underline dark:text-brand-gold">
            Edit
          </Link>
        )}
      />
    </div>
  );
}
