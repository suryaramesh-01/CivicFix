import { useEffect, useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { fetchDepartments } from '@/services/admin';
import { fetchComplaints } from '@/services/complaints';
import { exportToCsv, exportToPdf, formatDateTime, isComplaintOverdue } from '@/lib/utils';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';

export function AdminReportsPage() {
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cList, dList, fRes] = await Promise.all([fetchComplaints({ limit: 500 }), fetchDepartments(true), apiRequest('/api/feedback')]);
      setComplaints(cList);
      setDepartments(dList);
      setFeedback(fRes.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const daily = complaints.filter((c) => now - new Date(c.created_at).getTime() <= 86400000);
    const weekly = complaints.filter((c) => now - new Date(c.created_at).getTime() <= 7 * 86400000);
    const monthly = complaints.filter((c) => now - new Date(c.created_at).getTime() <= 30 * 86400000);
    const pending = complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status));
    const overdue = pending.filter((c) => isComplaintOverdue(c));

    const resolvedWithDuration = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status) && c.resolved_at);
    const avgResolutionHours =
      resolvedWithDuration.length > 0
        ? (
            resolvedWithDuration.reduce((acc, c) => acc + (new Date(c.resolved_at).getTime() - new Date(c.created_at).getTime()) / 3600000, 0) /
            resolvedWithDuration.length
          ).toFixed(1)
        : '0';

    const deptRows = departments.map((d) => {
      const items = complaints.filter((c) => c.department_id === d.id);
      const resolved = items.filter((c) => ['Resolved', 'Closed'].includes(c.status));
      const deptFb = feedback.filter((f) => f.department_id === d.id && typeof f.rating === 'number');
      const avgFb = deptFb.length > 0 ? (deptFb.reduce((sum, f) => sum + f.rating, 0) / deptFb.length).toFixed(1) : 'N/A';
      return { name: d.name, total: items.length, resolved: resolved.length, pending: items.length - resolved.length, avgRating: avgFb };
    });

    const ratedFeedback = feedback.filter((f) => typeof f.rating === 'number');
    const avgFeedback = ratedFeedback.length > 0 ? (ratedFeedback.reduce((sum, f) => sum + f.rating, 0) / ratedFeedback.length).toFixed(2) : '0';
    return { daily, weekly, monthly, pending, overdue, avgResolutionHours, deptRows, avgFeedback };
  }, [complaints, departments, feedback]);

  if (loading) return <LoadingState label="Generating live reports..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const exportMasterCsv = () => {
    exportToCsv(
      `civicfix-full-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Complaint ID', 'Title', 'Category', 'Priority', 'Status', 'Department', 'Location', 'Created', 'Resolved'],
      complaints.map((c) => [c.complaint_code, c.title, c.category, c.priority, c.status, c.department?.name || 'Unassigned', c.location_name, formatDateTime(c.created_at), formatDateTime(c.resolved_at)]),
    );
  };

  const exportMasterPdf = () => {
    exportToPdf(
      `civicfix-report-${new Date().toISOString().slice(0, 10)}.pdf`,
      'Executive Civic Issue & Department Report',
      `Generated ${new Date().toLocaleDateString()}`,
      ['ID', 'Title', 'Category', 'Priority', 'Status', 'Department', 'Location'],
      complaints.map((c) => [c.complaint_code, c.title, c.category, c.priority.toUpperCase(), c.status, c.department?.name || 'Unassigned', c.location_name]),
    );
  };

  const exportDeptPdf = () => {
    exportToPdf(
      `civicfix-department-performance-${new Date().toISOString().slice(0, 10)}.pdf`,
      'Department Performance Report',
      `Avg Resolution: ${stats.avgResolutionHours} hrs`,
      ['Department', 'Total Assigned', 'Completed', 'Pending', 'Avg Rating'],
      stats.deptRows.map((r) => [r.name, r.total, r.resolved, r.pending, r.avgRating]),
    );
  };

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Reports & Analytics</h1>
          <p className="cf-muted">Live municipal operational reports with CSV & PDF export.</p>
        </div>
        <div className="cf-flex">
          <Button variant="outline" onClick={exportMasterCsv}><Download size={15} />Export Full CSV</Button>
          <Button variant="teal" onClick={exportMasterPdf}><FileText size={15} />Export Full PDF</Button>
        </div>
      </div>

      <div className="cf-grid-4">
        <Card><CardContent><p className="cf-muted" style={{ fontSize: 12 }}>Daily Report (24h)</p><p style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 800 }}>{stats.daily.length} issues</p></CardContent></Card>
        <Card><CardContent><p className="cf-muted" style={{ fontSize: 12 }}>Weekly Report (7d)</p><p style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 800 }}>{stats.weekly.length} issues</p></CardContent></Card>
        <Card><CardContent><p className="cf-muted" style={{ fontSize: 12 }}>Monthly Report (30d)</p><p style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 800 }}>{stats.monthly.length} issues</p></CardContent></Card>
        <Card><CardContent><p className="cf-muted" style={{ fontSize: 12 }}>Avg. Resolution Time</p><p style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 800, color: 'var(--cf-teal)' }}>{stats.avgResolutionHours} hrs</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Department Performance Report</CardTitle>
            <CardDescription>Assigned, completed, pending, and citizen satisfaction per department</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={exportDeptPdf}><FileText size={14} />Department PDF</Button>
        </CardHeader>
        <div className="cf-table-wrap">
          <table className="cf-table">
            <thead><tr><th>Department</th><th>Total Assigned</th><th>Resolved / Closed</th><th>Pending</th><th>Avg. Citizen Rating</th></tr></thead>
            <tbody>
              {stats.deptRows.map((row) => (
                <tr key={row.name}>
                  <td style={{ fontWeight: 600 }}>{row.name}</td>
                  <td>{row.total}</td>
                  <td style={{ color: '#059669', fontWeight: 700 }}>{row.resolved}</td>
                  <td style={{ color: '#d97706' }}>{row.pending}</td>
                  <td>{row.avgRating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="cf-grid-2">
        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>Pending & Overdue Complaints</CardTitle>
            <CardDescription>{stats.pending.length} pending ({stats.overdue.length} overdue SLA)</CardDescription>
          </CardHeader>
          <CardContent className="cf-stack-sm">
            {stats.pending.slice(0, 8).map((c) => (
              <div key={c.id} className="cf-between cf-card cf-card-soft" style={{ padding: '8px 12px', fontSize: 13 }}>
                <span><strong style={{ color: 'var(--cf-teal)' }}>{c.complaint_code}</strong> — {c.title}</span>
                <span style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{c.status}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>Citizen Feedback Summary</CardTitle>
            <CardDescription>{feedback.length} submissions • Avg rating: {stats.avgFeedback} / 5</CardDescription>
          </CardHeader>
          <CardContent className="cf-stack-sm" style={{ fontSize: 14 }}>
            <div>Positive (4–5★): <strong>{feedback.filter((f) => f.rating >= 4).length}</strong></div>
            <div>Neutral (3★): <strong>{feedback.filter((f) => f.rating === 3).length}</strong></div>
            <div>Negative (1–2★): <strong>{feedback.filter((f) => f.rating <= 2).length}</strong></div>
            <div>Reopen Requests: <strong>{feedback.filter((f) => f.reopen_requested).length}</strong></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
