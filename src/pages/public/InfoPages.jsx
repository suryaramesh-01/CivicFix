import { Link } from 'react-router-dom';
import { HelpCircle, Shield } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui/primitives';

export function FaqPage() {
  const faqs = [
    { q: 'How do I report a civic issue?', a: 'Sign in with a Citizen account, open "Report Issue", enter the problem details, pin the GPS location, attach photos/videos, and submit.' },
    { q: 'Can I track a complaint without logging in?', a: 'Yes. Visit Track Complaint and enter your Complaint ID (such as CF-2026-00001). Personal info is masked for privacy.' },
    { q: 'What happens if the problem is not actually solved?', a: 'On Complaint Details or Feedback, select "No" for whether the issue was solved and provide a reason to automatically reopen it.' },
    { q: 'What file formats are supported?', a: 'Images in JPG, JPEG, and PNG (up to 5 MB) and videos in MP4 and WEBM (up to 25 MB) stored securely in MongoDB.' },
    { q: 'Can public users register as Admin or Staff?', a: 'No. Public registration always creates Citizen accounts. Staff and Admin roles are provisioned by an Administrator.' },
  ];

  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 840, padding: '44px 20px' }}>
      <h1 className="cf-h2">Frequently Asked Questions</h1>
      {faqs.map((item) => (
        <Card key={item.q}>
          <CardContent>
            <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>{item.q}</h2>
            <p className="cf-muted" style={{ margin: 0 }}>{item.a}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function HelpSupportPage() {
  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 840, padding: '44px 20px' }}>
      <div className="cf-flex"><HelpCircle size={26} color="var(--cf-accent)" /><h1 className="cf-h2">Help &amp; Support</h1></div>
      <Card>
        <CardContent className="cf-stack">
          <p className="cf-muted" style={{ margin: 0 }}>Quick troubleshooting tips for filing reports and using accessibility tools:</p>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, color: 'var(--cf-text-muted)' }}>
            <li><strong>Location Permission:</strong> Allow browser location access when clicking "Use Current GPS" or click directly on the map.</li>
            <li><strong>Voice Input:</strong> Supported in Chrome and Edge browsers with microphone permission enabled.</li>
            <li><strong>Notifications:</strong> Real-time alerts appear in your top bell icon and Notifications page.</li>
          </ul>
          <div className="cf-flex">
            <Link to="/track"><Button variant="teal">Track a Complaint</Button></Link>
            <Link to="/contact"><Button variant="outline">Contact Helpdesk</Button></Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 840, padding: '44px 20px' }}>
      <div className="cf-flex"><Shield size={24} color="var(--cf-accent)" /><h1 className="cf-h2">Privacy Policy</h1></div>
      <Card>
        <CardContent className="cf-stack-sm" style={{ fontSize: 14 }}>
          <p>CivicFix collects only the information needed to investigate and resolve public infrastructure issues.</p>
          <p><strong>Access Control:</strong> Citizen profiles, street addresses, phone numbers, and uploaded evidence are protected by JWT role authorization in MongoDB.</p>
          <p><strong>Public Tracking:</strong> Public tracking shows only anonymized complaint milestones, category, locality name, and rounded coordinates.</p>
        </CardContent>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 840, padding: '44px 20px' }}>
      <h1 className="cf-h2">Terms & Conditions</h1>
      <Card>
        <CardContent className="cf-stack-sm" style={{ fontSize: 14 }}>
          <p>Users agree to submit truthful civic issue reports and authentic photographic or video evidence.</p>
          <p>Duplicate, spam, or fabricated submissions may be rejected by municipal administrators with documented remarks.</p>
          <p>For life-threatening emergencies, always dial local emergency services directly.</p>
        </CardContent>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div style={{ minHeight: '65vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
      <p style={{ fontSize: 56, fontWeight: 900, margin: 0, color: 'var(--cf-navy)' }}>404</p>
      <h1 style={{ margin: '8px 0', fontSize: 24 }}>Page Not Found</h1>
      <p className="cf-muted">The CivicFix page you requested does not exist.</p>
      <Link to="/" style={{ marginTop: 18 }}>
        <Button variant="teal">Return to Home</Button>
      </Link>
    </div>
  );
}
