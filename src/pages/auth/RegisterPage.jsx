import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Upload, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/api';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/constants';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives';

export function RegisterPage() {
  const { setSessionUser, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Profile picture must be JPG, JPEG, or PNG.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Profile picture must be under 5 MB.');
      return;
    }
    setAvatarFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2 || phone.trim().length < 8 || password.length < 8 || address.trim().length < 4) {
      setError('Please enter valid details (password must be at least 8 characters).');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
        }),
      });

      setSessionUser(data.token, data.user);

      if (avatarFile) {
        const form = new FormData();
        form.append('avatar', avatarFile);
        await apiRequest('/api/auth/avatar', { method: 'POST', body: form }).catch(() => {});
        await refreshProfile();
      }

      toast.success('Account created! Welcome to CivicFix.');
      navigate('/citizen/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '84vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
      <Card style={{ width: '100%', maxWidth: 560 }}>
        <CardHeader style={{ flexDirection: 'column' }}>
          <CardTitle style={{ fontSize: 22 }}>Create Citizen Account</CardTitle>
          <CardDescription>Sign up to report neighborhood issues and follow repair progress.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && <div className="cf-alert cf-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

          <form onSubmit={handleSubmit} className="cf-stack">
            <div className="cf-grid-2">
              <div className="cf-field"><Label htmlFor="reg-name">Full Name</Label><Input id="reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
              <div className="cf-field"><Label htmlFor="reg-phone">Phone Number</Label><Input id="reg-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
            </div>
            <div className="cf-grid-2">
              <div className="cf-field"><Label htmlFor="reg-email">Email Address</Label><Input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div className="cf-field"><Label htmlFor="reg-password">Password (min 8 chars)</Label><Input id="reg-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
            </div>
            <div className="cf-field"><Label htmlFor="reg-address">Residential Address</Label><Input id="reg-address" value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
            <div className="cf-grid-2">
              <div className="cf-field"><Label htmlFor="reg-city">City</Label><Input id="reg-city" value={city} onChange={(e) => setCity(e.target.value)} required /></div>
              <div className="cf-field"><Label htmlFor="reg-state">State</Label><Input id="reg-state" value={stateName} onChange={(e) => setStateName(e.target.value)} required /></div>
            </div>

            <div className="cf-field">
              <Label htmlFor="reg-avatar">Profile Picture (Optional, JPG/PNG ≤ 5MB)</Label>
              <label className="cf-upload-drop" style={{ flexDirection: 'row', padding: 12 }}>
                <Upload size={16} color="var(--cf-accent)" />
                <span>{avatarFile ? avatarFile.name : 'Choose a profile photo (optional)'}</span>
                <input id="reg-avatar" type="file" accept="image/jpeg,image/png,image/jpg" onChange={handleAvatarChange} style={{ display: 'none' }} />
              </label>
            </div>

            <Button type="submit" variant="teal" fullWidth disabled={loading}>
              <UserPlus size={16} />
              {loading ? 'Creating Account...' : 'Create Citizen Account'}
            </Button>
          </form>

          <p style={{ marginTop: 14, textAlign: 'center', fontSize: 12, color: 'var(--cf-text-muted)' }}>
            Already registered?{' '}
            <Link to="/login" style={{ fontWeight: 700, color: 'var(--cf-teal)' }}>Sign In</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
