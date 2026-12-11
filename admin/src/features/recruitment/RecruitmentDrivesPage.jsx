import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

export default function RecruitmentDrivesPage() {
  const [params, setParams] = useSearchParams();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const search = params.get('search') || '';
  const recruitmentType = params.get('recruitmentType') || '';
  const publicationStatus = params.get('publicationStatus') || '';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('recruitment-drives', {
    page: 1,
    limit: 50,
    ...(search ? { search } : {}),
    ...(recruitmentType ? { recruitmentType } : {}),
    ...(publicationStatus ? { publicationStatus } : {}),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment Drives"
        description="Configure core team, permanent volunteer, and event-specific volunteer drives, forms, criteria, and reviewers."
        breadcrumbs={[{ label: 'Community & Recruitment' }, { label: 'Recruitment Drives' }]}
        actions={can(permissions, 'recruitment:manage') && (
          <Link to="/recruitment/drives/new" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-deep dark:bg-gold dark:text-navy">
            <Plus size={16} /> New drive
          </Link>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'title',
            label: 'Drive',
            render: (row) => (
              <div>
                <Link to={`/recruitment/drives/${row._id}`} className="font-medium text-ink hover:underline">{row.title}</Link>
                <p className="text-xs text-muted">{row.slug}</p>
              </div>
            ),
          },
          { key: 'type', label: 'Type', render: (row) => <Badge>{row.recruitmentType}</Badge> },
          {
            key: 'availability',
            label: 'Availability',
            render: (row) => (
              <Badge tone={row.effectiveStatus === 'open' ? 'success' : row.effectiveStatus === 'scheduled' ? 'info' : 'neutral'}>
                {row.effectiveStatus || row.recruitmentStatus || 'draft'}
              </Badge>
            ),
          },
          {
            key: 'closes',
            label: 'Closes (IST)',
            render: (row) => <span className="text-xs text-muted">{row.closesAt ? new Date(row.closesAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</span>,
          },
          { key: 'status', label: 'Publication', render: (row) => <StatusBadge status={row.publicationStatus} /> },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={v => updateParam('search', v)}
        searchPlaceholder="Search drives…"
        filters={
          <>
            <Select aria-label="Recruitment type" value={recruitmentType} onChange={e => updateParam('recruitmentType', e.target.value)}>
              <option value="">All types</option>
              <option value="CORE_TEAM">Core Team</option>
              <option value="PERMANENT_VOLUNTEER">Permanent Volunteer</option>
              <option value="EVENT_VOLUNTEER">Event Volunteer</option>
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
          <div className="flex items-center gap-2">
            <Link to={`/recruitment/drives/${row._id}`} className="text-xs font-medium text-brand-navy hover:underline dark:text-brand-gold">Edit</Link>
            <Link to={`/recruitment/applications?drive=${row._id}`} className="text-xs text-muted hover:text-ink">Applications</Link>
          </div>
        )}
      />
    </div>
  );
}
