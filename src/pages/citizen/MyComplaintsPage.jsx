import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/constants';
import { fetchComplaints } from '@/services/complaints';
import { formatDateTime } from '@/lib/utils';
import { Button, Card, CardContent, Input, Select } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

const PAGE_SIZE = 10;

export function MyComplaintsPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      setComplaints(await fetchComplaints());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaints.');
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
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (q && !c.complaint_code.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !c.location_name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [complaints, search, statusFilter, categoryFilter, priorityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading) return <LoadingState label="Loading your complaints..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">My Complaints</h1>
          <p className="cf-muted">Search, filter, and inspect every issue you have submitted.</p>
        </div>
        <Link to="/citizen/report">
          <Button variant="teal"><FilePlus2 size={16} />New Complaint</Button>
        </Link>
      </div>

      <Card>
        <CardContent className="cf-grid-4">
          <div className="cf-input-icon-wrap">
            <Search size={15} className="cf-input-icon" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search ID, title, or area..." className="cf-input-with-icon" />
          </div>
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Priorities</option>
            {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No matching complaints" description="Try clearing your filters or submit a new civic issue." />
      ) : (
        <Card>
          <div className="cf-table-wrap">
            <table className="cf-table">
              <thead>
                <tr>
                  <th>Complaint ID</th>
                  <th>Issue</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>{c.complaint_code}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{c.location_name}</div>
                    </td>
                    <td>{c.category}</td>
                    <td><PriorityBadge priority={c.priority} /></td>
                    <td>
                      <div className="cf-flex" style={{ gap: 6 }}>
                        <StatusBadge status={c.status} />
                        <OverdueBadge complaint={c} />
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(c.created_at)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Link to={`/citizen/complaints/${c.id}`}><Button size="sm" variant="outline">View</Button></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="cf-between" style={{ padding: '12px 16px', borderTop: '1px solid var(--cf-border)', fontSize: 12 }}>
              <span>Page {page} of {totalPages} ({filtered.length} total)</span>
              <div className="cf-flex">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
