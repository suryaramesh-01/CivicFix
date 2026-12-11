import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Trash2, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/constants';
import { formatDateTime } from '@/lib/utils';
import { fetchAllProfiles, fetchDepartments } from '@/services/admin';
import { deleteComplaintById, fetchComplaintDetails, transitionComplaintStatus } from '@/services/complaints';
import { Button, Card, CardContent, CardHeader, CardTitle, Label, Select, Textarea } from '@/components/ui/primitives';
import { ConfirmDialog, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';
import { StatusTimeline } from '@/components/common/StatusTimeline';
import { MediaGallery } from '@/components/common/MediaGallery';
import { LeafletMap } from '@/components/common/LeafletMap';

export function AdminComplaintDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [complaint, setComplaint] = useState(null);
  const [history, setHistory] = useState([]);
  const [media, setMedia] = useState([]);
  const [progress, setProgress] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);

  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);

  const [nextStatus, setNextStatus] = useState('Under Review');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStaff, setSelectedStaff] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('medium');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [details, dList, sList] = await Promise.all([
        fetchComplaintDetails(id),
        fetchDepartments(false),
        fetchAllProfiles('staff'),
      ]);
      setComplaint(details.complaint);
      setHistory(details.history);
      setMedia(details.media);
      setProgress(details.progress);
      setAiAnalysis(details.aiAnalysis);
      setDepartments(dList);
      setStaffList(sList.filter((s) => s.is_active));

      setNextStatus(details.complaint.status);
      setSelectedDept(details.complaint.department_id || '');
      setSelectedStaff(details.complaint.assigned_staff_id || '');
      setSelectedPriority(details.complaint.priority);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const handleUpdate = async (overrideStatus) => {
    if (!complaint) return;
    const targetStatus = overrideStatus || nextStatus;
    setSaving(true);
    try {
      await transitionComplaintStatus({
        complaintId: complaint.id,
        newStatus: targetStatus,
        remarks: remarks.trim() || `Status updated to ${targetStatus} by administrator.`,
        departmentId: selectedDept || null,
        staffId: selectedStaff || null,
        priority: selectedPriority,
        priorityApproved: true,
      });
      toast.success(`Complaint ${complaint.complaint_code} updated to ${targetStatus}.`);
      setRemarks('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!complaint) return;
    setDeleting(true);
    try {
      await deleteComplaintById(complaint.id);
      toast.success('Complaint deleted.');
      navigate('/admin/complaints');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState label="Loading complaint dossier..." />;
  if (error || !complaint) return <ErrorBanner message={error || 'Complaint not found.'} onRetry={load} />;

  const filteredStaff = selectedDept ? staffList.filter((s) => !s.department_id || s.department_id === selectedDept) : staffList;

  return (
    <div className="cf-stack">
      <div className="cf-between">
        <div className="cf-flex">
          <Link to="/admin/complaints"><Button variant="outline" size="sm"><ArrowLeft size={14} />All Complaints</Button></Link>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>{complaint.complaint_code}</div>
            <h1 className="cf-page-title" style={{ fontSize: 20 }}>{complaint.title}</h1>
          </div>
        </div>
        <div className="cf-flex">
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
          <OverdueBadge complaint={complaint} />
          <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 size={14} />Delete</Button>
        </div>
      </div>

      <div className="cf-grid-sidebar">
        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Issue Description & Citizen Info</CardTitle></CardHeader>
            <CardContent className="cf-stack">
              <p style={{ margin: 0, fontSize: 14 }}>{complaint.description}</p>
              <div className="cf-card cf-card-soft cf-grid-3" style={{ padding: 14, fontSize: 13 }}>
                <div>
                  <div className="cf-muted" style={{ fontSize: 11 }}>Citizen</div>
                  <strong>{complaint.citizen?.full_name || complaint.contact_name}</strong>
                  <div className="cf-muted" style={{ fontSize: 12 }}>{complaint.citizen?.email || complaint.contact_email}</div>
                </div>
                <div>
                  <div className="cf-muted" style={{ fontSize: 11 }}>Contact Phone</div>
                  <strong>{complaint.contact_phone}</strong>
                </div>
                <div>
                  <div className="cf-muted" style={{ fontSize: 11 }}>Full Address</div>
                  <strong>{complaint.location_name}</strong>
                  <div className="cf-muted" style={{ fontSize: 12 }}>{complaint.address}</div>
                </div>
              </div>

              {aiAnalysis && (
                <div className="cf-alert cf-alert-teal" style={{ flexDirection: 'column', gap: 4 }}>
                  <strong>AI Triage Insights ({aiAnalysis.provider})</strong>
                  <span>
                    Suggested Category: <strong>{aiAnalysis.suggested_category}</strong> | Suggested Priority:{' '}
                    <strong style={{ textTransform: 'uppercase' }}>{aiAnalysis.suggested_priority}</strong>{' '}
                    ({complaint.priority_approved ? 'Admin Approved' : 'Pending Approval'})
                  </span>
                  {aiAnalysis.summary && <span>Summary: {aiAnalysis.summary}</span>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Uploaded Evidence & Resolution Proof</CardTitle></CardHeader>
            <CardContent><MediaGallery media={media} /></CardContent>
          </Card>

          {progress.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Field Staff Progress Logs</CardTitle></CardHeader>
              <CardContent className="cf-stack-sm">
                {progress.map((p) => (
                  <div key={p.id} className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 13 }}>
                    <div className="cf-between" style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                      <strong>{p.staff?.full_name || 'Staff'} • {p.progress_percent}%</strong>
                      <span>{formatDateTime(p.created_at)}</span>
                    </div>
                    <p style={{ margin: '6px 0 0' }}>{p.work_description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Status Timeline & Activity History</CardTitle></CardHeader>
            <CardContent><StatusTimeline currentStatus={complaint.status} history={history} /></CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Administrative Controls</CardTitle></CardHeader>
            <CardContent className="cf-stack">
              <div className="cf-field">
                <Label htmlFor="adm-status">Workflow Status</Label>
                <Select id="adm-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </div>
              <div className="cf-field">
                <Label htmlFor="adm-priority">Approve Priority</Label>
                <Select id="adm-priority" value={selectedPriority} onChange={(e) => setSelectedPriority(e.target.value)}>
                  {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
                </Select>
              </div>
              <div className="cf-field">
                <Label htmlFor="adm-dept">Assign Department</Label>
                <Select id="adm-dept" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
                  <option value="">Select department...</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
              <div className="cf-field">
                <Label htmlFor="adm-staff">Assign Field Officer</Label>
                <Select id="adm-staff" value={selectedStaff} onChange={(e) => setSelectedStaff(e.target.value)}>
                  <option value="">Select field staff...</option>
                  {filteredStaff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </Select>
              </div>
              <div className="cf-field">
                <Label htmlFor="adm-remarks">Admin Remarks / Rejection Reason</Label>
                <Textarea id="adm-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Enter instructions, verification notes, or rejection reason..." />
              </div>

              <div className="cf-stack-sm">
                <Button fullWidth variant="teal" onClick={() => handleUpdate()} disabled={saving}>
                  {saving ? 'Updating...' : 'Save Status & Assignment'}
                </Button>
                {complaint.status === 'Submitted' && (
                  <Button fullWidth variant="outline" onClick={() => handleUpdate('Approved')} disabled={saving}>
                    <Check size={14} />Quick Approve
                  </Button>
                )}
                {selectedDept && selectedStaff && complaint.status !== 'Assigned' && (
                  <Button fullWidth variant="outline" onClick={() => handleUpdate('Assigned')} disabled={saving}>
                    <UserCheck size={14} />Assign to Selected Staff
                  </Button>
                )}
                {complaint.status === 'Resolved' && (
                  <Button fullWidth variant="primary" onClick={() => handleUpdate('Closed')} disabled={saving}>
                    Verify Resolution & Close
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {complaint.latitude && complaint.longitude && (
            <Card>
              <CardHeader><CardTitle>GPS Location</CardTitle></CardHeader>
              <CardContent>
                <LeafletMap
                  centerLat={complaint.latitude}
                  centerLng={complaint.longitude}
                  zoom={15}
                  height={230}
                  markers={[{ id: complaint.id, lat: complaint.latitude, lng: complaint.longitude, title: complaint.title, code: complaint.complaint_code, status: complaint.status, locationName: complaint.location_name }]}
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Complaint?"
        description={`This will permanently remove ${complaint.complaint_code} and its history.`}
        confirmLabel="Delete Permanently"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
