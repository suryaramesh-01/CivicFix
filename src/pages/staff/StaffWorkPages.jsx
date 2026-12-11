import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchComplaints } from '@/services/complaints';
import { Button, Card, CardContent } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

export function StaffUpdateProgressPage() {
  const { profile } = useAuth();
  const [active, setActive] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchComplaints();
      setActive(list.filter((c) => ['Assigned', 'Ongoing', 'Reopened'].includes(c.status)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load active tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  if (loading) return <LoadingState label="Loading active tasks..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Update Field Progress</h1>
        <p className="cf-muted">Select an active assignment to upload before/after photos or submit completion proof.</p>
      </div>

      {active.length === 0 ? (
        <EmptyState icon={<Wrench size={22} />} title="No active work orders" description="You have no Assigned or Ongoing complaints awaiting updates." />
      ) : (
        <div className="cf-grid-2">
          {active.map((c) => (
            <Card key={c.id}>
              <CardContent className="cf-between">
                <div>
                  <div className="cf-flex" style={{ gap: 6 }}>
                    <strong style={{ fontSize: 12, color: 'var(--cf-teal)' }}>{c.complaint_code}</strong>
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                  <p style={{ margin: '6px 0 2px', fontWeight: 600 }}>{c.title}</p>
                  <p className="cf-muted" style={{ fontSize: 12 }}>{c.location_name}</p>
                </div>
                <Link to={`/staff/complaints/${c.id}`}><Button size="sm" variant="teal">Update</Button></Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function StaffCompletedPage() {
  const { profile } = useAuth();
  const [completed, setCompleted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchComplaints();
      setCompleted(list.filter((c) => ['Resolution Submitted', 'Resolved', 'Closed'].includes(c.status)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load completed work.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  if (loading) return <LoadingState label="Loading completed work..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Completed Work</h1>
        <p className="cf-muted">Complaints resolved by you and awaiting or verified by administration.</p>
      </div>

      {completed.length === 0 ? (
        <EmptyState title="No completed tasks yet" description="Completed assignments will appear here once resolved." />
      ) : (
        <div className="cf-grid-2">
          {completed.map((c) => (
            <Card key={c.id}>
              <CardContent className="cf-between">
                <div>
                  <div className="cf-flex" style={{ gap: 6 }}>
                    <strong style={{ fontSize: 12, color: 'var(--cf-teal)' }}>{c.complaint_code}</strong>
                    <StatusBadge status={c.status} />
                  </div>
                  <p style={{ margin: '6px 0 2px', fontWeight: 600 }}>{c.title}</p>
                  <p className="cf-muted" style={{ fontSize: 12 }}>{c.location_name}</p>
                </div>
                <Link to={`/staff/complaints/${c.id}`}><Button size="sm" variant="outline">View Proof</Button></Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
