import { useEffect, useState } from 'react';
import { Star, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/api';
import { fetchComplaints, uploadComplaintMediaFile } from '@/services/complaints';
import { formatDateTime, validateMediaFile } from '@/lib/utils';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Label, Select, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/common/StateBlocks';

export function CitizenFeedbackPage() {
  const { profile } = useAuth();
  const [resolvedComplaints, setResolvedComplaints] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedComplaintId, setSelectedComplaintId] = useState('');
  const [rating, setRating] = useState(5);
  const [solved, setSolved] = useState(true);
  const [comments, setComments] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [cList, fbRes] = await Promise.all([fetchComplaints(), apiRequest('/api/feedback')]);
      const list = cList.filter((c) => ['Resolved', 'Closed'].includes(c.status));
      setResolvedComplaints(list);
      if (list.length > 0 && !selectedComplaintId) setSelectedComplaintId(list[0].id);
      setFeedbackList(fbRes.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feedback page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [profile?.id]);

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const check = validateMediaFile(f);
    if (!check.valid || check.fileType !== 'image') return toast.error('Please upload a JPG/PNG image under 5 MB.');
    setImageFile(f);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedComplaintId) return toast.error('Select a resolved complaint.');

    setSubmitting(true);
    try {
      let uploadedPath = null;
      if (imageFile) {
        const uploaded = await uploadComplaintMediaFile({
          complaintId: selectedComplaintId,
          file: imageFile,
          bucket: 'feedback-media',
          stage: 'feedback',
        });
        uploadedPath = uploaded.storage_path;
      }

      await apiRequest('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          complaint_id: selectedComplaintId,
          rating,
          is_issue_solved: solved,
          comments: comments.trim() || null,
          reopen_requested: !solved,
          reopen_reason: !solved ? comments.trim() || 'Citizen indicated issue is not solved.' : null,
          feedback_image_path: uploadedPath,
        }),
      });
      toast.success(solved ? 'Feedback submitted successfully!' : 'Complaint reopened for administrative review.');
      setComments('');
      setImageFile(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading feedback..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">Citizen Feedback</h1>
        <p className="cf-muted">Rate completed work or reopen complaints if the issue persists.</p>
      </div>

      <div className="cf-grid-2">
        <Card>
          <CardHeader><CardTitle>Submit Feedback</CardTitle></CardHeader>
          <CardContent>
            {resolvedComplaints.length === 0 ? (
              <EmptyState title="No resolved complaints ready for feedback" description="Once a complaint reaches Resolved or Closed status, you can rate it here." />
            ) : (
              <form onSubmit={handleSubmit} className="cf-stack">
                <div className="cf-field">
                  <Label htmlFor="fb-complaint">Complaint</Label>
                  <Select id="fb-complaint" value={selectedComplaintId} onChange={(e) => setSelectedComplaintId(e.target.value)}>
                    {resolvedComplaints.map((c) => <option key={c.id} value={c.id}>{c.complaint_code} — {c.title}</option>)}
                  </Select>
                </div>

                <div className="cf-field">
                  <Label>Star Rating</Label>
                  <div className="cf-flex">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Button key={s} size="sm" variant={rating >= s ? 'teal' : 'outline'} onClick={() => setRating(s)}>★ {s}</Button>
                    ))}
                  </div>
                </div>

                <div className="cf-field">
                  <Label>Was the issue actually solved?</Label>
                  <div className="cf-flex">
                    <Button size="sm" variant={solved ? 'teal' : 'outline'} onClick={() => setSolved(true)}>Yes</Button>
                    <Button size="sm" variant={!solved ? 'danger' : 'outline'} onClick={() => setSolved(false)}>No (Reopen Complaint)</Button>
                  </div>
                </div>

                <div className="cf-field">
                  <Label htmlFor="fb-text">Comments</Label>
                  <Textarea id="fb-text" value={comments} onChange={(e) => setComments(e.target.value)} placeholder="Share details on quality and timeliness..." />
                </div>

                <div className="cf-field">
                  <Label>Optional Feedback Image</Label>
                  <label className="cf-upload-drop" style={{ flexDirection: 'row', padding: 10 }}>
                    <Upload size={15} color="var(--cf-accent)" />
                    <span>{imageFile ? imageFile.name : 'Attach photo (optional)'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/jpg" onChange={handleFile} style={{ display: 'none' }} />
                  </label>
                </div>

                <Button type="submit" variant="teal" disabled={submitting}>
                  <Star size={15} />
                  {submitting ? 'Saving...' : 'Submit Feedback'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>My Submitted Feedback</CardTitle></CardHeader>
          <CardContent className="cf-stack-sm">
            {feedbackList.length === 0 ? (
              <p className="cf-muted" style={{ textAlign: 'center', padding: 24 }}>No feedback submitted yet.</p>
            ) : (
              feedbackList.map((fb) => (
                <div key={fb.id} className="cf-card cf-card-soft" style={{ padding: 14, fontSize: 13 }}>
                  <div className="cf-between">
                    <strong style={{ color: 'var(--cf-teal)' }}>{fb.complaint?.complaint_code}</strong>
                    <Badge variant={fb.is_issue_solved ? 'teal' : 'danger'}>{fb.is_issue_solved ? 'Solved' : 'Reopen Requested'}</Badge>
                  </div>
                  <p style={{ margin: '6px 0 4px', fontWeight: 600 }}>{fb.complaint?.title}</p>
                  {fb.rating && (
                    <p style={{ margin: 0, color: '#f59e0b' }}>{'★'.repeat(fb.rating)}{'☆'.repeat(5 - fb.rating)}</p>
                  )}
                  {fb.comments && <p className="cf-muted" style={{ marginTop: 6 }}>{fb.comments}</p>}
                  <p style={{ margin: '8px 0 0', fontSize: 11, color: 'var(--cf-text-muted)' }}>{formatDateTime(fb.created_at)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
