import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ROLE_HOME_ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui/primitives';

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/how-it-works', label: 'How It Works' },
    { to: '/track', label: t('trackComplaint') },
    { to: '/about', label: 'About Us' },
    { to: '/faq', label: 'FAQ' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="cf-public-shell">
      <div className="cf-civic-strip">
        <div className="cf-container cf-between">
          <span>MUNICIPAL PUBLIC WORKS • CITIZEN ISSUE REPORTING &amp; TRACKING PORTAL</span>
          <span>HELPLINE: 1800-425-2484</span>
        </div>
      </div>

      <header className="cf-navbar">
        <div className="cf-container cf-navbar-inner">
          <Link to="/" className="cf-brand">
            <div className="cf-brand-logo">
              <ShieldCheck size={20} />
            </div>
            <span>CivicFix</span>
          </Link>

          <nav className="cf-nav-links">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `cf-nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="cf-nav-actions">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
            >
              {language === 'en' ? 'தமிழ்' : 'EN'}
            </Button>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>
            {profile ? (
              <Link to={ROLE_HOME_ROUTES[profile.role]}>
                <Button variant="teal" size="sm">Go to Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">{t('login')}</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">{t('register')}</Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="cf-mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="cf-mobile-menu">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="cf-nav-link"
                style={{ padding: '6px 0' }}
              >
                {item.label}
              </Link>
            ))}
            <div className="cf-flex" style={{ paddingTop: 8, borderTop: '1px solid var(--cf-border)' }}>
              {profile ? (
                <Link to={ROLE_HOME_ROUTES[profile.role]} style={{ width: '100%' }}>
                  <Button variant="teal" fullWidth>Open Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} style={{ flex: 1 }}>
                    <Button variant="outline" fullWidth>Sign In</Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} style={{ flex: 1 }}>
                    <Button fullWidth>Register</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer className="cf-footer">
        <div className="cf-container cf-footer-grid">
          <div>
            <div className="cf-flex" style={{ marginBottom: 10 }}>
              <ShieldCheck size={22} style={{ color: '#e09f7d' }} />
              <strong style={{ color: '#fff', fontSize: 18, fontFamily: 'var(--cf-serif)' }}>CivicFix</strong>
            </div>
            <p style={{ fontSize: 14, color: '#c8c4bc', margin: 0 }}>
              Helping residents and local crews keep neighborhoods clean, safe, and running smoothly.
            </p>
          </div>
          <div>
            <h4>Platform</h4>
            <ul>
              <li><Link to="/how-it-works">How It Works</Link></li>
              <li><Link to="/track">Track Complaint</Link></li>
              <li><Link to="/admin/login">Admin Login</Link></li>
              <li><Link to="/staff/login">Field Staff Login</Link></li>
              <li><Link to="/about">About CivicFix</Link></li>
            </ul>
          </div>
          <div>
            <h4>Support & Legal</h4>
            <ul>
              <li><Link to="/faq">FAQ</Link></li>
              <li><Link to="/help">Help & Support</Link></li>
              <li><Link to="/privacy">Privacy Policy</Link></li>
              <li><Link to="/terms">Terms & Conditions</Link></li>
            </ul>
          </div>
          <div>
            <h4>Municipal Helpdesk</h4>
            <p style={{ fontSize: 14, margin: '0 0 6px' }}>Civic Operations Center</p>
            <p style={{ fontSize: 14, margin: '0 0 6px' }}>support@civicfix.gov.example</p>
            <p style={{ fontSize: 14, margin: '0 0 10px' }}>Helpline: 1800-425-2484</p>
            <Link to="/contact" style={{ color: '#e09f7d', fontSize: 14, fontWeight: 600 }}>
              Contact Municipal Desk →
            </Link>
          </div>
        </div>
        <div className="cf-footer-bottom">
          © {new Date().getFullYear()} CivicFix – Smart Public Issue Management System.
        </div>
      </footer>
    </div>
  );
}
