import { AlertTriangle, Archive, CheckCircle2, Clock, FileEdit, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { Badge } from './Primitives.jsx';

const STATUS_MAP = {
  draft: { label: 'Draft', tone: 'neutral', Icon: FileEdit },
  published: { label: 'Published', tone: 'success', Icon: CheckCircle2 },
  archived: { label: 'Archived', tone: 'warning', Icon: Archive },
  pending: { label: 'Pending verification', tone: 'warning', Icon: Clock },
  verified: { label: 'Verified', tone: 'success', Icon: CheckCircle2 },
  rejected: { label: 'Rejected', tone: 'danger', Icon: XCircle },
  disputed: { label: 'Disputed', tone: 'danger', Icon: AlertTriangle },
  active: { label: 'Active', tone: 'success', Icon: CheckCircle2 },
  suspended: { label: 'Suspended', tone: 'warning', Icon: ShieldAlert },
  deactivated: { label: 'Deactivated', tone: 'danger', Icon: XCircle },
  'pending-deletion': { label: 'Pending deletion', tone: 'danger', Icon: Trash2 },
};

export function StatusBadge({ status }) {
  const entry = STATUS_MAP[status] ?? { label: String(status || 'Unknown'), tone: 'neutral', Icon: FileEdit };
  const { label, tone, Icon } = entry;
  return (
    <Badge tone={tone}>
      <Icon size={13} aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
