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
      if (
        q &&
        !c.complaint_code.toLowerCase().includes(q) &&
        !c.title.toLowerCase().includes(q) &&
        !c.location_name.toLowerCase().includes(q)
      ) {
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
          <p className="cf-muted">Persistent record of every issue you have submitted, loaded live from MongoDB.</p>
        </div>
        <Link to="/citizen/report">
          <Button variant="teal"><FilePlus2 size={16} />New Complaint</Button>
        </Link>
      </div>

      {/* Quick status filter tabs */}
      <div className="cf-flex" style={{ flexWrap: 'wrap', gap: 6 }}>
        <Button
          size="sm"
          variant={statusFilter === 'ALL' ? 'teal' : 'outline'}
          onClick={() => { setStatusFilter('ALL'); setPage(1); }}
        >
          All ({complaints.length})
        </Button>
        {COMPLAINT_STATUSES.map((st) => {
          const count = complaints.filter((c) => c.status === st).length;
          return (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'teal' : 'outline'}
              onClick={() => { setStatusFilter(st); setPage(1); }}
            >
              {st} ({count})
            </Button>
          );
        })}
      </div>

      <Card>
        <CardContent className="cf-grid-4">
          <div className="cf-input-icon-wrap">
            <Search size={15} className="cf-input-icon" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search Complaint ID (e.g. CF-2026-00001)..."
              className="cf-input-with-icon"
            />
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
                  <th>Title & Location</th>
                  <th>Category</th>
                  <th>Department / Staff</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Last Updated</th>
                  <th>Completion Date</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((c) => {
                  const completionDate = ['Resolved', 'Closed'].includes(c.status) ? (c.closed_at || c.resolved_at) : null;
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700, color: 'var(--cf-teal)', whiteSpace: 'nowrap' }}>{c.complaint_code}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                          {c.location_name} • <PriorityBadge priority={c.priority} />
                        </div>
                      </td>
                      <td>{c.category}</td>
                      <td style={{ fontSize: 12 }}>
                        <div style={{ fontWeight: 600 }}>{c.department?.name || 'Pending Assignment'}</div>
                        <div style={{ color: 'var(--cf-text-muted)' }}>{c.assigned_staff?.full_name || 'Not assigned'}</div>
                      </td>
                      <td>
                        <div className="cf-flex" style={{ gap: 6 }}>
                          <StatusBadge status={c.status} />
                          <OverdueBadge complaint={c} />
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(c.created_at)}</td>
                      <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(c.updated_at)}</td>
                      <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                        {completionDate ? formatDateTime(completionDate) : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/citizen/complaints/${c.id}`}>
                          <Button size="sm" variant="outline">View Details</Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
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
