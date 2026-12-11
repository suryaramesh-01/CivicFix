import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Clock, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/utils';
import { fetchComplaints, transitionComplaintStatus } from '@/services/complaints';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState, StatCard } from '@/components/common/StateBlocks';
import { LeafletMap } from '@/components/common/LeafletMap';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

export function StaffDashboardPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      setComplaints(await fetchComplaints());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  const handleAccept = async (c) => {
    try {
      await transitionComplaintStatus({
        complaintId: c.id,
        newStatus: 'Ongoing',
        remarks: `Assignment accepted by field officer ${profile?.full_name}.`,
      });
      toast.success(`Accepted ${c.complaint_code}. Work is now Ongoing.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to accept assignment.');
    }
  };

  if (loading) return <LoadingState label="Loading staff assignments..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const newAssignments = complaints.filter((c) => ['Assigned', 'Reopened'].includes(c.status));
  const ongoing = complaints.filter((c) => ['Ongoing', 'Resolution Submitted'].includes(c.status));
  const completed = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status));
  const active = complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status));

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Field Staff Dashboard</h1>
        <p className="cf-muted">
          {profile?.department?.name ? `${profile.department.name} • ` : ''}
          Manage assigned field work, update progress, and upload resolution proof.
        </p>
      </div>

      <div className="cf-grid-4">
        <StatCard title="Assigned Complaints" value={complaints.length} icon={<ClipboardCheck size={20} />} accent="navy" />
        <StatCard title="New Assignments" value={newAssignments.length} icon={<Clock size={20} />} accent="amber" />
        <StatCard title="Ongoing Work" value={ongoing.length} icon={<Wrench size={20} />} accent="teal" />
        <StatCard title="Completed Work" value={completed.length} icon={<CheckCircle2 size={20} />} accent="emerald" />
      </div>

      <div className="cf-grid-2">
        <Card>
          <CardHeader>
            <CardTitle>Active Assignments</CardTitle>
            <Link to="/staff/assigned" style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>View All →</Link>
          </CardHeader>
          <CardContent className="cf-stack-sm">
            {active.length === 0 ? (
              <EmptyState title="No active field assignments" description="New assignments from administration will appear here." />
            ) : (
              active.slice(0, 6).map((c) => (
                <div key={c.id} className="cf-card cf-card-soft" style={{ padding: 14 }}>
                  <div className="cf-between">
                    <strong style={{ fontSize: 12, color: 'var(--cf-teal)' }}>{c.complaint_code}</strong>
                    <div className="cf-flex" style={{ gap: 6 }}>
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                      <OverdueBadge complaint={c} />
                    </div>
                  </div>
                  <p style={{ margin: '6px 0 4px', fontWeight: 600 }}>{c.title}</p>
                  <p className="cf-muted" style={{ fontSize: 12 }}>{c.location_name} • {formatDateTime(c.created_at)}</p>
                  <div className="cf-flex" style={{ marginTop: 10 }}>
                    {c.status === 'Assigned' && <Button size="sm" variant="teal" onClick={() => handleAccept(c)}>Accept Assignment</Button>}
                    <Link to={`/staff/complaints/${c.id}`}><Button size="sm" variant="outline">Open & Update</Button></Link>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Assigned Locations Map</CardTitle></CardHeader>
          <CardContent>
            <LeafletMap
              height={320}
              zoom={12}
              markers={complaints
                .filter((c) => c.latitude !== null && c.longitude !== null)
                .map((c) => ({
                  id: c.id,
                  lat: c.latitude,
                  lng: c.longitude,
                  title: c.title,
                  code: c.complaint_code,
                  status: c.status,
                  locationName: c.location_name,
                  onSelect: (id) => navigate(`/staff/complaints/${id}`),
                }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
