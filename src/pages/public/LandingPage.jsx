import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Construction,
  Droplets,
  Lightbulb,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Waves,
  Zap,
} from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui/primitives';

const CATEGORY_CARDS = [
  { name: 'Water Leakage', icon: <Droplets size={18} />, desc: 'Burst pipes, leaks, and water supply breaks.' },
  { name: 'Road Damage', icon: <Construction size={18} />, desc: 'Potholes, uneven paving, and damaged curbs.' },
  { name: 'Garbage Collection', icon: <Trash2 size={18} />, desc: 'Missed pickups, overflowing bins, and dumping.' },
  { name: 'Drainage Problems', icon: <Waves size={18} />, desc: 'Blocked storm drains and waterlogging.' },
  { name: 'Street Light Problems', icon: <Lightbulb size={18} />, desc: 'Outages on streets, parks, and walkways.' },
  { name: 'Electricity Issues', icon: <Zap size={18} />, desc: 'Damaged poles, loose wires, and power faults.' },
  { name: 'Public Safety', icon: <ShieldAlert size={18} />, desc: 'Open pits, broken railings, and road hazards.' },
  { name: 'Sanitation', icon: <Sparkles size={18} />, desc: 'Public restrooms, cleaning, and hygiene needs.' },
];

export function LandingPage() {
  const [stats, setStats] = useState(null);
  const [statsLoaded, setStatsLoaded] = useState(false);

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/api/public/stats');
        if (res.ok) {
          setStats(await res.json());
        }
      } catch {
        // ignore in standalone test render
      } finally {
        setStatsLoaded(true);
      }
    }
    void loadStats();
  }, []);

  const categoryCount = (name) => stats?.categories?.find((c) => c.category === name)?.count ?? 0;

  return (
    <div>
      {/* Editorial Civic Hero Section */}
      <section className="cf-hero">
        <div className="cf-container cf-hero-grid">
          <div className="cf-stack">
            <div>
              <span className="cf-pill">
                <MapPin size={13} />
                Neighborhood Issue Reporting
              </span>
            </div>
            <h1 className="cf-h1">Building Better Communities Together.</h1>
            <p className="cf-muted" style={{ fontSize: 16, maxWidth: 530 }}>
              Spot a pothole, water leak, or broken streetlight? Report it in under a minute and
              follow local crews until the work is verified complete.
            </p>
            <div className="cf-flex">
              <Link to="/citizen/report">
                <Button size="lg" variant="teal">
                  Report Public Issues
                  <ArrowRight size={16} />
                </Button>
              </Link>
              <Link to="/track">
                <Button size="lg" variant="outline">
                  <Search size={16} />
                  Track Complaint
                </Button>
              </Link>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img
              src="/civicfix-hero.svg"
              alt="CivicFix community issue tracking overview"
              style={{
                width: '100%',
                maxWidth: 500,
                borderRadius: 6,
                border: '1px solid var(--cf-border)',
                boxShadow: '0 6px 18px rgba(26, 29, 33, 0.1)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Our Impact - Horizontal Civic Ledger */}
      <section className="cf-section-white">
        <div className="cf-container">
          <div className="cf-between" style={{ marginBottom: 20 }}>
            <div>
              <p className="cf-eyebrow">Public Record</p>
              <h2 className="cf-h2">Community Progress at a Glance</h2>
            </div>
            <span style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
              Live municipal database figures
            </span>
          </div>

          <div className="cf-ledger-strip">
            <div className="cf-ledger-cell">
              <p className="cf-stat-label">Total Issues Reported</p>
              <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--cf-navy)' }}>
                {statsLoaded ? (stats?.total_complaints ?? 0) : '—'}
              </p>
            </div>
            <div className="cf-ledger-cell">
              <p className="cf-stat-label">Issues Fixed</p>
              <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--cf-emerald)' }}>
                {statsLoaded ? (stats?.resolved_complaints ?? 0) : '—'}
              </p>
            </div>
            <div className="cf-ledger-cell">
              <p className="cf-stat-label">Average Fix Time</p>
              <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--cf-navy)' }}>
                {statsLoaded ? `${stats?.avg_resolution_hours ?? 0} hrs` : '—'}
              </p>
            </div>
            <div className="cf-ledger-cell">
              <p className="cf-stat-label">Resident Rating</p>
              <p className="cf-flex" style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--cf-amber)' }}>
                {statsLoaded ? `${stats?.avg_rating ?? 0}/5` : '—'}
                <Star size={20} fill="#9a6700" color="#9a6700" />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How CivicFix Works */}
      <section className="cf-section">
        <div className="cf-container">
          <div style={{ marginBottom: 26, borderBottom: '1px solid var(--cf-border)', paddingBottom: 14 }}>
            <p className="cf-eyebrow">Workflow</p>
            <h2 className="cf-h2">Four-Step Resolution Process</h2>
          </div>

          <div className="cf-grid-4">
            {[
              { step: 'STEP 01', title: 'Pin the Problem', desc: 'Drop a pin on the map, attach photos or video, and describe what needs fixing.', icon: <MapPin size={18} /> },
              { step: 'STEP 02', title: 'Quick Review', desc: 'Administrators verify the report and assign it to the right municipal team.', icon: <ClipboardCheck size={18} /> },
              { step: 'STEP 03', title: 'Crew on Site', desc: 'Field officers accept the assignment and post dated progress updates.', icon: <UserCheck size={18} /> },
              { step: 'STEP 04', title: 'Verified Fix', desc: 'Inspect after-work photos and confirm the problem is truly solved.', icon: <CheckCircle2 size={18} /> },
            ].map((item) => (
              <Card key={item.title} style={{ borderTop: '3px solid var(--cf-navy)' }}>
                <CardContent>
                  <div className="cf-between">
                    <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: 'var(--cf-accent)' }}>{item.step}</span>
                    <div className="cf-icon-box cf-accent-navy" style={{ width: 32, height: 32 }}>{item.icon}</div>
                  </div>
                  <h3 style={{ margin: '12px 0 6px', fontSize: 16 }}>{item.title}</h3>
                  <p className="cf-muted" style={{ margin: 0 }}>{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Main Complaint Categories */}
      <section className="cf-section-white">
        <div className="cf-container">
          <div className="cf-between" style={{ marginBottom: 24 }}>
            <div>
              <p className="cf-eyebrow">Service Directory</p>
              <h2 className="cf-h2">What Can You Report?</h2>
            </div>
            <Link to="/citizen/report">
              <Button variant="outline">Report an Issue</Button>
            </Link>
          </div>

          <div className="cf-grid-4">
            {CATEGORY_CARDS.map((cat) => (
              <Card key={cat.name} className="cf-card-soft">
                <CardContent>
                  <div className="cf-between">
                    <div className="cf-icon-box cf-accent-navy">{cat.icon}</div>
                    <span className="cf-badge cf-badge-default">{categoryCount(cat.name)}</span>
                  </div>
                  <h3 style={{ margin: '12px 0 4px', fontSize: 15 }}>{cat.name}</h3>
                  <p className="cf-muted" style={{ margin: 0 }}>{cat.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How Administration Resolves Issues */}
      <section className="cf-section">
        <div className="cf-container cf-grid-2" style={{ alignItems: 'center' }}>
          <div className="cf-stack">
            <div>
              <p className="cf-eyebrow">Public Accountability</p>
              <h2 className="cf-h2">How Issues Get Resolved</h2>
            </div>
            <p className="cf-muted" style={{ margin: 0 }}>
              Every report follows an auditable timeline with departmental deadlines and photo proof before
              a case can be marked closed.
            </p>
            <div className="cf-stack-sm">
              <div className="cf-flex"><CheckCircle2 size={16} color="#216e4e" /><span>Priority deadlines keep urgent infrastructure hazards moving first.</span></div>
              <div className="cf-flex"><CheckCircle2 size={16} color="#216e4e" /><span>Crews upload after-work photos before submitting work for verification.</span></div>
              <div className="cf-flex"><CheckCircle2 size={16} color="#216e4e" /><span>Residents can confirm closure or reopen a case if the issue persists.</span></div>
            </div>
          </div>

          <div className="cf-grid-2">
            {[
              { code: '01', label: 'Submitted & Reviewed', note: 'Checked & prioritized by admin staff' },
              { code: '02', label: 'Assigned to Crew', note: 'Routed to the municipal department' },
              { code: '03', label: 'Work in Progress', note: 'Dated field notes & progress photos' },
              { code: '04', label: 'Verified & Closed', note: 'Admin verification & citizen sign-off' },
            ].map((box) => (
              <Card key={box.label} style={{ borderLeft: '3px solid var(--cf-navy)' }}>
                <CardContent>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--cf-accent)', marginBottom: 4 }}>{box.code}</div>
                  <p style={{ margin: '0 0 4px', fontWeight: 700 }}>{box.label}</p>
                  <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>{box.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Citizen Feedback */}
      <section className="cf-section-white">
        <div className="cf-container">
          <div style={{ marginBottom: 24 }}>
            <p className="cf-eyebrow">Community Voices</p>
            <h2 className="cf-h2">Citizen Feedback</h2>
          </div>

          {stats?.testimonials && stats.testimonials.length > 0 ? (
            <div className="cf-grid-3">
              {stats.testimonials.map((item, idx) => (
                <Card key={idx} className="cf-card-soft">
                  <CardContent>
                    <div className="cf-flex" style={{ gap: 2, color: '#9a6700' }}>
                      {Array.from({ length: item.rating }).map((_, i) => (
                        <Star key={i} size={14} fill="#9a6700" color="#9a6700" />
                      ))}
                    </div>
                    <p style={{ margin: '12px 0', fontSize: 14 }}>“{item.comments}”</p>
                    <div className="cf-between" style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>
                      <strong>{item.citizen_display}</strong>
                      <span>{item.department_name}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--cf-text-muted)', fontSize: 14 }}>
              Citizen reviews appear here once completed complaints are rated.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
