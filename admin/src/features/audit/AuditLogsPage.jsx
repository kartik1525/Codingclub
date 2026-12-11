import { useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Badge, Input, Select } from '../../components/ui/Primitives.jsx';
import { useCmsList } from '../../hooks/useCmsResource.js';

export default function AuditLogsPage() {
  const [params, setParams] = useSearchParams();
  const action = params.get('action') || '';
  const targetType = params.get('targetType') || '';
  const outcome = params.get('outcome') || '';
  const page = Number(params.get('page') || 1);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('audit-logs', {
    page,
    limit: 25,
    ...(action ? { action } : {}),
    ...(targetType ? { targetType } : {}),
    ...(outcome ? { outcome } : {}),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Read-only record of administrative authentication, publication, and configuration events."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Audit Logs' }]}
      />

      <DataTable
        columns={[
          {
            key: 'time',
            label: 'Timestamp',
            render: (row) => <span className="font-mono text-xs text-muted">{new Date(row.createdAt).toLocaleString()}</span>,
          },
          {
            key: 'actor',
            label: 'Actor',
            render: (row) => (
              <div>
                <p className="text-sm font-medium text-ink">{row.actor?.fullName || row.actorEmail || 'System'}</p>
                <p className="text-xs text-muted">{row.actor?.role || ''}</p>
              </div>
            ),
          },
          {
            key: 'action',
            label: 'Action',
            render: (row) => <span className="font-mono text-xs font-medium text-ink">{row.action}</span>,
          },
          {
            key: 'target',
            label: 'Target',
            render: (row) => (
              <span className="text-xs text-muted">
                {row.targetType || '—'}{row.targetId ? ` (${String(row.targetId).slice(0, 12)})` : ''}
              </span>
            ),
          },
          {
            key: 'outcome',
            label: 'Outcome',
            render: (row) => (
              <Badge tone={row.outcome === 'success' ? 'success' : row.outcome === 'denied' ? 'warning' : 'error'}>
                {row.outcome}
              </Badge>
            ),
          },
          {
            key: 'requestId',
            label: 'Request ID',
            render: (row) => <span className="font-mono text-[11px] text-muted">{row.requestId || '—'}</span>,
          },
        ]}
        rows={data?.data ?? []}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        pagination={data?.pagination}
        onPageChange={p => updateParam('page', String(p))}
        filters={
          <>
            <Input
              aria-label="Filter by action"
              placeholder="Action (e.g. content.publish)"
              value={action}
              onChange={e => updateParam('action', e.target.value)}
              className="w-52"
            />
            <Select aria-label="Target type filter" value={targetType} onChange={e => updateParam('targetType', e.target.value)}>
              <option value="">All targets</option>
              <option value="Event">Event</option>
              <option value="Gallery">Gallery</option>
              <option value="Project">Project</option>
              <option value="Media">Media</option>
              <option value="TeamMember">TeamMember</option>
              <option value="TeamAppointment">TeamAppointment</option>
              <option value="AcademicSession">AcademicSession</option>
              <option value="PageContent">PageContent</option>
              <option value="SiteSettings">SiteSettings</option>
              <option value="Administrator">Administrator</option>
            </Select>
            <Select aria-label="Outcome filter" value={outcome} onChange={e => updateParam('outcome', e.target.value)}>
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
              <option value="denied">Denied</option>
            </Select>
          </>
        }
      />
    </div>
  );
}
