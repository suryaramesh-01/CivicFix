import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/constants';
import { fetchComplaints } from '@/services/complaints';
import { exportToCsv, formatDateTime, isComplaintOverdue } from '@/lib/utils';
import { Button, Card, CardContent, Input, Select } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';

const PAGE_SIZE = 12;

export function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setComplaints(await fetchComplaints({ limit: 500 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    return complaints.filter((c) => {
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (overdueOnly && !isComplaintOverdue(c)) return false;
      if (loc && !c.location_name.toLowerCase().includes(loc) && !(c.city || '').toLowerCase().includes(loc)) return false;
      if (q && !c.complaint_code.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !(c.citizen?.full_name || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [complaints, search, categoryFilter, priorityFilter, statusFilter, locationFilter, overdueOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExportCsv = () => {
    exportToCsv(
      `civicfix-complaints-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Complaint ID', 'Title', 'Citizen', 'Category', 'Priority', 'Status', 'Department', 'Staff', 'Location', 'Created At'],
      filtered.map((c) => [
        c.complaint_code,
        c.title,
        c.citizen?.full_name || c.contact_name,
        c.category,
        c.priority,
        c.status,
        c.department?.name || 'Unassigned',
        c.assigned_staff?.full_name || 'Unassigned',
        c.location_name,
        c.created_at,
      ]),
    );
  };

  if (loading) return <LoadingState label="Loading all complaints..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Complaint Management</h1>
          <p className="cf-muted">Review, approve, reject, assign field staff, and monitor SLAs.</p>
        </div>
        <Button variant="teal" onClick={handleExportCsv}>
          <Download size={15} />
          Export CSV ({filtered.length})
        </Button>
      </div>

      <Card>
        <CardContent className="cf-grid-3">
          <div className="cf-input-icon-wrap">
            <Search size={15} className="cf-input-icon" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search ID, citizen name, or title..." className="cf-input-with-icon" />
          </div>
          <Select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Priorities</option>
            {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
          </Select>
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="ALL">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Input value={locationFilter} onChange={(e) => { setLocationFilter(e.target.value); setPage(1); }} placeholder="Filter location..." />
          <label className="cf-flex" style={{ fontSize: 13, fontWeight: 600 }}>
            <input type="checkbox" checked={overdueOnly} onChange={(e) => { setOverdueOnly(e.target.checked); setPage(1); }} />
            Overdue Only
          </label>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No complaints found" description="Try adjusting your search or filter criteria." />
      ) : (
        <Card>
          <div className="cf-table-wrap">
            <table className="cf-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Issue & Location</th>
                  <th>Citizen</th>
                  <th>Dept / Staff</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th style={{ textAlign: 'right' }}>Manage</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>{c.complaint_code}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{c.category} • {c.location_name}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>{c.citizen?.full_name || c.contact_name}</td>
                    <td style={{ fontSize: 12 }}>
                      <div style={{ fontWeight: 600 }}>{c.department?.name || 'Unassigned'}</div>
                      <div style={{ color: 'var(--cf-text-muted)' }}>{c.assigned_staff?.full_name || 'No staff'}</div>
                    </td>
                    <td><PriorityBadge priority={c.priority} /></td>
                    <td>
                      <div className="cf-flex" style={{ gap: 6 }}>
                        <StatusBadge status={c.status} />
                        <OverdueBadge complaint={c} />
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDateTime(c.created_at)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Link to={`/admin/complaints/${c.id}`}><Button size="sm" variant="outline">Manage</Button></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="cf-between" style={{ padding: '12px 16px', borderTop: '1px solid var(--cf-border)', fontSize: 12 }}>
              <span>Page {page} of {totalPages} ({filtered.length} records)</span>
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
