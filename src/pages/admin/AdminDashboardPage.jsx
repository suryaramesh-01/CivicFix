import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  PlusCircle,
  RotateCcw,
  Users,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '@/lib/constants';
import { fetchAllProfiles, fetchDepartments } from '@/services/admin';
import { fetchComplaints } from '@/services/complaints';
import { formatDateTime, isComplaintOverdue } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState, StatCard } from '@/components/common/StateBlocks';
import { LeafletMap } from '@/components/common/LeafletMap';
import { OverdueBadge, PriorityBadge } from '@/components/common/StatusBadge';

const CHART_COLORS = ['#0f2942', '#0d9488', '#0284c7', '#6366f1', '#f59e0b', '#10b981', '#22c55e', '#dc2626'];

function getStartDate(preset, customStart) {
  const now = new Date();
  if (preset === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === '7d') { const d = new Date(now); d.setDate(d.getDate() - 7); return d; }
  if (preset === '30d') { const d = new Date(now); d.setDate(d.getDate() - 30); return d; }
  if (preset === '12m') { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); return d; }
  return customStart ? new Date(customStart) : new Date(0);
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [citizenCount, setCitizenCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [preset, setPreset] = useState('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cList, dList, citizens] = await Promise.all([
        fetchComplaints({ limit: 500 }),
        fetchDepartments(true),
        fetchAllProfiles('citizen'),
      ]);
      setComplaints(cList);
      setDepartments(dList);
      setCitizenCount(citizens.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const start = getStartDate(preset, customStart);
    const end = preset === 'custom' && customEnd ? new Date(`${customEnd}T23:59:59`) : new Date();
    return complaints.filter((c) => {
      const created = new Date(c.created_at);
      return created >= start && created <= end;
    });
  }, [complaints, preset, customStart, customEnd]);

  const metrics = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const total = filtered.length;
    const newToday = complaints.filter((c) => new Date(c.created_at) >= todayStart).length;
    const pending = filtered.filter((c) => ['Submitted', 'Approved', 'Assigned'].includes(c.status)).length;
    const underReview = filtered.filter((c) => c.status === 'Under Review').length;
    const ongoing = filtered.filter((c) => c.status === 'Ongoing').length;
    const resolved = filtered.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
    const reopened = filtered.filter((c) => c.reopen_count > 0).length;
    const resolutionRate = total > 0 ? Number(((resolved / total) * 100).toFixed(1)) : 0;
    return { total, newToday, pending, underReview, ongoing, resolved, reopened, resolutionRate };
  }, [filtered, complaints]);

  const dailyData = useMemo(() => {
    const map = new Map();
    for (const c of filtered) {
      const day = c.created_at.slice(0, 10);
      const entry = map.get(day) || { day, submitted: 0, resolved: 0 };
      entry.submitted += 1;
      map.set(day, entry);
      if (c.resolved_at) {
        const rDay = c.resolved_at.slice(0, 10);
        const rEntry = map.get(rDay) || { day: rDay, submitted: 0, resolved: 0 };
        rEntry.resolved += 1;
        map.set(rDay, rEntry);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.day.localeCompare(b.day)).slice(-14);
  }, [filtered]);

  const weeklyData = useMemo(() => {
    const getWeekKey = (iso) => {
      const d = new Date(iso);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(d.setDate(diff)).toISOString().slice(0, 10);
    };
    const map = new Map();
    for (const c of filtered) {
      const w = getWeekKey(c.created_at);
      const entry = map.get(w) || { week: w, submitted: 0, resolved: 0 };
      entry.submitted += 1;
      map.set(w, entry);
      if (c.resolved_at) {
        const rw = getWeekKey(c.resolved_at);
        const rEntry = map.get(rw) || { week: rw, submitted: 0, resolved: 0 };
        rEntry.resolved += 1;
        map.set(rw, rEntry);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.week.localeCompare(b.week)).slice(-12);
  }, [filtered]);

  const monthlyData = useMemo(() => {
    const map = new Map();
    for (const c of filtered) {
      const m = c.created_at.slice(0, 7);
      const entry = map.get(m) || { month: m, submitted: 0, resolved: 0, rate: 0 };
      entry.submitted += 1;
      if (['Resolved', 'Closed'].includes(c.status)) entry.resolved += 1;
      entry.rate = entry.submitted > 0 ? Math.round((entry.resolved / entry.submitted) * 100) : 0;
      map.set(m, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [filtered]);

  const categoryData = useMemo(
    () =>
      COMPLAINT_CATEGORIES.map((category) => ({
        category: category.replace(' Problems', '').replace(' Collection', ''),
        count: filtered.filter((c) => c.category === category).length,
      })),
    [filtered],
  );

  const statusData = useMemo(
    () =>
      COMPLAINT_STATUSES.map((status) => ({
        status,
        count: filtered.filter((c) => c.status === status).length,
      })).filter((s) => s.count > 0),
    [filtered],
  );

  const departmentData = useMemo(
    () =>
      departments.map((dept) => {
        const deptItems = filtered.filter((c) => c.department_id === dept.id);
        const completed = deptItems.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
        const pending = deptItems.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length;
        return { department: dept.name.replace(' Department', ''), assigned: deptItems.length, completed, pending };
      }),
    [departments, filtered],
  );

  const overdueComplaints = useMemo(() => complaints.filter((c) => isComplaintOverdue(c)).slice(0, 6), [complaints]);

  if (loading) return <LoadingState label="Loading administration analytics..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Admin Command Dashboard</h1>
          <p className="cf-muted">Live municipal analytics calculated directly from MongoDB records.</p>
        </div>

        <div className="cf-flex">
          <Select aria-label="Date range filter" value={preset} onChange={(e) => setPreset(e.target.value)} style={{ width: 175 }}>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="12m">Last 12 Months</option>
            <option value="custom">Custom Date Range</option>
          </Select>
          {preset === 'custom' && (
            <>
              <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} style={{ width: 155 }} />
              <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} style={{ width: 155 }} />
            </>
          )}
        </div>
      </div>

      <div className="cf-grid-4">
        <StatCard title="Registered Citizens" value={citizenCount} icon={<Users size={20} />} accent="navy" />
        <StatCard title="Total Complaints" value={metrics.total} subtitle="In selected period" icon={<ClipboardList size={20} />} accent="teal" />
        <StatCard title="New Today" value={metrics.newToday} icon={<PlusCircle size={20} />} accent="teal" />
        <StatCard title="Pending Complaints" value={metrics.pending} icon={<Clock size={20} />} accent="amber" />
        <StatCard title="Under Review" value={metrics.underReview} icon={<Eye size={20} />} accent="navy" />
        <StatCard title="Ongoing Work" value={metrics.ongoing} icon={<Wrench size={20} />} accent="teal" />
        <StatCard title="Resolved Complaints" value={metrics.resolved} subtitle={`${metrics.resolutionRate}% Resolution Rate`} icon={<CheckCircle2 size={20} />} accent="emerald" />
        <StatCard title="Reopened Complaints" value={metrics.reopened} icon={<RotateCcw size={20} />} accent="rose" />
      </div>

      <div className="cf-grid-2">
        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>A. Daily Complaint Analytics</CardTitle>
            <CardDescription>Submitted vs resolved complaints per day</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="submitted" name="Submitted" fill="#0f2942" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>B. Weekly Complaint Analytics</CardTitle>
            <CardDescription>Weekly submitted vs resolved volume</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="submitted" name="Submitted" stroke="#0f2942" strokeWidth={2.5} />
                <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#0d9488" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>C. Monthly & G. Resolution Rate ({metrics.resolutionRate}%)</CardTitle>
            <CardDescription>Monthly counts and percentage resolved</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="submitted" name="Submitted" fill="#0f2942" />
                <Bar dataKey="resolved" name="Resolved" fill="#0d9488" />
                <Bar dataKey="rate" name="Resolution Rate (%)" fill="#0284c7" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>D. Category-wise Complaints</CardTitle>
            <CardDescription>Breakdown across civic infrastructure categories</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="category" type="category" width={105} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Complaints" fill="#0d9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>E. Status Distribution</CardTitle>
            <CardDescription>Pipeline state across filtered complaints</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={86} label>
                  {statusData.map((_, idx) => <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>F. Department Performance</CardTitle>
            <CardDescription>Assigned, completed, and pending workload by department</CardDescription>
          </CardHeader>
          <CardContent className="cf-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="assigned" name="Assigned" fill="#0f2942" />
                <Bar dataKey="completed" name="Completed" fill="#0d9488" />
                <Bar dataKey="pending" name="Pending" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="cf-grid-sidebar" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <Card>
          <CardHeader>
            <CardTitle className="cf-flex" style={{ color: '#be123c' }}>
              <AlertTriangle size={18} />
              Overdue Alerts ({overdueComplaints.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="cf-stack-sm">
            {overdueComplaints.length === 0 ? (
              <p className="cf-muted">No overdue complaints right now.</p>
            ) : (
              overdueComplaints.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/admin/complaints/${c.id}`)}
                  className="cf-alert cf-alert-error"
                  style={{ width: '100%', flexDirection: 'column', gap: 4, textAlign: 'left', cursor: 'pointer' }}
                >
                  <div className="cf-between" style={{ width: '100%' }}>
                    <strong>{c.complaint_code}</strong>
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <strong>{c.title}</strong>
                  <div className="cf-between" style={{ width: '100%', fontSize: 11 }}>
                    <span>Due: {formatDateTime(c.due_at)}</span>
                    <OverdueBadge complaint={c} />
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>Citywide Complaint Map</CardTitle>
            <CardDescription>Click any pin to inspect complaint details</CardDescription>
          </CardHeader>
          <CardContent>
            <LeafletMap
              height={320}
              zoom={12}
              markers={filtered
                .filter((c) => c.latitude !== null && c.longitude !== null)
                .map((c) => ({
                  id: c.id,
                  lat: c.latitude,
                  lng: c.longitude,
                  title: c.title,
                  code: c.complaint_code,
                  status: c.status,
                  locationName: c.location_name,
                  onSelect: (id) => navigate(`/admin/complaints/${id}`),
                }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
