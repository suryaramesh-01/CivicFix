import { Building2, CheckCircle2, Globe, ShieldCheck, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/primitives';

export function AboutPage() {
  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 960, padding: '44px 20px' }}>
      <div>
        <p className="cf-eyebrow">About CivicFix</p>
        <h1 className="cf-h2">Modern Civic Issue Governance Built for Transparency</h1>
        <p className="cf-muted" style={{ fontSize: 16 }}>
          CivicFix connects residents, department supervisors, and field engineering crews on one
          platform with unique tracking IDs, SLA deadlines, and photo verification.
        </p>
      </div>

      <div className="cf-grid-3">
        {[
          { icon: <Users size={20} />, title: 'Citizen-First Intake', desc: 'GPS capture, photo/video evidence in MongoDB, Tamil & English voice input, and live notifications.' },
          { icon: <Building2 size={20} />, title: 'Department Accountability', desc: 'Role-isolated dashboards for Water, Roads, Sanitation, Electrical, Drainage, and Admin.' },
          { icon: <ShieldCheck size={20} />, title: 'Verified Closure', desc: 'Staff upload after-work proof, admins verify quality, and citizens rate or reopen.' },
        ].map((item) => (
          <Card key={item.title}>
            <CardContent>
              <div className="cf-icon-box cf-accent-teal">{item.icon}</div>
              <h3 style={{ margin: '14px 0 6px', fontSize: 16 }}>{item.title}</h3>
              <p className="cf-muted" style={{ margin: 0 }}>{item.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card style={{ background: 'var(--cf-navy)', color: '#fff' }}>
        <CardContent className="cf-between" style={{ padding: 28 }}>
          <div>
            <h2 className="cf-flex" style={{ margin: 0, color: '#fff', fontSize: 20 }}>
              <Globe size={20} color="#2dd4bf" />
              Open-Standards Architecture
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#cbd5e1' }}>
              Powered by Node.js, Express, MongoDB GridFS, JWT security, and OpenStreetMap.
            </p>
          </div>
          <div className="cf-flex" style={{ color: '#5eead4', fontSize: 13 }}>
            <CheckCircle2 size={16} />
            Privacy-Preserved Tracking
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function HowItWorksPage() {
  const steps = [
    { title: '1. Submit Complaint with Evidence', body: 'Log in as a citizen, describe the issue (typing or Voice Input), attach photos or videos, and pin the coordinates on the map.' },
    { title: '2. Smart Triage & Duplicate Check', body: 'CivicFix suggests the category, priority level, and summary while checking nearby open reports.' },
    { title: '3. Municipal Review & Staff Assignment', body: 'Administrators review evidence, approve priority, and assign the issue to the relevant department and field officer.' },
    { title: '4. Field Execution & Before/After Proof', body: 'Field officers accept the assignment, post progress updates, and submit resolution remarks plus photographic/video proof.' },
    { title: '5. Verification, Closure & Feedback', body: 'Administrators verify the fix and close the ticket. Citizens rate the service or reopen unresolved cases.' },
  ];

  return (
    <div className="cf-container cf-stack" style={{ maxWidth: 840, padding: '44px 20px' }}>
      <div>
        <p className="cf-eyebrow">Workflow Guide</p>
        <h1 className="cf-h2">How CivicFix Works</h1>
      </div>
      {steps.map((s) => (
        <Card key={s.title}>
          <CardContent>
            <h2 style={{ margin: '0 0 6px', fontSize: 17, color: 'var(--cf-navy)' }}>{s.title}</h2>
            <p className="cf-muted" style={{ margin: 0 }}>{s.body}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
