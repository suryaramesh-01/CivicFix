import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/api';
import { ROLE_HOME_ROUTES } from '@/lib/constants';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives';

const PORTAL_META = {
  all: {
    title: 'Sign in to CivicFix',
    subtitle: 'Enter your email and password to open your portal.',
    icon: <Users size={22} />,
  },
  admin: {
    title: 'Administrator Login',
    subtitle: 'Sign in to manage all complaints, staff assignments, and analytics.',
    icon: <ShieldCheck size={22} />,
  },
  staff: {
    title: 'Field Staff Login',
    subtitle: 'Sign in to view assigned complaints and upload progress proof.',
    icon: <UserCheck size={22} />,
  },
};

export function LoginPage({ portal = 'all' }) {
  const { profile, setSessionUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (profile) {
      navigate(ROLE_HOME_ROUTES[profile.role], { replace: true });
    }
  }, [profile, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          portalRole: portal === 'all' ? undefined : portal,
        }),
      });

      setSessionUser(data.token, data.user);
      toast.success('Signed in successfully.');
      navigate(ROLE_HOME_ROUTES[data.user.role] || '/citizen/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const meta = PORTAL_META[portal];

  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
      <Card style={{ width: '100%', maxWidth: 440 }}>
        <CardHeader style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <div className="cf-brand-logo" style={{ width: 44, height: 44, marginBottom: 8 }}>
            {meta.icon}
          </div>
          <CardTitle style={{ fontSize: 22 }}>{meta.title}</CardTitle>
          <CardDescription>{meta.subtitle}</CardDescription>

          <div className="cf-portal-tabs" style={{ width: '100%' }}>
            <Link to="/login" className={`cf-portal-tab ${portal === 'all' ? 'active' : ''}`}>Citizen</Link>
            <Link to="/staff/login" className={`cf-portal-tab ${portal === 'staff' ? 'active' : ''}`}>Staff</Link>
            <Link to="/admin/login" className={`cf-portal-tab ${portal === 'admin' ? 'active' : ''}`}>Admin</Link>
          </div>
        </CardHeader>

        <CardContent className="cf-stack">
          {error && <div className="cf-alert cf-alert-error">{error}</div>}

          <form onSubmit={handleLogin} className="cf-stack">
            <div className="cf-field">
              <Label htmlFor="login-email">Email Address</Label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="cf-field">
              <div className="cf-between">
                <Label htmlFor="login-password">Password</Label>
                <Link to="/forgot-password" style={{ fontSize: 12, fontWeight: 600, color: 'var(--cf-teal)' }}>
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <Button type="submit" fullWidth variant="teal" disabled={loading}>
              <LogIn size={16} />
              {loading ? 'Signing in...' : portal === 'admin' ? 'Sign In as Admin' : portal === 'staff' ? 'Sign In as Staff' : 'Sign In'}
            </Button>
          </form>

          {portal === 'all' ? (
            <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--cf-text-muted)', margin: 0 }}>
              New citizen?{' '}
              <Link to="/register" style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>
                Create a Citizen Account
              </Link>
            </p>
          ) : (
            <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--cf-text-muted)', margin: 0 }}>
              {portal === 'admin'
                ? 'Demo Admin: admin@civicfix.gov / Admin@12345'
                : 'Demo Staff: staff@civicfix.gov / Staff@12345'}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
