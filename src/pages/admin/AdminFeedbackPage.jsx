import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { fetchDepartments } from '@/services/admin';
import { formatDateTime } from '@/lib/utils';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState, StatCard } from '@/components/common/StateBlocks';

export function AdminFeedbackPage() {
  const [feedback, setFeedback] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [fRes, dList] = await Promise.all([apiRequest('/api/feedback'), fetchDepartments(true)]);
      setFeedback(fRes.feedback);
      setDepartments(dList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feedback.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const summary = useMemo(() => {
    const total = feedback.length;
    const rated = feedback.filter((f) => typeof f.rating === 'number');
    const avg = rated.length > 0 ? Number((rated.reduce((s, f) => s + f.rating, 0) / rated.length).toFixed(2)) : 0;
    const positive = feedback.filter((f) => (f.rating ?? 0) >= 4 && f.is_issue_solved).length;
    const negative = feedback.filter((f) => !f.is_issue_solved || (typeof f.rating === 'number' && f.rating <= 2)).length;

    const deptChart = departments.map((d) => {
      const items = feedback.filter((f) => f.department_id === d.id && typeof f.rating === 'number');
      const deptAvg = items.length > 0 ? Number((items.reduce((s, f) => s + f.rating, 0) / items.length).toFixed(2)) : 0;
      return { department: d.name.replace(' Department', ''), avgRating: deptAvg };
    });
    return { total, avg, positive, negative, deptChart };
  }, [feedback, departments]);

  const handleMarkReviewed = async (id) => {
    try {
      await apiRequest(`/api/feedback/${id}/review`, { method: 'PATCH', body: JSON.stringify({}) });
      toast.success('Feedback marked as reviewed.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (loading) return <LoadingState label="Loading citizen feedback..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Feedback & Citizen Satisfaction</h1>
        <p className="cf-muted">Monitor resolution quality ratings and follow up on reopened issues.</p>
      </div>

      <div className="cf-grid-4">
        <StatCard title="Average Rating" value={`${summary.avg} / 5`} icon={<Star size={20} />} accent="amber" />
        <StatCard title="Total Submissions" value={summary.total} icon={<Star size={20} />} accent="navy" />
        <StatCard title="Positive Feedback" value={summary.positive} icon={<ThumbsUp size={20} />} accent="emerald" />
        <StatCard title="Negative / Reopened" value={summary.negative} icon={<ThumbsDown size={20} />} accent="rose" />
      </div>

      <Card>
        <CardHeader><CardTitle>Department-wise Satisfaction Rating</CardTitle></CardHeader>
        <CardContent className="cf-chart-box" style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.deptChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#fed7aa" />
              <XAxis dataKey="department" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="avgRating" name="Avg Rating (out of 5)" fill="#c2410c" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="cf-stack-sm">
        {feedback.map((f) => (
          <Card key={f.id}>
            <CardContent className="cf-between">
              <div>
                <div className="cf-flex">
                  <Link to={`/admin/complaints/${f.complaint_id}`} style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>
                    {f.complaint?.complaint_code}
                  </Link>
                  <strong>{f.complaint?.title}</strong>
                  <Badge variant={f.is_issue_solved ? 'teal' : 'danger'}>{f.is_issue_solved ? 'Confirmed Solved' : 'Marked Unresolved'}</Badge>
                  {f.admin_reviewed && <Badge variant="default">Reviewed</Badge>}
                </div>
                {typeof f.rating === 'number' && (
                  <p style={{ margin: '6px 0', color: '#f59e0b' }}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</p>
                )}
                {f.comments && <p style={{ margin: '4px 0', fontSize: 14 }}>{f.comments}</p>}
                <p className="cf-muted" style={{ fontSize: 12 }}>
                  By {f.citizen?.full_name} • {f.department?.name || 'Unassigned'} • {formatDateTime(f.created_at)}
                </p>
              </div>
              {!f.admin_reviewed && (
                <Button size="sm" variant="outline" onClick={() => handleMarkReviewed(f.id)}>Mark Reviewed</Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
