import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Eye, Trash2, UserCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/constants';
import { formatDateTime } from '@/lib/utils';
import { fetchAllProfiles, fetchDepartments } from '@/services/admin';
import { deleteComplaintById, fetchComplaintDetails, transitionComplaintStatus } from '@/services/complaints';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label, Select, Textarea } from '@/components/ui/primitives';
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
  const [verificationNotes, setVerificationNotes] = useState('');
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

  const handleUpdate = async (overrideStatus, customRemarks = null) => {
    if (!complaint) return;
    const targetStatus = overrideStatus || nextStatus;
    const finalRemarks = customRemarks !== null ? customRemarks : remarks.trim();

    if (targetStatus === 'Rejected' && !finalRemarks) {
      return toast.error('Please enter a rejection reason.');
    }
    if (complaint.status === 'Resolution Submitted' && targetStatus === 'Ongoing' && !finalRemarks) {
      return toast.error('Please enter a reason why the resolution evidence was rejected.');
    }
    if (targetStatus === 'Assigned' && (!selectedDept || !selectedStaff)) {
      return toast.error('Select both a department and a field staff member before assigning.');
    }

    setSaving(true);
    try {
      await transitionComplaintStatus({
        complaintId: complaint.id,
        newStatus: targetStatus,
        remarks: finalRemarks || `Status updated to ${targetStatus} by administrator.`,
        departmentId: selectedDept || null,
        staffId: selectedStaff || null,
        priority: selectedPriority,
        priorityApproved: true,
      });
      toast.success(`Complaint ${complaint.complaint_code} updated to ${targetStatus}.`);
      setRemarks('');
      setVerificationNotes('');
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
  const resolutionMedia = media.filter((m) => ['after', 'resolution'].includes(m.media_stage));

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

      {complaint.status === 'Resolution Submitted' && (
        <Card style={{ borderColor: 'var(--cf-navy)', borderLeft: '4px solid var(--cf-navy)', background: 'var(--cf-surface-soft)' }}>
          <CardHeader style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            <CardTitle>Admin Resolution Verification Required</CardTitle>
            <CardDescription>
              Field staff has completed work and submitted resolution proof. Review the remarks and after-work evidence before marking Resolved.
            </CardDescription>
          </CardHeader>
          <CardContent className="cf-stack">
            {complaint.resolution_remarks && (
              <div className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 13 }}>
                <strong>Staff Resolution Remarks:</strong>
                <p style={{ margin: '4px 0 0' }}>{complaint.resolution_remarks}</p>
              </div>
            )}
            <MediaGallery media={resolutionMedia} />
            <div className="cf-field">
              <Label htmlFor="verify-notes">Verification Remarks / Rejection Reason</Label>
              <Textarea
                id="verify-notes"
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="Enter verification approval note, or reason for returning to Ongoing..."
              />
            </div>
            <div className="cf-flex" style={{ flexWrap: 'wrap', gap: 10 }}>
              <Button
                variant="teal"
                disabled={saving}
                onClick={() => handleUpdate('Resolved', verificationNotes.trim() || 'Resolution evidence verified and accepted.')}
              >
                <CheckCircle2 size={15} />
                Accept Resolution & Mark Resolved
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => handleUpdate('Ongoing', verificationNotes.trim())}
              >
                <XCircle size={15} />
                Reject & Return to Ongoing
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {complaint.status === 'Reopened' && (
        <div className="cf-alert cf-alert-error">
          <div>
            <strong>Complaint Reopened by Citizen:</strong> {complaint.reopen_reason || 'Citizen reported the issue is not solved.'} Please review and reassign below.
          </div>
        </div>
      )}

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
            <CardContent><StatusTimeline currentStatus={complaint.status} history={history} media={media} /></CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Administrative Review & Assignment</CardTitle></CardHeader>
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
                <Label htmlFor="adm-dept">Select Department</Label>
                <Select id="adm-dept" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
                  <option value="">Select department...</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
              <div className="cf-field">
                <Label htmlFor="adm-staff">Assign Field Staff</Label>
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
                {['Submitted', 'Reopened'].includes(complaint.status) && (
                  <Button fullWidth variant="outline" onClick={() => handleUpdate('Under Review')} disabled={saving}>
                    <Eye size={14} />Mark Under Review
                  </Button>
                )}
                {['Submitted', 'Under Review', 'Reopened'].includes(complaint.status) && (
                  <div className="cf-grid-2" style={{ gap: 8 }}>
                    <Button variant="outline" onClick={() => handleUpdate('Approved')} disabled={saving}>
                      <Check size={14} />Approve
                    </Button>
                    <Button variant="danger" onClick={() => handleUpdate('Rejected')} disabled={saving}>
                      <XCircle size={14} />Reject
                    </Button>
                  </div>
                )}
                {selectedDept && selectedStaff && (
                  <Button fullWidth variant="teal" onClick={() => handleUpdate('Assigned')} disabled={saving}>
                    <UserCheck size={14} />{complaint.status === 'Reopened' ? 'Reassign Field Staff' : 'Assign Department & Staff'}
                  </Button>
                )}
                <Button fullWidth variant="outline" onClick={() => handleUpdate()} disabled={saving}>
                  {saving ? 'Updating...' : 'Save Status Update'}
                </Button>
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
