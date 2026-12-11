import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert } from '../../components/feedback/Feedback.jsx';
import { Badge, Card } from '../../components/ui/Primitives.jsx';

export default function ModulePlaceholderPage({
  title,
  group,
  purpose,
  capabilities = [],
  requiredPermissions = [],
  targetBatch = 'Batch 14',
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={purpose}
        breadcrumbs={[{ label: group }, { label: title }]}
        actions={<Badge tone="warning">Scheduled: {targetBatch}</Badge>}
      />

      <InlineAlert tone="info" title={`${title} module is planned for ${targetBatch}`}>
        The route, navigation entry, and permission boundary are configured. Full CRUD and publishing controls will be implemented in {targetBatch}.
      </InlineAlert>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-display text-xl font-semibold text-ink">Intended administrative capabilities</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
            {capabilities.map(item => <li key={item}>{item}</li>)}
          </ul>
        </Card>

        <Card>
          <h2 className="font-display text-xl font-semibold text-ink">Required backend permissions</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {requiredPermissions.length > 0
              ? requiredPermissions.map(perm => <Badge key={perm}>{perm}</Badge>)
              : <span className="text-sm text-muted">Authenticated administrator session</span>}
          </div>
        </Card>
      </div>
    </div>
  );
}
