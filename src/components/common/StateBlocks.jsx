import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button, Card, CardContent, Modal } from '@/components/ui/primitives';

export function LoadingState({ label = 'Loading records...' }) {
  return (
    <div style={{ minHeight: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--cf-text-muted)' }}>
      <Loader2 size={28} style={{ color: 'var(--cf-teal)', animation: 'spin 1s linear infinite' }} />
      <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{label}</p>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <Card className="cf-card-dashed">
      <CardContent style={{ padding: '44px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div className="cf-icon-box cf-accent-navy" style={{ width: 48, height: 48, borderRadius: 999 }}>
          {icon || <Inbox size={22} />}
        </div>
        <h3 style={{ margin: '6px 0 0', fontSize: 16 }}>{title}</h3>
        <p className="cf-muted" style={{ maxWidth: 420 }}>{description}</p>
        {action && <div style={{ marginTop: 10 }}>{action}</div>}
      </CardContent>
    </Card>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="cf-alert cf-alert-error cf-between">
      <div className="cf-flex">
        <AlertCircle size={16} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon, accent = 'navy' }) {
  return (
    <Card>
      <div className="cf-stat-card">
        <div>
          <p className="cf-stat-label">{title}</p>
          <p className="cf-stat-value">{value}</p>
          {subtitle && <p className="cf-stat-sub">{subtitle}</p>}
        </div>
        <div className={`cf-icon-box cf-accent-${accent}`}>{icon}</div>
      </div>
    </Card>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
}) {
  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title={title} subtitle={description}>
      <div className="cf-flex" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
          Cancel
        </Button>
        <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} disabled={loading}>
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
