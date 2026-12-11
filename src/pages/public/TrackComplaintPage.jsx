import { useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui/primitives';
import { PriorityBadge, StatusBadge } from '@/components/common/StatusBadge';
import { StatusTimeline } from '@/components/common/StatusTimeline';
import { LeafletMap } from '@/components/common/LeafletMap';

export function TrackComplaintPage() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);

  const handleTrack = async (e) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const res = await fetch(`/api/public/track/${encodeURIComponent(cleaned)}`);
      if (res.status === 404) {
        setResult(null);
      } else if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'Unable to look up complaint.');
        setResult(null);
      } else {
        setResult(await res.json());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up complaint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cf-container" style={{ maxWidth: 880, padding: '44px 20px' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 className="cf-h2">Track Public Complaint</h1>
        <p className="cf-muted">
          Enter your Complaint ID (e.g. <code>CF-2026-00001</code>) to check live status.
        </p>
      </div>

      <form onSubmit={handleTrack} className="cf-flex" style={{ marginTop: 26 }}>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter Complaint ID (e.g. CF-2026-00001)"
          style={{ flex: 1, height: 46 }}
        />
        <Button type="submit" size="lg" variant="teal" disabled={loading}>
          <Search size={16} />
          {loading ? 'Searching...' : 'Track'}
        </Button>
      </form>

      {error && <div className="cf-alert cf-alert-error" style={{ marginTop: 20 }}>{error}</div>}

      {searched && !loading && !error && !result && (
        <Card className="cf-card-dashed" style={{ marginTop: 24 }}>
          <CardContent style={{ textAlign: 'center', padding: 36 }}>
            No complaint matched ID <strong>{code.trim().toUpperCase()}</strong>.
          </CardContent>
        </Card>
      )}

      {result && (
        <div className="cf-stack" style={{ marginTop: 28 }}>
          <Card>
            <CardHeader style={{ borderBottom: '1px solid var(--cf-border)', paddingBottom: 14 }}>
              <div>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>{result.complaint_code}</p>
                <CardTitle style={{ fontSize: 20, marginTop: 4 }}>{result.title}</CardTitle>
                <p className="cf-muted" style={{ fontSize: 12 }}>
                  {result.category} • {result.location_name}{result.city ? `, ${result.city}` : ''}
                </p>
              </div>
              <div className="cf-flex">
                <PriorityBadge priority={result.priority} />
                <StatusBadge status={result.status} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="cf-grid-3">
                <div><p className="cf-muted" style={{ fontSize: 12 }}>Department</p><strong>{result.department_name || 'Pending Assignment'}</strong></div>
                <div><p className="cf-muted" style={{ fontSize: 12 }}>Reported On</p><strong>{formatDateTime(result.created_at)}</strong></div>
                <div><p className="cf-muted" style={{ fontSize: 12 }}>Last Updated</p><strong>{formatDateTime(result.updated_at)}</strong></div>
              </div>
              {result.admin_remarks && (
                <div className="cf-alert cf-alert-teal" style={{ marginTop: 14 }}>
                  <strong>Latest Remarks:</strong> {result.admin_remarks}
                </div>
              )}
            </CardContent>
          </Card>

          {result.latitude && result.longitude && (
            <Card>
              <CardHeader>
                <CardTitle className="cf-flex"><ShieldCheck size={16} color="var(--cf-accent)" />Approximate Locality Map</CardTitle>
              </CardHeader>
              <CardContent>
                <LeafletMap
                  centerLat={result.latitude}
                  centerLng={result.longitude}
                  zoom={14}
                  height={250}
                  markers={[{ id: result.complaint_code, lat: result.latitude, lng: result.longitude, title: result.title, code: result.complaint_code, status: result.status, locationName: result.location_name }]}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Resolution Timeline</CardTitle></CardHeader>
            <CardContent>
              <StatusTimeline currentStatus={result.status} history={result.history || []} anonymizeActors />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
