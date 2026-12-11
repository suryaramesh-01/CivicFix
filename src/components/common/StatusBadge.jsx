import { AlertTriangle, Clock } from 'lucide-react';
import { PRIORITY_BADGE_CLASS, STATUS_BADGE_CLASS } from '@/lib/constants';
import { cn, isComplaintOverdue } from '@/lib/utils';

export function StatusBadge({ status, className = '' }) {
  return (
    <span className={cn('cf-badge', STATUS_BADGE_CLASS[status] || 'cf-badge-default', className)}>
      {status}
    </span>
  );
}

export function PriorityBadge({ priority, className = '' }) {
  return (
    <span
      className={cn('cf-badge', PRIORITY_BADGE_CLASS[priority] || 'cf-badge-info', className)}
      style={{ textTransform: 'uppercase' }}
    >
      {priority === 'urgent' && <AlertTriangle size={11} />}
      {priority}
    </span>
  );
}

export function OverdueBadge({ complaint }) {
  if (!isComplaintOverdue(complaint)) return null;
  return (
    <span className="cf-badge cf-badge-danger">
      <Clock size={11} />
      Overdue
    </span>
  );
}
