import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetUrl, setResetUrl] = useState(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setSent(true);
      if (data.resetUrl) setResetUrl(data.resetUrl);
      toast.success('Password reset link generated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Card style={{ width: '100%', maxWidth: 440 }}>
        <CardHeader style={{ flexDirection: 'column' }}>
          <CardTitle>Forgot Password</CardTitle>
          <CardDescription>Enter your account email to generate a password reset link.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="cf-stack">
              <p style={{ margin: 0, fontSize: 14 }}>Reset instructions processed for <strong>{email}</strong>.</p>
              {resetUrl && <Link to={resetUrl}><Button variant="teal" fullWidth>Continue to Reset Password</Button></Link>}
              <Link to="/login"><Button variant="outline" fullWidth>Back to Sign In</Button></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="cf-stack">
              <div className="cf-field">
                <Label htmlFor="fp-email">Email Address</Label>
                <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <Button type="submit" variant="teal" fullWidth disabled={loading}>
                <Mail size={16} />
                {loading ? 'Processing...' : 'Request Reset Link'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
