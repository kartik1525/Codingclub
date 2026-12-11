import { Download } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { cmsApi } from '../../api/cms-api.js';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { Badge, Button, Select } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';

const STATUSES = ['submitted', 'under_review', 'shortlisted', 'interview_scheduled', 'waitlisted', 'approved', 'rejected', 'withdrawn'];

export default function ApplicationsPage({ assignedOnly = false }) {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canExport = can(permissions, 'applications:export');

  const search = params.get('search') || '';
  const drive = params.get('drive') || '';
  const recruitmentType = params.get('recruitmentType') || '';
  const status = params.get('status') || '';
  const page = Number(params.get('page') || 1);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data: drivesData } = useCmsList('recruitment-drives', { page: 1, limit: 50 });
  const { data, isLoading, isError, error, refetch } = useCmsList('recruitment-applications', {
    page,
    limit: 25,
    ...(search ? { search } : {}),
    ...(drive ? { drive } : {}),
    ...(recruitmentType ? { recruitmentType } : {}),
    ...(status ? { status } : {}),
  });

  const handleExport = async () => {
    try {
      const csv = await cmsApi.exportRecruitmentCsv('recruitment-applications', {
        ...(drive ? { drive } : {}),
        ...(status ? { status } : {}),
      }, { permissions });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'recruitment-applications.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast?.pushToast({ title: 'Applications CSV exported', tone: 'success' });
    } catch (err) {
      toast?.pushToast({ title: err.message, tone: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={assignedOnly ? 'Assigned Reviews' : 'Recruitment Applications'}
        description="Review submitted applications within your authorized recruitment scope."
        breadcrumbs={[{ label: 'Community & Recruitment' }, { label: assignedOnly ? 'Assigned Reviews' : 'Applications' }]}
        actions={canExport && (
          <Button type="button" variant="secondary" onClick={handleExport}>
            <Download size={15} /> Export CSV
          </Button>
        )}
      />

      <DataTable
        columns={[
          {
            key: 'applicant',
            label: 'Applicant',
            render: (row) => (
              <div>
                <Link to={`/recruitment/applications/${row._id}`} className="font-medium text-ink hover:underline">
                  {row.applicant?.fullName}
                </Link>
                <p className="font-mono text-xs text-muted">{row.referenceNumber}</p>
              </div>
            ),
          },
          { key: 'drive', label: 'Drive', render: (row) => <span className="text-xs text-ink">{row.drive?.title || row.recruitmentType}</span> },
          { key: 'positions', label: 'Preferred', render: (row) => <span className="text-xs text-muted">{(row.preferredPositions ?? []).join(', ') || '—'}</span> },
          {
            key: 'score',
            label: 'Score',
            render: (row) => row.aggregateScore?.evaluationCount > 0
              ? <span className="font-mono text-xs">{row.aggregateScore.averageScore}/{row.aggregateScore.maxPossibleScore} ({row.aggregateScore.evaluationCount})</span>
              : <span className="text-xs text-muted">—</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => (
              <Badge tone={row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'error' : row.status === 'shortlisted' ? 'info' : 'neutral'}>
                {row.status}
              </Badge>
            ),
          },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        searchValue={search}
        onSearchChange={v => updateParam('search', v)}
        searchPlaceholder="Search name or reference…"
        pagination={data?.pagination}
        onPageChange={p => updateParam('page', String(p))}
        filters={
          <>
            <Select aria-label="Filter by drive" value={drive} onChange={e => updateParam('drive', e.target.value)}>
              <option value="">All drives</option>
              {(drivesData?.data ?? []).map(d => <option key={d._id} value={d._id}>{d.title}</option>)}
            </Select>
            <Select aria-label="Filter by type" value={recruitmentType} onChange={e => updateParam('recruitmentType', e.target.value)}>
              <option value="">All types</option>
              <option value="CORE_TEAM">Core Team</option>
              <option value="PERMANENT_VOLUNTEER">Permanent Volunteer</option>
              <option value="EVENT_VOLUNTEER">Event Volunteer</option>
            </Select>
            <Select aria-label="Filter by status" value={status} onChange={e => updateParam('status', e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </>
        }
        renderActions={(row) => (
          <Link to={`/recruitment/applications/${row._id}`} className="text-xs font-medium text-brand-navy hover:underline dark:text-brand-gold">
            Review
          </Link>
        )}
      />
    </div>
  );
}
