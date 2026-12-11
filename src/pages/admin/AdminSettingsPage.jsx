import { useEffect, useState } from 'react';
import { CheckCircle2, Database, Mail, Sparkles } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives';
import { ProfilePage } from '@/pages/shared/ProfilePage';

export function AdminSettingsPage() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => {});
  }, []);

  return (
    <div className="cf-stack">
      <div className="cf-stack" style={{ maxWidth: 920, margin: '0 auto', width: '100%' }}>
        <h2 className="cf-h2" style={{ fontSize: 20 }}>System Integration Status</h2>
        <div className="cf-grid-3">
          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle className="cf-flex"><Database size={16} color="var(--cf-accent)" />MongoDB &amp; GridFS</CardTitle>
              <CardDescription>{health ? `Connected (${health.mode})` : 'Checking server...'}</CardDescription>
            </CardHeader>
            <CardContent>
              <span className="cf-flex" style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-emerald)' }}>
                <CheckCircle2 size={14} />{health?.ok ? 'Active' : 'Pending'}
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle className="cf-flex"><Mail size={16} color="var(--cf-accent)" />Resend Email Service</CardTitle>
              <CardDescription>{health?.emailConfigured ? 'Configured & Ready' : 'Optional: set RESEND_API_KEY in server/.env'}</CardDescription>
            </CardHeader>
            <CardContent style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
              Handles all 10 complaint lifecycle HTML notifications.
            </CardContent>
          </Card>

          <Card>
            <CardHeader style={{ flexDirection: 'column' }}>
              <CardTitle className="cf-flex"><Sparkles size={16} color="var(--cf-accent)" />AI &amp; Translation</CardTitle>
              <CardDescription>{health?.aiConfigured ? 'Gemini Connected' : 'Rule-based triage active'}</CardDescription>
            </CardHeader>
            <CardContent style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
              Set <code>GEMINI_API_KEY</code> or <code>GOOGLE_TRANSLATE_API_KEY</code> in <code>server/.env</code>.
            </CardContent>
          </Card>
        </div>
      </div>

      <ProfilePage />
    </div>
  );
}
