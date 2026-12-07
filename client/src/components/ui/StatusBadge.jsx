import { CircleHelp } from 'lucide-react';
import { titleCase } from '@/lib/utils';
import { Badge } from './Badge';
import { STATUS_META } from './statusMeta';

export function StatusBadge({ status, className }) {
  const meta = STATUS_META[status] || {
    label: titleCase(status || 'unknown'),
    icon: CircleHelp,
    variant: 'soft',
    tone: 'neutral',
  };
  return (
    <Badge variant={meta.variant} tone={meta.tone} icon={meta.icon} className={className}>
      <span className="sr-only">Status: </span>
      {meta.label}
    </Badge>
  );
}
