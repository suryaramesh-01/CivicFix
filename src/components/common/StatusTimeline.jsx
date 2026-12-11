import { CheckCircle2, Circle, Clock, XCircle } from 'lucide-react';
import { buildMediaUrl } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from './StatusBadge';

const ORDERED_MILESTONES = [
  'Submitted',
  'Under Review',
  'Approved',
  'Assigned',
  'Ongoing',
  'Resolution Submitted',
  'Resolved',
  'Closed',
];

const LIFECYCLE_STAGES = [
  { key: 'Complaint Submitted', title: 'Complaint Submitted', statuses: ['Submitted'] },
  { key: 'Admin Review', title: 'Admin Review', statuses: ['Under Review'] },
  { key: 'Approved', title: 'Approved', statuses: ['Approved'] },
  { key: 'Department Assigned', title: 'Department Assigned', statuses: ['Assigned'] },
  { key: 'Work Started', title: 'Work Started', statuses: ['Ongoing'] },
  { key: 'Work in Progress', title: 'Work in Progress', statuses: [] },
  { key: 'Resolution Submitted', title: 'Resolution Submitted', statuses: ['Resolution Submitted'] },
  { key: 'Admin Verified', title: 'Admin Verified', statuses: [] },
  { key: 'Problem Resolved', title: 'Problem Resolved', statuses: ['Resolved'] },
  { key: 'Citizen Confirmation', title: 'Citizen Confirmation', statuses: [] },
  { key: 'Complaint Closed', title: 'Complaint Closed', statuses: ['Closed'] },
];

function matchStageEntry(stage, history, media = []) {
  // Prefer exact stage_label match (latest occurrence)
  const matching = history.filter((h) => {
    if (h.stage_label === stage.key) return true;
    if (stage.key === 'Complaint Submitted' && h.new_status === 'Submitted') return true;
    if (stage.key === 'Admin Review' && h.new_status === 'Under Review') return true;
    if (stage.key === 'Approved' && h.new_status === 'Approved') return true;
    if (stage.key === 'Department Assigned' && h.new_status === 'Assigned') return true;
    if (stage.key === 'Work Started' && h.new_status === 'Ongoing' && h.stage_label !== 'Work in Progress' && h.stage_label !== 'Resolution Rejected') return true;
    if (stage.key === 'Work in Progress' && h.stage_label === 'Work in Progress') return true;
    if (stage.key === 'Resolution Submitted' && h.new_status === 'Resolution Submitted') return true;
    if (stage.key === 'Admin Verified' && (h.stage_label === 'Admin Verified' || h.new_status === 'Resolved')) return true;
    if (stage.key === 'Problem Resolved' && (h.stage_label === 'Problem Resolved' || h.new_status === 'Resolved')) return true;
    if (stage.key === 'Citizen Confirmation' && (h.stage_label === 'Citizen Confirmation' || h.stage_label === 'Citizen Confirmation & Complaint Closed' || h.new_status === 'Closed')) return true;
    if (stage.key === 'Complaint Closed' && (h.stage_label === 'Complaint Closed' || h.stage_label === 'Citizen Confirmation & Complaint Closed' || h.new_status === 'Closed')) return true;
    return false;
  });

  const entry = matching.length > 0 ? matching[matching.length - 1] : null;

  let stageMedia = [];
  if (stage.key === 'Complaint Submitted') {
    stageMedia = media.filter((m) => m.media_stage === 'evidence');
  } else if (stage.key === 'Work Started' || stage.key === 'Work in Progress') {
    stageMedia = media.filter((m) => ['before', 'progress'].includes(m.media_stage));
  } else if (['Resolution Submitted', 'Admin Verified', 'Problem Resolved'].includes(stage.key)) {
    stageMedia = media.filter((m) => ['after', 'resolution'].includes(m.media_stage));
  } else if (stage.key === 'Citizen Confirmation') {
    stageMedia = media.filter((m) => m.media_stage === 'feedback');
  }

  return { entry, stageMedia };
}

