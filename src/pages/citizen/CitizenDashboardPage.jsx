import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, FilePlus2, ListChecks, Wrench } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/utils';
import { fetchComplaints } from '@/services/complaints';
import { fetchNotifications } from '@/services/notifications';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState, StatCard } from '@/components/common/StateBlocks';
import { PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

export function CitizenDashboardPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [cList, nList] = await Promise.all([fetchComplaints(), fetchNotifications()]);
      setComplaints(cList);
      setNotifications(nList.slice(0, 5));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [profile?.id]);

  if (loading) return <LoadingState label="Loading your civic dashboard..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  const total = complaints.length;
  const pending = complaints.filter((c) => ['Submitted', 'Under Review', 'Approved', 'Assigned', 'Reopened'].includes(c.status)).length;
  const ongoing = complaints.filter((c) => ['Ongoing', 'Resolution Submitted'].includes(c.status)).length;
  const resolved = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Welcome, {profile?.full_name}</h1>
          <p className="cf-muted">Track your reported public issues, municipal updates, and resolution status.</p>
        </div>
        <Link to="/citizen/report">
          <Button variant="teal">
            <FilePlus2 size={16} />
            Report a New Issue
          </Button>
        </Link>
      </div>

      <div className="cf-grid-4">
        <StatCard title="Total Complaints" value={total} icon={<ListChecks size={20} />} accent="navy" />
        <StatCard title="Pending Complaints" value={pending} icon={<Clock size={20} />} accent="amber" />
        <StatCard title="Ongoing Complaints" value={ongoing} icon={<Wrench size={20} />} accent="teal" />
        <StatCard title="Resolved Complaints" value={resolved} icon={<CheckCircle2 size={20} />} accent="emerald" />
      </div>

      <div className="cf-grid-sidebar">
        <Card>
          <CardHeader>
            <CardTitle>Recent Complaints</CardTitle>
            <Link to="/citizen/complaints" style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>
              View All →
            </Link>
          </CardHeader>
          <CardContent>
            {complaints.length === 0 ? (
              <EmptyState
                title="No complaints submitted yet"
                description="Spotted a water leak, pothole, or broken street light? Report it to alert municipal teams."
                action={<Link to="/citizen/report"><Button variant="teal" size="sm">Report Issue</Button></Link>}
              />
            ) : (
              <div className="cf-stack-sm">
                {complaints.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={`/citizen/complaints/${item.id}`}
                    className="cf-between"
                    style={{ padding: '12px 0', borderBottom: '1px solid var(--cf-border)' }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>
                        {item.complaint_code} • {item.category}
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                        {item.location_name} • {formatDateTime(item.created_at)}
                      </div>
                    </div>
                    <div className="cf-flex">
                      <PriorityBadge priority={item.priority} />
                      <StatusBadge status={item.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Notifications</CardTitle>
            <Link to="/citizen/notifications" style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>
              View All
            </Link>
          </CardHeader>
          <CardContent className="cf-stack-sm">
            {notifications.length === 0 ? (
              <p className="cf-muted" style={{ textAlign: 'center', padding: 20 }}>No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 12 }}>
                  <strong>{n.title}</strong>
                  <p className="cf-muted" style={{ fontSize: 12 }}>{n.message}</p>
                  <p style={{ margin: '6px 0 0', fontSize: 10, color: 'var(--cf-text-muted)' }}>{formatDateTime(n.created_at)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
