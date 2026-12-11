import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { fetchComplaintDetails, transitionComplaintStatus } from '@/services/complaints';
import { Button, Card, CardContent, CardHeader, CardTitle, Label, Modal, Textarea } from '@/components/ui/primitives';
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
  const [reopening, setReopening] = useState(false);

  const [fbOpen, setFbOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [solved, setSolved] = useState(true);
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

  const handleReopen = async () => {
    if (!complaint || !reopenReason.trim()) return toast.error('Please describe why the issue is still unresolved.');
    setReopening(true);
    try {
      await transitionComplaintStatus({ complaintId: complaint.id, newStatus: 'Under Review', remarks: reopenReason.trim() });
      toast.success('Complaint reopened for municipal review.');
      setReopenOpen(false);
      setReopenReason('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reopen complaint.');
    } finally {
      setReopening(false);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!complaint) return;
    setSubmittingFb(true);
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          complaint_id: complaint.id,
          rating,
          is_issue_solved: solved,
          comments: fbComment.trim() || null,
          reopen_requested: !solved,
          reopen_reason: !solved ? fbComment.trim() || 'Citizen marked issue as unresolved' : null,
        }),
      });
      toast.success(solved ? 'Thank you for your feedback!' : 'Feedback recorded and complaint reopened.');
      setFbOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmittingFb(false);
    }
  };

  if (loading) return <LoadingState label="Loading complaint details..." />;
  if (error || !complaint) return <ErrorBanner message={error || 'Complaint not found.'} onRetry={load} />;

  const canReopenOrFeedback = ['Resolved', 'Closed'].includes(complaint.status);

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
          {canReopenOrFeedback && (
            <>
              <Button size="sm" variant="teal" onClick={() => setFbOpen(true)}>
                <Star size={14} />
                {feedback ? 'Update Feedback' : 'Confirm & Rate'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setReopenOpen(true)}>
                <RotateCcw size={14} />
                Reopen Issue
              </Button>
            </>
          )}
        </div>
      </div>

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
            <CardHeader><CardTitle>Status Progress Timeline</CardTitle></CardHeader>
            <CardContent><StatusTimeline currentStatus={complaint.status} history={history} /></CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          <Card>
            <CardHeader><CardTitle>Complaint Summary</CardTitle></CardHeader>
            <CardContent className="cf-stack-sm" style={{ fontSize: 14 }}>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Category</div><strong>{complaint.category}</strong></div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Department</div><strong>{complaint.department?.name || 'Pending Assignment'}</strong></div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Assigned Officer</div><strong>{complaint.assigned_staff?.full_name || 'Not assigned yet'}</strong></div>
              <div>
                <div className="cf-muted" style={{ fontSize: 12 }}>Location & Address</div>
                <strong>{complaint.location_name}</strong>
                <div className="cf-muted" style={{ fontSize: 12 }}>{complaint.address}</div>
              </div>
              <div><div className="cf-muted" style={{ fontSize: 12 }}>Reported On</div><strong>{formatDateTime(complaint.created_at)}</strong></div>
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

      <Modal open={reopenOpen} onClose={() => setReopenOpen(false)} title={`Reopen Complaint ${complaint.complaint_code}`} subtitle="Tell municipal administrators why the issue was not resolved satisfactorily.">
        <div className="cf-stack">
          <div className="cf-field">
            <Label htmlFor="reopen-reason">Reason for Reopening *</Label>
            <Textarea id="reopen-reason" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Describe what remains broken..." />
          </div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setReopenOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleReopen} disabled={reopening}>{reopening ? 'Reopening...' : 'Reopen Complaint'}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={fbOpen} onClose={() => setFbOpen(false)} title="Citizen Satisfaction Feedback" subtitle={`Confirm whether ${complaint.complaint_code} was resolved and rate the service.`}>
        <div className="cf-stack">
          <div className="cf-field">
            <Label>Rating (1 to 5 Stars)</Label>
            <div className="cf-flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <Button key={star} size="sm" variant={rating >= star ? 'teal' : 'outline'} onClick={() => setRating(star)}>★ {star}</Button>
              ))}
            </div>
          </div>
          <div className="cf-field">
            <Label>Was the issue actually solved?</Label>
            <div className="cf-flex">
              <Button size="sm" variant={solved ? 'teal' : 'outline'} onClick={() => setSolved(true)}>Yes, Solved</Button>
              <Button size="sm" variant={!solved ? 'danger' : 'outline'} onClick={() => setSolved(false)}>No, Not Solved (Reopen)</Button>
            </div>
          </div>
          <div className="cf-field">
            <Label htmlFor="fb-comments">Feedback Comments</Label>
            <Textarea id="fb-comments" value={fbComment} onChange={(e) => setFbComment(e.target.value)} placeholder="Share your experience..." />
          </div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setFbOpen(false)}>Cancel</Button>
            <Button variant="teal" onClick={handleSubmitFeedback} disabled={submittingFb}>{submittingFb ? 'Submitting...' : 'Submit Feedback'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
