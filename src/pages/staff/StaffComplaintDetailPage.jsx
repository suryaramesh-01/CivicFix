import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Play, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime, validateMediaFile } from '@/lib/utils';
import { fetchComplaintDetails, logStaffProgress, transitionComplaintStatus, uploadComplaintMediaFile } from '@/services/complaints';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';
import { StatusTimeline } from '@/components/common/StatusTimeline';
import { MediaGallery } from '@/components/common/MediaGallery';
import { LeafletMap } from '@/components/common/LeafletMap';

export function StaffComplaintDetailPage() {
  const { id } = useParams();
  const { profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [complaint, setComplaint] = useState(null);
  const [history, setHistory] = useState([]);
  const [media, setMedia] = useState([]);
  const [progress, setProgress] = useState([]);

  const [workDesc, setWorkDesc] = useState('');
  const [percent, setPercent] = useState(50);
  const [mediaStage, setMediaStage] = useState('before');
  const [files, setFiles] = useState([]);
  const [savingProgress, setSavingProgress] = useState(false);

  const [resRemarks, setResRemarks] = useState('');
  const [resFiles, setResFiles] = useState([]);
  const [resolving, setResolving] = useState(false);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const details = await fetchComplaintDetails(id);
      setComplaint(details.complaint);
      setHistory(details.history);
      setMedia(details.media);
      setProgress(details.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const handleFilePick = (e, setter) => {
    const selected = Array.from(e.target.files || []);
    const valid = [];
    for (const f of selected) {
      const check = validateMediaFile(f);
      if (!check.valid) toast.error(check.error || 'Unsupported file.');
      else valid.push(f);
    }
    setter((prev) => [...prev, ...valid].slice(0, 5));
  };

  const handleAccept = async () => {
    if (!complaint) return;
    try {
      await transitionComplaintStatus({ complaintId: complaint.id, newStatus: 'Ongoing', remarks: `Field work started by ${profile?.full_name}.` });
      toast.success('Assignment accepted. Status set to Ongoing.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to accept assignment.');
    }
  };

  const handleLogProgress = async (e) => {
    e.preventDefault();
    if (!complaint || !profile?.id || !workDesc.trim()) return toast.error('Work description is required.');
    setSavingProgress(true);
    try {
      const uploadedIds = [];
      for (const file of files) {
        const uploaded = await uploadComplaintMediaFile({ complaintId: complaint.id, file, bucket: 'staff-progress', stage: mediaStage });
        uploadedIds.push(uploaded.id);
      }
      await logStaffProgress(complaint.id, { work_description: workDesc.trim(), progress_percent: Number(percent), is_resolution_submission: false, media_ids: uploadedIds });
      if (complaint.status === 'Assigned') {
        await transitionComplaintStatus({ complaintId: complaint.id, newStatus: 'Ongoing', remarks: workDesc.trim() });
      }
      toast.success('Field progress logged.');
      setWorkDesc('');
      setFiles([]);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to log progress.');
    } finally {
      setSavingProgress(false);
    }
  };

  const handleMarkResolved = async (e) => {
    e.preventDefault();
    if (!complaint || !profile?.id) return;
    if (!resRemarks.trim()) return toast.error('Resolution remarks are required.');
    const existingAfterCount = media.filter((m) => ['after', 'resolution'].includes(m.media_stage)).length;
    if (resFiles.length === 0 && existingAfterCount === 0) {
      return toast.error('Please upload resolution proof (after photo or video) before marking as Resolved.');
    }

    setResolving(true);
    try {
      const uploadedPaths = [];
      const uploadedIds = [];
      for (const file of resFiles) {
        const uploaded = await uploadComplaintMediaFile({ complaintId: complaint.id, file, bucket: 'resolution-evidence', stage: 'resolution' });
        uploadedPaths.push(uploaded.storage_path);
        uploadedIds.push(uploaded.id);
      }
      await logStaffProgress(complaint.id, { work_description: resRemarks.trim(), progress_percent: 100, is_resolution_submission: true, media_ids: uploadedIds });
      await transitionComplaintStatus({ complaintId: complaint.id, newStatus: 'Resolved', remarks: resRemarks.trim(), progressImagePaths: uploadedPaths });
      toast.success('Work marked as Resolved and sent to Admin for verification.');
      setResRemarks('');
      setResFiles([]);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit resolution.');
    } finally {
      setResolving(false);
    }
  };

  if (loading) return <LoadingState label="Loading assignment console..." />;
  if (error || !complaint) return <ErrorBanner message={error || 'Complaint not found.'} onRetry={load} />;

  const isCompleted = ['Resolved', 'Closed', 'Rejected'].includes(complaint.status);

  return (
    <div className="cf-stack">
      <div className="cf-between">
        <div className="cf-flex">
          <Link to="/staff/assigned"><Button variant="outline" size="sm"><ArrowLeft size={14} />Assigned List</Button></Link>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>{complaint.complaint_code}</div>
            <h1 className="cf-page-title" style={{ fontSize: 20 }}>{complaint.title}</h1>
          </div>
        </div>
        <div className="cf-flex">
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
          <OverdueBadge complaint={complaint} />
          {complaint.status === 'Assigned' && <Button size="sm" variant="teal" onClick={handleAccept}><Play size={14} />Accept & Start Work</Button>}
        </div>
      </div>

      <div className="cf-grid-sidebar">
        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Issue Brief & Citizen Contact</CardTitle></CardHeader>
            <CardContent className="cf-stack">
              <p style={{ margin: 0, fontSize: 14 }}>{complaint.description}</p>
              <div className="cf-card cf-card-soft cf-grid-2" style={{ padding: 14, fontSize: 13 }}>
                <div><div className="cf-muted" style={{ fontSize: 11 }}>Location & Address</div><strong>{complaint.location_name}</strong><div className="cf-muted" style={{ fontSize: 12 }}>{complaint.address}</div></div>
                <div><div className="cf-muted" style={{ fontSize: 11 }}>Citizen Contact</div><strong>{complaint.contact_name}</strong><div className="cf-muted" style={{ fontSize: 12 }}>{complaint.contact_phone}</div></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Evidence & Before/After Photos</CardTitle></CardHeader>
            <CardContent><MediaGallery media={media} /></CardContent>
          </Card>

          {!isCompleted && (
            <div className="cf-grid-2">
              <Card>
                <CardHeader style={{ flexDirection: 'column' }}><CardTitle>Log Work Progress</CardTitle><CardDescription>Upload before or in-progress photos/videos.</CardDescription></CardHeader>
                <CardContent>
                  <form onSubmit={handleLogProgress} className="cf-stack-sm">
                    <div className="cf-field"><Label>Work Description *</Label><Textarea value={workDesc} onChange={(e) => setWorkDesc(e.target.value)} required /></div>
                    <div className="cf-grid-2">
                      <div className="cf-field"><Label>Progress %</Label><Input type="number" min={0} max={99} value={percent} onChange={(e) => setPercent(Number(e.target.value))} /></div>
                      <div className="cf-field">
                        <Label>Photo Stage</Label>
                        <Select value={mediaStage} onChange={(e) => setMediaStage(e.target.value)}>
                          <option value="before">Before Work</option>
                          <option value="progress">In Progress</option>
                          <option value="after">After Work</option>
                        </Select>
                      </div>
                    </div>
                    <label className="cf-upload-drop" style={{ flexDirection: 'row', padding: 10 }}>
                      <Upload size={15} color="#0d9488" />
                      <span>{files.length > 0 ? `${files.length} file(s) selected` : 'Attach progress photo/video'}</span>
                      <input type="file" multiple accept="image/jpeg,image/png,image/jpg,video/mp4,video/webm" onChange={(e) => handleFilePick(e, setFiles)} style={{ display: 'none' }} />
                    </label>
                    <Button type="submit" fullWidth variant="outline" disabled={savingProgress}>{savingProgress ? 'Saving...' : 'Post Progress Update'}</Button>
                  </form>
                </CardContent>
              </Card>

              <Card style={{ borderColor: '#5eead4' }}>
                <CardHeader style={{ flexDirection: 'column' }}>
                  <CardTitle>Submit Resolution Proof</CardTitle>
                  <CardDescription>Requires remarks and after-work proof. Admin verifies final closure.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleMarkResolved} className="cf-stack-sm">
                    <div className="cf-field"><Label>Resolution Remarks *</Label><Textarea value={resRemarks} onChange={(e) => setResRemarks(e.target.value)} required /></div>
                    <label className="cf-upload-drop" style={{ flexDirection: 'row', padding: 10, borderColor: '#0d9488' }}>
                      <Upload size={15} color="#0d9488" />
                      <span>{resFiles.length > 0 ? `${resFiles.length} proof file(s) ready` : 'Upload after/resolution photo or video *'}</span>
                      <input type="file" multiple accept="image/jpeg,image/png,image/jpg,video/mp4,video/webm" onChange={(e) => handleFilePick(e, setResFiles)} style={{ display: 'none' }} />
                    </label>
                    <Button type="submit" fullWidth variant="teal" disabled={resolving}>
                      <CheckCircle2 size={15} />
                      {resolving ? 'Submitting...' : 'Mark Work Completed (Resolved)'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader><CardTitle>Status Timeline</CardTitle></CardHeader>
            <CardContent><StatusTimeline currentStatus={complaint.status} history={history} /></CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          {complaint.latitude && complaint.longitude && (
            <Card>
              <CardHeader><CardTitle>Site Location Map</CardTitle></CardHeader>
              <CardContent>
                <LeafletMap
                  centerLat={complaint.latitude}
                  centerLng={complaint.longitude}
                  zoom={15}
                  height={250}
                  markers={[{ id: complaint.id, lat: complaint.latitude, lng: complaint.longitude, title: complaint.title, code: complaint.complaint_code, status: complaint.status, locationName: complaint.location_name }]}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Progress History ({progress.length})</CardTitle></CardHeader>
            <CardContent className="cf-stack-sm">
              {progress.length === 0 ? (
                <p className="cf-muted">No field logs posted yet.</p>
              ) : (
                progress.map((p) => (
                  <div key={p.id} className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 12 }}>
                    <div className="cf-between"><strong>{p.progress_percent}%</strong><span className="cf-muted" style={{ fontSize: 11 }}>{formatDateTime(p.created_at)}</span></div>
                    <p style={{ margin: '6px 0 0' }}>{p.work_description}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
