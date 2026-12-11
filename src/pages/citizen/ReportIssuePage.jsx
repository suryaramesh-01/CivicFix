import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, LocateFixed, Sparkles, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES } from '@/lib/constants';
import { validateMediaFile } from '@/lib/utils';
import { analyzeComplaintWithAi } from '@/services/ai';
import { submitComplaint, uploadComplaintMediaFile } from '@/services/complaints';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { LeafletMap } from '@/components/common/LeafletMap';
import { VoiceInputButton } from '@/components/common/VoiceControls';

export function ReportIssuePage() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Water Leakage');
  const [priority, setPriority] = useState('medium');
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState(profile?.city || '');
  const [stateName, setStateName] = useState(profile?.state || '');
  const [latitude, setLatitude] = useState(13.0827);
  const [longitude, setLongitude] = useState(80.2707);
  const [incidentAt, setIncidentAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [contactName, setContactName] = useState(profile?.full_name || '');
  const [contactPhone, setContactPhone] = useState(profile?.phone || '');
  const [contactEmail, setContactEmail] = useState(profile?.email || '');
  const [files, setFiles] = useState([]);

  const [aiResult, setAiResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        toast.success('GPS coordinates captured.');
      },
      (err) => toast.error(`Location error: ${err.message}`),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    const accepted = [];
    for (const file of selected) {
      const check = validateMediaFile(file);
      if (!check.valid) toast.error(check.error || 'Unsupported file.');
      else accepted.push(file);
    }
    setFiles((prev) => [...prev, ...accepted].slice(0, 6));
  };

  const handleRunAiAssist = async () => {
    if (!title.trim() && !description.trim()) {
      toast.error('Enter an issue title or description first.');
      return;
    }
    setAnalyzing(true);
    try {
      const result = await analyzeComplaintWithAi({ title, description, category, latitude, longitude });
      setAiResult(result);
      toast.success('AI analysis and duplicate check completed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!profile?.id) return;

    if (!title.trim() || !description.trim() || !locationName.trim() || !address.trim() || !contactName.trim() || !contactPhone.trim()) {
      toast.error('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitComplaint({
        title,
        description,
        category,
        priority,
        ai_suggested_priority: aiResult?.suggestedPriority ?? null,
        ai_analysis: aiResult ?? undefined,
        location_name: locationName,
        address,
        city,
        state: stateName,
        latitude,
        longitude,
        incident_at: new Date(incidentAt).toISOString(),
        contact_name: contactName,
        contact_phone: contactPhone,
        contact_email: contactEmail,
      });

      for (const file of files) {
        await uploadComplaintMediaFile({
          complaintId: created.id,
          file,
          bucket: 'complaint-evidence',
          stage: 'evidence',
        });
      }

      toast.success(`Complaint ${created.complaint_code} submitted successfully!`);
      navigate(`/citizen/complaints/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cf-stack" style={{ maxWidth: 1060, margin: '0 auto' }}>
      <div>
        <h1 className="cf-page-title">Report a Public Issue</h1>
        <p className="cf-muted">Provide details, evidence (stored in MongoDB), and pin the location on the map.</p>
      </div>

      <form onSubmit={handleSubmit} className="cf-grid-sidebar">
        <div className="cf-stack">
          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle>Issue Details</CardTitle>
              <CardDescription>Type your report or use Voice Input in English or Tamil.</CardDescription>
            </CardHeader>
            <CardContent className="cf-stack">
              <div className="cf-field">
                <Label htmlFor="issue-title">Complaint Title *</Label>
                <Input id="issue-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Burst water main flooding 2nd Avenue" required />
              </div>

              <div className="cf-field">
                <div className="cf-between">
                  <Label htmlFor="issue-desc">Detailed Description *</Label>
                  <VoiceInputButton language={language} onTranscript={(spoken) => setDescription((prev) => (prev ? `${prev} ${spoken}` : spoken))} />
                </div>
                <Textarea id="issue-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe severity, landmarks, and duration..." required />
              </div>

              <div className="cf-alert cf-alert-teal cf-between">
                <div><strong>Smart Assistant:</strong> Suggest category, priority, summary & check nearby duplicates.</div>
                <Button size="sm" variant="teal" onClick={handleRunAiAssist} disabled={analyzing}>
                  <Sparkles size={14} />
                  {analyzing ? 'Analyzing...' : 'Analyze with AI'}
                </Button>
              </div>

              {aiResult && (
                <div className="cf-card cf-card-soft" style={{ padding: 14, fontSize: 12 }}>
                  <div className="cf-between" style={{ marginBottom: 8 }}>
                    <strong>AI Suggestions ({aiResult.llmConfigured ? 'Gemini LLM' : 'Rule-Based Triage'})</strong>
                    <Badge variant="teal">Confidence: {Math.round(aiResult.categoryConfidence * 100)}%</Badge>
                  </div>
                  <div className="cf-flex" style={{ marginBottom: 8 }}>
                    <span>Category: <strong>{aiResult.suggestedCategory}</strong></span>
                    <Button size="sm" variant="outline" onClick={() => setCategory(aiResult.suggestedCategory)}>Apply Category</Button>
                    <span>Priority: <strong style={{ textTransform: 'uppercase' }}>{aiResult.suggestedPriority}</strong></span>
                    <Button size="sm" variant="outline" onClick={() => setPriority(aiResult.suggestedPriority)}>Apply Priority</Button>
                  </div>
                  <p className="cf-muted" style={{ margin: 0 }}><strong>Summary:</strong> {aiResult.summary}</p>
                  {aiResult.duplicates.length > 0 && (
                    <div className="cf-alert cf-alert-warning" style={{ marginTop: 10, flexDirection: 'column', gap: 4 }}>
                      <strong className="cf-flex"><AlertTriangle size={14} />Potential Similar Open Complaints ({aiResult.duplicates.length})</strong>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {aiResult.duplicates.map((dup) => (
                          <li key={dup.id}><strong>{dup.complaint_code}</strong> — {dup.title} ({dup.location_name}, {dup.status})</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="cf-grid-3">
                <div className="cf-field">
                  <Label htmlFor="issue-cat">Category *</Label>
                  <Select id="issue-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {COMPLAINT_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </Select>
                </div>
                <div className="cf-field">
                  <Label htmlFor="issue-priority">Priority *</Label>
                  <Select id="issue-priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                    {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
                  </Select>
                </div>
                <div className="cf-field">
                  <Label htmlFor="issue-time">Date & Time *</Label>
                  <Input id="issue-time" type="datetime-local" value={incidentAt} onChange={(e) => setIncidentAt(e.target.value)} required />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle>Location & Map Pin</CardTitle>
              <CardDescription>Click anywhere on the map or capture your current GPS coordinates.</CardDescription>
            </CardHeader>
            <CardContent className="cf-stack">
              <div className="cf-grid-2">
                <div className="cf-field"><Label htmlFor="loc-name">Area / Landmark Name *</Label><Input id="loc-name" value={locationName} onChange={(e) => setLocationName(e.target.value)} required /></div>
                <div className="cf-field"><Label htmlFor="loc-addr">Full Street Address *</Label><Input id="loc-addr" value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
                <div className="cf-field"><Label htmlFor="loc-city">City</Label><Input id="loc-city" value={city} onChange={(e) => setCity(e.target.value)} /></div>
                <div className="cf-field"><Label htmlFor="loc-state">State</Label><Input id="loc-state" value={stateName} onChange={(e) => setStateName(e.target.value)} /></div>
              </div>

              <div className="cf-flex" style={{ alignItems: 'flex-end' }}>
                <div className="cf-field" style={{ flex: 1 }}>
                  <Label htmlFor="loc-lat">Latitude</Label>
                  <Input id="loc-lat" type="number" step="0.000001" value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} />
                </div>
                <div className="cf-field" style={{ flex: 1 }}>
                  <Label htmlFor="loc-lng">Longitude</Label>
                  <Input id="loc-lng" type="number" step="0.000001" value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} />
                </div>
                <Button variant="outline" onClick={handleGetGps}>
                  <LocateFixed size={15} color="var(--cf-accent)" />
                  Use Current GPS
                </Button>
              </div>

              <LeafletMap
                centerLat={latitude}
                centerLng={longitude}
                zoom={14}
                height={260}
                interactivePick
                onPickLocation={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
                markers={[{ id: 'draft-pin', lat: latitude, lng: longitude, title: title || 'Selected Issue Location', locationName: locationName || address }]}
              />
            </CardContent>
          </Card>
        </div>

        <div className="cf-stack">
          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle>Evidence Upload</CardTitle>
              <CardDescription>JPG, PNG, JPEG (≤ 5MB) or MP4, WEBM (≤ 25MB).</CardDescription>
            </CardHeader>
            <CardContent className="cf-stack-sm">
              <label className="cf-upload-drop">
                <Upload size={22} color="var(--cf-accent)" />
                <span>Click to attach images or videos</span>
                <span style={{ fontSize: 11 }}>Up to 6 files (saved to MongoDB)</span>
                <input type="file" multiple accept="image/jpeg,image/png,image/jpg,video/mp4,video/webm" onChange={handleFilesSelected} style={{ display: 'none' }} />
              </label>

              {files.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="cf-between cf-card" style={{ padding: '8px 12px', fontSize: 12 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                  <button type="button" onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626' }}>
                    <X size={15} />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Contact Details</CardTitle></CardHeader>
            <CardContent className="cf-stack">
              <div className="cf-field"><Label htmlFor="c-name">Contact Name *</Label><Input id="c-name" value={contactName} onChange={(e) => setContactName(e.target.value)} required /></div>
              <div className="cf-field"><Label htmlFor="c-phone">Phone Number *</Label><Input id="c-phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required /></div>
              <div className="cf-field"><Label htmlFor="c-email">Email</Label><Input id="c-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></div>
              <Button type="submit" variant="teal" fullWidth disabled={submitting}>
                {submitting ? 'Submitting Complaint...' : 'Submit Complaint'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
