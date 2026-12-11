import { CheckCircle2, Circle, Clock, XCircle } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from './StatusBadge';

const ORDERED_MILESTONES = [
  'Submitted',
  'Under Review',
  'Approved',
  'Assigned',
  'Ongoing',
  'Resolved',
  'Closed',
];

export function StatusTimeline({ currentStatus, history = [] }) {
  const isRejected = currentStatus === 'Rejected';
  const currentIdx = ORDERED_MILESTONES.indexOf(currentStatus);

  return (
    <div className="cf-stack">
      <div className="cf-table-wrap" style={{ paddingBottom: 8 }}>
        <div className="cf-stepper">
          {ORDERED_MILESTONES.map((step, idx) => {
            const completed = !isRejected && currentIdx >= idx;
            const active = !isRejected && currentIdx === idx;
            const rejectedDot = isRejected && idx === 1;
            return (
              <div key={step} className="cf-step-item">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                  <div className={`cf-step-dot ${rejectedDot ? 'rejected' : completed ? 'done' : ''}`}>
                    {rejectedDot ? <XCircle size={15} /> : completed ? <CheckCircle2 size={15} /> : <Circle size={11} />}
                  </div>
                  <span style={{ marginTop: 6, fontSize: 11, fontWeight: active ? 700 : 500, color: active ? 'var(--cf-teal)' : 'var(--cf-text-muted)' }}>
                    {step}
                  </span>
                </div>
                {idx < ORDERED_MILESTONES.length - 1 && (
                  <div className={`cf-step-line ${!isRejected && currentIdx > idx ? 'done' : ''}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="cf-stack-sm">
        {history.length === 0 ? (
          <p className="cf-muted">No status updates recorded yet.</p>
        ) : (
          history.map((entry) => (
            <div key={entry.id} className="cf-card cf-card-soft" style={{ padding: 12, display: 'flex', gap: 12 }}>
              <Clock size={16} style={{ color: 'var(--cf-teal)', marginTop: 2, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div className="cf-between">
                  <div className="cf-flex">
                    {entry.previous_status && (
                      <>
                        <StatusBadge status={entry.previous_status} />
                        <span className="cf-muted" style={{ margin: 0 }}>→</span>
                      </>
                    )}
                    <StatusBadge status={entry.new_status} />
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(entry.created_at)}</span>
                </div>
                {entry.remarks && <p style={{ margin: '6px 0 0', fontSize: 13 }}>{entry.remarks}</p>}
                {entry.updater && (
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--cf-text-muted)' }}>
                    Updated by <strong>{entry.updater.full_name}</strong> ({entry.updater.role})
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
