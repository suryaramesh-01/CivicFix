import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/utils';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/notifications';
import { Badge, Button, Card, CardContent } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';

export function NotificationsPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchNotifications());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    toast.success('All notifications marked as read.');
  };

  if (loading) return <LoadingState label="Loading notifications..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const visible = filter === 'unread' ? items.filter((n) => !n.is_read) : items;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Notification Center</h1>
          <p className="cf-muted">Real-time updates for complaint status changes and responses.</p>
        </div>
        <div className="cf-flex">
          <Button size="sm" variant={filter === 'all' ? 'primary' : 'outline'} onClick={() => setFilter('all')}>
            All ({items.length})
          </Button>
          <Button size="sm" variant={filter === 'unread' ? 'primary' : 'outline'} onClick={() => setFilter('unread')}>
            Unread ({items.filter((n) => !n.is_read).length})
          </Button>
          <Button size="sm" variant="teal" onClick={handleMarkAll}>
            <CheckCheck size={14} />
            Mark All Read
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<Bell size={22} />} title="No notifications" description="You are all caught up." />
      ) : (
        <div className="cf-stack-sm">
          {visible.map((n) => (
            <Card key={n.id} style={!n.is_read ? { borderLeft: '4px solid var(--cf-accent)', background: 'var(--cf-surface-soft)' } : undefined}>
              <CardContent className="cf-between">
                <div>
                  <div className="cf-flex">
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                    {!n.is_read && <Badge variant="teal">Unread</Badge>}
                  </div>
                  <p className="cf-muted">{n.message}</p>
                  <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--cf-text-muted)' }}>{formatDateTime(n.created_at)}</p>
                </div>
                <div className="cf-flex">
                  {n.complaint_id && (
                    <Link to={`/citizen/complaints/${n.complaint_id}`}><Button size="sm" variant="outline">Open Complaint</Button></Link>
                  )}
                  {!n.is_read && <Button size="sm" variant="ghost" onClick={() => handleMarkRead(n.id)}>Mark Read</Button>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
