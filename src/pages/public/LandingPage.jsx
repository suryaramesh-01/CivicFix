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
  { name: 'Water Leakage', icon: <Droplets size={20} />, desc: 'Burst pipes, leaks, and water supply breaks.' },
  { name: 'Road Damage', icon: <Construction size={20} />, desc: 'Potholes, uneven paving, and damaged curbs.' },
  { name: 'Garbage Collection', icon: <Trash2 size={20} />, desc: 'Missed pickups, overflowing bins, and dumping.' },
  { name: 'Drainage Problems', icon: <Waves size={20} />, desc: 'Blocked storm drains and waterlogging.' },
  { name: 'Street Light Problems', icon: <Lightbulb size={20} />, desc: 'Outages on streets, parks, and walkways.' },
  { name: 'Electricity Issues', icon: <Zap size={20} />, desc: 'Damaged poles, loose wires, and power faults.' },
  { name: 'Public Safety', icon: <ShieldAlert size={20} />, desc: 'Open pits, broken railings, and road hazards.' },
  { name: 'Sanitation', icon: <Sparkles size={20} />, desc: 'Public restrooms, cleaning, and hygiene needs.' },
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
      {/* Hero Section */}
      <section className="cf-hero">
        <div className="cf-container cf-hero-grid">
          <div className="cf-stack">
            <div>
              <span className="cf-pill">
                <MapPin size={14} />
                Neighborhood Issue Reporting
              </span>
            </div>
            <h1 className="cf-h1">Building Better Communities Together.</h1>
            <p className="cf-muted" style={{ fontSize: 17, maxWidth: 540 }}>
              Spot a pothole, water leak, or broken streetlight? Report it in under a minute and
              follow local crews until the work is done.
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
              style={{ width: '100%', maxWidth: 500, borderRadius: 18, border: '1px solid var(--cf-border)', boxShadow: '0 16px 36px rgba(15,41,66,0.12)' }}
            />
          </div>
        </div>
      </section>

      {/* Our Impact */}
      <section className="cf-section-white">
        <div className="cf-container">
          <div style={{ marginBottom: 24 }}>
            <p className="cf-eyebrow">Our Impact</p>
            <h2 className="cf-h2">Community Progress at a Glance</h2>
          </div>

          <div className="cf-grid-4">
            <Card className="cf-card-soft">
              <CardContent>
                <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>Total Issues Reported</p>
                <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, color: 'var(--cf-navy)' }}>
                  {statsLoaded ? (stats?.total_complaints ?? 0) : '—'}
                </p>
              </CardContent>
            </Card>
            <Card className="cf-card-soft">
              <CardContent>
                <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>Issues Fixed</p>
                <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, color: 'var(--cf-teal)' }}>
                  {statsLoaded ? (stats?.resolved_complaints ?? 0) : '—'}
                </p>
              </CardContent>
            </Card>
            <Card className="cf-card-soft">
              <CardContent>
                <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>Average Fix Time</p>
                <p style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, color: 'var(--cf-navy)' }}>
                  {statsLoaded ? `${stats?.avg_resolution_hours ?? 0} hrs` : '—'}
                </p>
              </CardContent>
            </Card>
            <Card className="cf-card-soft">
              <CardContent>
                <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>Resident Rating</p>
                <p className="cf-flex" style={{ margin: '8px 0 0', fontSize: 30, fontWeight: 800, color: '#d97706' }}>
                  {statsLoaded ? `${stats?.avg_rating ?? 0}/5` : '—'}
                  <Star size={22} fill="#fbbf24" color="#f59e0b" />
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How CivicFix Works */}
      <section className="cf-section">
        <div className="cf-container">
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <p className="cf-eyebrow">How It Works</p>
            <h2 className="cf-h2">Four Simple Steps</h2>
          </div>

          <div className="cf-grid-4">
            {[
              { title: '1. Pin the Problem', desc: 'Drop a pin on the map, add photos or video, and describe what needs fixing.', icon: <MapPin size={20} /> },
              { title: '2. Quick Review', desc: 'We verify the report and send it straight to the right city team.', icon: <ClipboardCheck size={20} /> },
              { title: '3. Crew on Site', desc: 'Field officers accept the job and share live progress updates.', icon: <UserCheck size={20} /> },
              { title: '4. Verified Fix', desc: 'See completion photos and confirm the problem is truly solved.', icon: <CheckCircle2 size={20} /> },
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
        </div>
      </section>

      {/* Main Complaint Categories */}
      <section className="cf-section-white">
        <div className="cf-container">
          <div className="cf-between" style={{ marginBottom: 26 }}>
            <div>
              <p className="cf-eyebrow">Categories</p>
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
                  <h3 style={{ margin: '14px 0 4px', fontSize: 15 }}>{cat.name}</h3>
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
              <p className="cf-eyebrow">Clear Accountability</p>
              <h2 className="cf-h2">How Issues Get Resolved</h2>
            </div>
            <p className="cf-muted" style={{ margin: 0 }}>
              Every report follows a transparent timeline with clear deadlines and photo proof before
              a case can be closed.
            </p>
            <div className="cf-stack-sm">
              <div className="cf-flex"><CheckCircle2 size={16} color="#0d9488" /><span>Priority deadlines keep urgent hazards moving first.</span></div>
              <div className="cf-flex"><CheckCircle2 size={16} color="#0d9488" /><span>Crews upload after-work photos before marking any task done.</span></div>
              <div className="cf-flex"><CheckCircle2 size={16} color="#0d9488" /><span>Residents can reopen a complaint if the fix isn’t complete.</span></div>
            </div>
          </div>

          <div className="cf-grid-2">
            {[
              { label: 'Submitted & Reviewed', note: 'Checked & prioritized by staff' },
              { label: 'Assigned to Crew', note: 'Routed to the local department' },
              { label: 'Work in Progress', note: 'Live site notes & photos' },
              { label: 'Verified & Closed', note: 'Photo proof & citizen rating' },
            ].map((box, i) => (
              <Card key={box.label} style={i % 2 === 1 ? { borderColor: '#99f6e4', background: '#f0fdfa55' } : undefined}>
                <CardContent>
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
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <p className="cf-eyebrow">Community Voices</p>
            <h2 className="cf-h2">Citizen Feedback</h2>
          </div>

          {stats?.testimonials && stats.testimonials.length > 0 ? (
            <div className="cf-grid-3">
              {stats.testimonials.map((item, idx) => (
                <Card key={idx} className="cf-card-soft">
                  <CardContent>
                    <div className="cf-flex" style={{ gap: 2, color: '#f59e0b' }}>
                      {Array.from({ length: item.rating }).map((_, i) => (
                        <Star key={i} size={15} fill="#fbbf24" />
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
            <p style={{ textAlign: 'center', color: 'var(--cf-text-muted)', fontSize: 14 }}>
              Citizen reviews appear here once completed complaints are rated.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
