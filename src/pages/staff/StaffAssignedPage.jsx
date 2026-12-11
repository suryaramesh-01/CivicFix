import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchComplaints } from '@/services/complaints';
import { formatDateTime } from '@/lib/utils';
import { Button, Card, CardContent, Input, Select } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

export function StaffAssignedPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      setComplaints(await fetchComplaints());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assigned complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (q && !c.complaint_code.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !c.location_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [complaints, search, statusFilter]);

  if (loading) return <LoadingState label="Loading assigned complaints..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Assigned Complaints</h1>
        <p className="cf-muted">Only issues assigned to your officer profile are shown here.</p>
      </div>

      <Card>
        <CardContent className="cf-grid-2">
          <div className="cf-input-icon-wrap">
            <Search size={15} className="cf-input-icon" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, issue title, or location..." className="cf-input-with-icon" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Assigned Statuses</option>
            <option value="Assigned">Assigned</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Resolution Submitted">Resolution Submitted</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
            <option value="Reopened">Reopened</option>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No assigned complaints" description="No complaints match your current filter." />
      ) : (
        <Card>
          <div className="cf-table-wrap">
            <table className="cf-table">
              <thead>
                <tr><th>ID</th><th>Issue & Location</th><th>Priority</th><th>Status</th><th>Updated</th><th style={{ textAlign: 'right' }}>Action</th></tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>{c.complaint_code}</td>
                    <td><div style={{ fontWeight: 600 }}>{c.title}</div><div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{c.location_name}</div></td>
                    <td><PriorityBadge priority={c.priority} /></td>
                    <td><div className="cf-flex" style={{ gap: 6 }}><StatusBadge status={c.status} /><OverdueBadge complaint={c} /></div></td>
                    <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(c.updated_at)}</td>
                    <td style={{ textAlign: 'right' }}><Link to={`/staff/complaints/${c.id}`}><Button size="sm" variant="teal">Work Console</Button></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
