import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FilePlus2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAuthToken } from '@/lib/api';
import { fetchComplaints } from '@/services/complaints';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/notifications';
import { formatDateTime } from '@/lib/utils';
import { Button, Input } from '@/components/ui/primitives';

const ROLE_NAVS = {
  citizen: [
    { to: '/citizen/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/citizen/report', label: 'Report Issue', icon: <FilePlus2 size={17} /> },
    { to: '/citizen/complaints', label: 'My Complaints', icon: <ClipboardList size={17} /> },
    { to: '/citizen/notifications', label: 'Notifications', icon: <Bell size={17} /> },
    { to: '/citizen/feedback', label: 'Feedback', icon: <MessageSquareHeart size={17} /> },
    { to: '/citizen/profile', label: 'Profile & Settings', icon: <UserCog size={17} /> },
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/admin/complaints', label: 'Complaints', icon: <ClipboardList size={17} /> },
    { to: '/admin/users', label: 'Citizens & Users', icon: <Users size={17} /> },
    { to: '/admin/staff', label: 'Field Staff', icon: <UserCheck size={17} /> },
    { to: '/admin/departments', label: 'Departments', icon: <Building2 size={17} /> },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: <BarChart3 size={17} /> },
    { to: '/admin/feedback', label: 'Feedback Review', icon: <MessageSquareHeart size={17} /> },
    { to: '/admin/settings', label: 'Settings', icon: <Settings size={17} /> },
  ],
  staff: [
    { to: '/staff/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/staff/assigned', label: 'Assigned Work', icon: <ClipboardCheck size={17} /> },
    { to: '/staff/progress', label: 'Update Progress', icon: <Wrench size={17} /> },
    { to: '/staff/completed', label: 'Completed Work', icon: <CheckCircle2 size={17} /> },
    { to: '/staff/profile', label: 'Profile', icon: <UserCog size={17} /> },
  ],
};

export function DashboardLayout() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const role = profile?.role ?? 'citizen';
  const navItems = ROLE_NAVS[role];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!profile?.id) return;
    fetchNotifications().then(setNotifications).catch(() => {});
    const token = getAuthToken();
    if (!token) return;
    const source = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(token)}`);
    source.onmessage = (event) => {
      try {
        const item = JSON.parse(event.data);
        setNotifications((prev) => [item, ...prev]);
      } catch {
        // ignore keep-alive
      }
    };
    return () => source.close();
  }, [profile?.id]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const items = await fetchComplaints({ q, limit: 6 });
        setSearchResults(items);
      } catch {
        setSearchResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const detailBasePath =
    role === 'admin'
      ? '/admin/complaints'
      : role === 'staff'
        ? '/staff/complaints'
        : '/citizen/complaints';

  const handleOpenNotification = async (item) => {
    if (!item.is_read) {
      await markNotificationRead(item.id).catch(() => {});
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    }
    setNotifOpen(false);
    if (item.complaint_id) navigate(`${detailBasePath}/${item.complaint_id}`);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const SidebarInner = (
    <div className="cf-sidebar" style={{ height: '100%' }}>
      <div className="cf-sidebar-head">
        <Link to="/" className="cf-flex">
          <div className="cf-brand-logo" style={{ width: 32, height: 32 }}>
            <ShieldCheck size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontFamily: 'var(--cf-serif)', color: '#fff', lineHeight: 1 }}>CivicFix</div>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#e09f7d', marginTop: 4 }}>
              {role} portal
            </div>
          </div>
        </Link>
        <button
          type="button"
          className="cf-mobile-toggle"
          style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
          onClick={() => setSidebarOpen(false)}
        >
          <X size={18} />
        </button>
      </div>

      <nav className="cf-sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `cf-side-link ${isActive ? 'active' : ''}`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.to.endsWith('/notifications') && unreadCount > 0 && (
              <span className="cf-badge cf-badge-danger" style={{ marginLeft: 'auto', background: '#e11d48', color: '#fff', border: 'none' }}>
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="cf-sidebar-foot">
        <Link to="/help" className="cf-side-link" style={{ fontSize: 12 }}>
          <HelpCircle size={15} />
          Help & Support
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="cf-side-link"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#fda4af', fontSize: 12 }}
        >
          <LogOut size={15} />
          {t('logout')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="cf-dashboard-shell">
      <aside className="cf-sidebar-desktop">{SidebarInner}</aside>

      {sidebarOpen && (
        <div className="cf-drawer-overlay" onClick={() => setSidebarOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}>{SidebarInner}</div>
        </div>
      )}

      <div className="cf-main-area">
        <header className="cf-topbar">
          <div className="cf-flex" style={{ flex: 1 }}>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="cf-mobile-toggle"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>

            <div className="cf-input-icon-wrap" style={{ flex: 1, maxWidth: 420 }}>
              <Search size={15} className="cf-input-icon" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder={t('searchPlaceholder')}
                className="cf-input-with-icon"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="cf-search-dropdown">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigate(`${detailBasePath}/${item.id}`);
                      }}
                      style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', borderRadius: 8 }}
                    >
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cf-teal)' }}>{item.complaint_code}</div>
                        <div style={{ fontSize: 13 }}>{item.title}</div>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--cf-text-muted)' }}>{item.status}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="cf-flex">
            <Button size="sm" variant="outline" onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}>
              {language === 'en' ? 'தமிழ்' : 'EN'}
            </Button>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>

            <div style={{ position: 'relative' }}>
              <Button variant="ghost" size="icon" onClick={() => setNotifOpen((v) => !v)} aria-label="Notifications">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span style={{ position: 'absolute', right: 3, top: 3, background: '#dc2626', color: '#fff', borderRadius: 999, fontSize: 10, fontWeight: 700, padding: '1px 5px' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="cf-popover">
                  <div className="cf-between" style={{ padding: '10px 14px', borderBottom: '1px solid var(--cf-border)' }}>
                    <strong style={{ fontSize: 13 }}>Notifications</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        style={{ background: 'none', border: 'none', color: 'var(--cf-teal)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <p style={{ padding: 16, textAlign: 'center', fontSize: 12, color: 'var(--cf-text-muted)' }}>No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          style={{ width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none', borderBottom: '1px solid var(--cf-border)', background: !n.is_read ? 'var(--cf-surface-soft)' : 'transparent', cursor: 'pointer' }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700 }}>{n.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--cf-text-muted)', marginTop: 2 }}>{n.message}</div>
                          <div style={{ fontSize: 10, color: 'var(--cf-text-muted)', marginTop: 4 }}>{formatDateTime(n.created_at)}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="cf-flex" style={{ paddingLeft: 8, borderLeft: '1px solid var(--cf-border)' }}>
              <div style={{ width: 32, height: 32, borderRadius: 4, background: 'var(--cf-navy)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                {profile?.full_name?.slice(0, 2).toUpperCase() || 'CF'}
              </div>
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{profile?.full_name}</div>
                <div style={{ fontSize: 11, color: 'var(--cf-text-muted)', textTransform: 'capitalize' }}>{profile?.role}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="cf-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
