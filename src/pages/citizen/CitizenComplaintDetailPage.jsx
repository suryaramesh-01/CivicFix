import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw, Star, Upload, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatDateTime, validateMediaFile } from '@/lib/utils';
import {
  confirmComplaintResolution,
  fetchComplaintDetails,
  uploadComplaintMediaFile,
} from '@/services/complaints';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label, Modal, Textarea } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { OverdueBadge, PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';
import { StatusTimeline } from '@/components/common/StatusTimeline';
import { MediaGallery } from '@/components/common/MediaGallery';
import { LeafletMap } from '@/components/common/LeafletMap';
import { VoiceReaderAndTranslator } from '@/components/common/VoiceControls';

export function CitizenComplaintDetailPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const { language } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [complaint, setComplaint] = useState(null);
  const [history, setHistory] = useState([]);
  const [media, setMedia] = useState([]);
  const [progress, setProgress] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenFile, setReopenFile] = useState(null);
  const [reopening, setReopening] = useState(false);

  const [fbOpen, setFbOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [submittingFb, setSubmittingFb] = useState(false);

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
      setFeedback(details.feedback);
      setAiAnalysis(details.aiAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const handlePickReopenImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateMediaFile(file);
    if (!check.valid || check.fileType !== 'image') {
      toast.error('Please upload a JPG or PNG supporting image under 5 MB.');
      return;
    }
    setReopenFile(file);
  };

  const handleConfirmSolved = async () => {
    if (!complaint) return;
    setSubmittingFb(true);
    try {
      await confirmComplaintResolution(complaint.id, {
        solved: true,
        rating,
        comments: fbComment.trim() || null,
      });
      toast.success('Thank you! Complaint confirmed as solved and closed.');
      setFbOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to confirm completion.');
    } finally {
      setSubmittingFb(false);
    }
  };

  const handleReopen = async () => {
    if (!complaint || !reopenReason.trim()) {
      return toast.error('Please describe why the issue is still not solved.');
    }
    setReopening(true);
    try {
      let evidenceUrl = null;
      if (reopenFile) {
        const uploaded = await uploadComplaintMediaFile({
          complaintId: complaint.id,
          file: reopenFile,
          bucket: 'feedback-media',
          stage: 'feedback',
          caption: 'Citizen reopen supporting photo',
        });
        evidenceUrl = uploaded.signedUrl || uploaded.url || uploaded.storage_path;
      }

      await confirmComplaintResolution(complaint.id, {
        solved: false,
        reason: reopenReason.trim(),
        evidence_url: evidenceUrl,
      });
      toast.success('Complaint reopened and notifications sent to Admin and assigned staff.');
      setReopenOpen(false);
      setReopenReason('');
      setReopenFile(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reopen complaint.');
    } finally {
      setReopening(false);
    }
  };

  if (loading) return <LoadingState label="Loading complaint details..." />;
  if (error || !complaint) return <ErrorBanner message={error || 'Complaint not found.'} onRetry={load} />;

  const awaitingConfirmation = complaint.status === 'Resolved';
  const canReopen = ['Resolved', 'Closed'].includes(complaint.status);

  return (
    <div className="cf-stack">
      <div className="cf-between">
        <div className="cf-flex">
          <Link to="/citizen/complaints">
            <Button variant="outline" size="sm"><ArrowLeft size={14} />Back</Button>
          </Link>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>{complaint.complaint_code}</div>
            <h1 className="cf-page-title" style={{ fontSize: 20 }}>{complaint.title}</h1>
          </div>
        </div>

        <div className="cf-flex">
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
          <OverdueBadge complaint={complaint} />
          {awaitingConfirmation && (
            <Button size="sm" variant="teal" onClick={() => setFbOpen(true)}>
              <Star size={14} />
              YES – Problem Solved
            </Button>
          )}
          {canReopen && (
            <Button size="sm" variant="outline" onClick={() => setReopenOpen(true)}>
              <RotateCcw size={14} />
              {awaitingConfirmation ? 'NO – Problem Not Solved' : 'Reopen Issue'}
            </Button>
          )}
        </div>
      </div>

      {awaitingConfirmation && (
        <Card style={{ borderColor: 'var(--cf-emerald)', borderLeft: '4px solid var(--cf-emerald)', background: 'var(--cf-surface-soft)' }}>
          <CardHeader style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            <CardTitle>Has your problem been successfully solved?</CardTitle>
            <CardDescription>
              Municipal administration has verified the resolution evidence. Confirm whether the issue is resolved to close the complaint, or reopen it if the problem persists.
            </CardDescription>
          </CardHeader>
          <CardContent className="cf-flex" style={{ flexWrap: 'wrap', gap: 12 }}>
            <Button variant="teal" onClick={() => setFbOpen(true)}>
              <CheckCircle2 size={16} />
              YES – Problem Solved
            </Button>
            <Button variant="danger" onClick={() => setReopenOpen(true)}>
              <XCircle size={16} />
              NO – Problem Not Solved
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="cf-grid-sidebar">
        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Description & Voice Accessibility</CardTitle></CardHeader>
            <CardContent className="cf-stack">
              <p style={{ margin: 0, fontSize: 14 }}>{complaint.description}</p>
              <VoiceReaderAndTranslator
                text={`${complaint.title}. ${complaint.description}. Current status is ${complaint.status}. ${complaint.admin_remarks || ''}`}
                defaultLanguage={profile?.preferred_language || language}
              />
              {aiAnalysis?.summary && (
                <div className="cf-alert cf-alert-teal">
                  <div><strong>AI Summary:</strong> {aiAnalysis.summary}</div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Evidence & Resolution Media</CardTitle></CardHeader>
            <CardContent><MediaGallery media={media} /></CardContent>
          </Card>

          {progress.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Field Officer Work Updates</CardTitle></CardHeader>
              <CardContent className="cf-stack-sm">
                {progress.map((p) => (
                  <div key={p.id} className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 13 }}>
                    <div className="cf-between" style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                      <strong>{p.staff?.full_name || 'Field Officer'} • {p.progress_percent}% Complete</strong>
                      <span>{formatDateTime(p.created_at)}</span>
                    </div>
                    <p style={{ margin: '6px 0 0' }}>{p.work_description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Complaint Tracking & Lifecycle History</CardTitle></CardHeader>
            <CardContent><StatusTimeline currentStatus={complaint.status} history={history} media={media} /></CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Complaint Summary</CardTitle></CardHeader>
            <CardContent className="cf-stack-sm" style={{ fontSize: 14 }}>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Category</div><strong>{complaint.category}</strong></div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Assigned Department</div><strong>{complaint.department?.name || 'Pending Assignment'}</strong></div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Assigned Staff</div><strong>{complaint.assigned_staff?.full_name || 'Not assigned yet'}</strong></div>
              <div>
                <div className="cf-muted" style={{ fontSize: 12 }}>Location & Address</div>
                <strong>{complaint.location_name}</strong>
                <div className="cf-muted" style={{ fontSize: 12 }}>{complaint.address}</div>
              </div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Submitted On</div><strong>{formatDateTime(complaint.created_at)}</strong></div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Last Updated</div><strong>{formatDateTime(complaint.updated_at)}</strong></div>
              {complaint.resolved_at && (
                <div><div className="cf-muted" style={{ fontSize: 12 }}>Resolved On</div><strong>{formatDateTime(complaint.resolved_at)}</strong></div>
              )}
              {complaint.closed_at && (
                <div><div className="cf-muted" style={{ fontSize: 12 }}>Closed On</div><strong>{formatDateTime(complaint.closed_at)}</strong></div>
              )}
              {complaint.resolution_remarks && (
                <div className="cf-alert cf-alert-teal"><div><strong>Staff Resolution Remarks:</strong> {complaint.resolution_remarks}</div></div>
              )}
              {complaint.admin_verification?.verified_at && (
                <div className="cf-alert cf-alert-teal">
                  <div>
                    <strong>Admin Verification:</strong> {complaint.admin_verification.decision === 'accepted' ? 'Accepted' : 'Rejected'} by {complaint.admin_verification.verified_by_name} on {formatDateTime(complaint.admin_verification.verified_at)}
                  </div>
                </div>
              )}
              {feedback && (
                <div className="cf-card cf-card-soft" style={{ padding: 12, fontSize: 13 }}>
                  <strong>Your Confirmation & Rating</strong>
                  {feedback.rating && <div style={{ color: '#f59e0b', marginTop: 4 }}>{'★'.repeat(feedback.rating)}{'☆'.repeat(5 - feedback.rating)}</div>}
                  {feedback.comments && <p className="cf-muted" style={{ marginTop: 4 }}>{feedback.comments}</p>}
                </div>
              )}
              {complaint.admin_remarks && <div className="cf-alert cf-alert-teal"><div><strong>Admin Remarks:</strong> {complaint.admin_remarks}</div></div>}
              {complaint.rejection_reason && <div className="cf-alert cf-alert-error"><div><strong>Rejection Reason:</strong> {complaint.rejection_reason}</div></div>}
            </CardContent>
          </Card>

          {complaint.latitude && complaint.longitude && (
            <Card>
              <CardHeader><CardTitle>Issue Location Map</CardTitle></CardHeader>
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

      <Modal open={reopenOpen} onClose={() => setReopenOpen(false)} title={`NO – Problem Not Solved (${complaint.complaint_code})`} subtitle="Provide a reason and optional supporting image to reopen this complaint.">
        <div className="cf-stack">
          <div className="cf-field">
            <Label htmlFor="reopen-reason">Reason Why Issue Is Not Solved *</Label>
            <Textarea id="reopen-reason" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Describe what remains broken or unresolved..." />
          </div>
          <div className="cf-field">
            <Label>Supporting Image (Optional)</Label>
            <label className="cf-upload-drop" style={{ flexDirection: 'row', padding: 10 }}>
              <Upload size={15} color="var(--cf-accent)" />
              <span>{reopenFile ? reopenFile.name : 'Attach photo showing unresolved issue'}</span>
              <input type="file" accept="image/jpeg,image/png,image/jpg" onChange={handlePickReopenImage} style={{ display: 'none' }} />
            </label>
          </div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setReopenOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleReopen} disabled={reopening}>{reopening ? 'Reopening...' : 'Reopen Complaint'}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={fbOpen} onClose={() => setFbOpen(false)} title="YES – Confirm Problem Solved" subtitle={`Rate the resolution of ${complaint.complaint_code} to close this complaint.`}>
        <div className="cf-stack">
          <div className="cf-field">
            <Label>Star Rating (1 to 5 Stars) *</Label>
            <div className="cf-flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <Button key={star} size="sm" variant={rating >= star ? 'teal' : 'outline'} onClick={() => setRating(star)}>★ {star}</Button>
              ))}
            </div>
          </div>
          <div className="cf-field">
            <Label htmlFor="fb-comments">Feedback Comments</Label>
            <Textarea id="fb-comments" value={fbComment} onChange={(e) => setFbComment(e.target.value)} placeholder="Share your experience with the municipal resolution..." />
          </div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setFbOpen(false)}>Cancel</Button>
            <Button variant="teal" onClick={handleConfirmSolved} disabled={submittingFb}>{submittingFb ? 'Closing...' : 'Confirm Solved & Close Complaint'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