export function StatusTimeline({ currentStatus, history = [], media = [], anonymizeActors = false }) {
  const isRejected = currentStatus === 'Rejected';
  const isReopened = currentStatus === 'Reopened';
  const currentIdx = ORDERED_MILESTONES.indexOf(currentStatus);

  return (
    <div className="cf-stack">
      <div className="cf-table-wrap" style={{ paddingBottom: 8 }}>
        <div className="cf-stepper">
          {ORDERED_MILESTONES.map((step, idx) => {
            const completed = !isRejected && !isReopened && currentIdx >= idx;
            const active = !isRejected && !isReopened && currentIdx === idx;
            const rejectedDot = (isRejected && idx === 1) || (isReopened && idx === 6);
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
                  <div className={`cf-step-line ${!isRejected && !isReopened && currentIdx > idx ? 'done' : ''}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Structured 11-Stage Vertical Lifecycle Timeline */}
      <div className="cf-stack-sm">
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Lifecycle Stages
        </div>
        <div style={{ borderLeft: '2px solid var(--cf-border)', marginLeft: 10, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {LIFECYCLE_STAGES.map((stage) => {
            const { entry, stageMedia } = matchStageEntry(stage, history, media);
            const done = Boolean(entry);
            const evidenceList = entry?.evidence_urls?.length
              ? entry.evidence_urls
              : stageMedia.map((m) => ({ url: m.signedUrl || buildMediaUrl(m.storage_path), file_type: m.file_type, caption: m.caption }));

            return (
              <div key={stage.key} style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: -26,
                    top: 6,
                    width: 14,
                    height: 14,
                    borderRadius: '999px',
                    background: done ? 'var(--cf-teal)' : 'var(--cf-surface)',
                    border: `2px solid ${done ? 'var(--cf-teal)' : 'var(--cf-border)'}`,
                  }}
                />
                <div className="cf-card cf-card-soft" style={{ padding: 12, opacity: done ? 1 : 0.68 }}>
                  <div className="cf-between" style={{ gap: 8 }}>
                    <div className="cf-flex" style={{ gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{stage.title}</strong>
                      {entry && <StatusBadge status={entry.new_status} />}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                      {entry ? formatDateTime(entry.created_at) : 'Pending'}
                    </span>
                  </div>

                  {entry?.remarks && (
                    <p style={{ margin: '6px 0 0', fontSize: 13 }}>{entry.remarks}</p>
                  )}

                  {!anonymizeActors && entry?.updater && (
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--cf-text-muted)' }}>
                      Responsible: <strong>{entry.updater.full_name}</strong> ({entry.updater.role})
                    </p>
                  )}

                  {evidenceList.length > 0 && (
                    <div className="cf-flex" style={{ marginTop: 8, flexWrap: 'wrap', gap: 8 }}>
                      {evidenceList.map((ev, i) => {
                        const src = buildMediaUrl(ev.url);
                        if (!src) return null;
                        return ev.file_type === 'video' ? (
                          <a key={i} href={src} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--cf-teal)', textDecoration: 'underline' }}>
                            Video Evidence ({ev.caption || i + 1})
                          </a>
                        ) : (
                          <a key={i} href={src} target="_blank" rel="noreferrer" title={ev.caption || 'View evidence'}>
                            <img
                              src={src}
                              alt={ev.caption || 'Stage evidence'}
                              style={{ width: 56, height: 44, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--cf-border)' }}
                            />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Complete Chronological MongoDB Audit Log */}
      <div className="cf-stack-sm" style={{ marginTop: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Complete Event Audit Log ({history.length})
        </div>
        {history.length === 0 ? (
          <p className="cf-muted">No status updates recorded yet.</p>
        ) : (
          history.map((entry) => (
            <div key={entry.id} className="cf-card cf-card-soft" style={{ padding: 12, display: 'flex', gap: 12 }}>
              <Clock size={16} style={{ color: 'var(--cf-teal)', marginTop: 2, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div className="cf-between">
                  <div className="cf-flex" style={{ gap: 6 }}>
                    {entry.stage_label && <strong style={{ fontSize: 13 }}>{entry.stage_label}</strong>}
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
                {!anonymizeActors && entry.updater && (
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
