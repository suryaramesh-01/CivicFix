import { useEffect, useState } from 'react';
import { Save, Upload, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/constants';
import { apiRequest } from '@/lib/api';
import { getSignedUrl } from '@/lib/utils';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select } from '@/components/ui/primitives';

export function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const { setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateName, setStateName] = useState(profile?.state || '');
  const [preferredLang, setPreferredLang] = useState(profile?.preferred_language || 'en');
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setPhone(profile.phone || '');
    setAddress(profile.address || '');
    setCity(profile.city || '');
    setStateName(profile.state || '');
    setPreferredLang(profile.preferred_language || 'en');
    if (profile.avatar_url) {
      getSignedUrl('profile-avatars', profile.avatar_url).then(setAvatarUrl).catch(() => {});
    }
  }, [profile]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.id) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      toast.error('Upload a JPG or PNG image under 5 MB.');
      return;
    }
    try {
      const form = new FormData();
      form.append('avatar', file);
      await apiRequest('/api/auth/avatar', { method: 'POST', body: form });
      await refreshProfile();
      toast.success('Profile image updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profile?.id) return;
    setSaving(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          city: city.trim() || null,
          state: stateName.trim() || null,
          preferred_language: preferredLang,
        }),
      });
      setLanguage(preferredLang);
      await refreshProfile();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) return toast.error('Password must be at least 8 characters.');
    setUpdatingPass(true);
    try {
      await apiRequest('/api/auth/password', { method: 'PATCH', body: JSON.stringify({ password: newPassword }) });
      setNewPassword('');
      toast.success('Password updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div className="cf-stack" style={{ maxWidth: 920, margin: '0 auto' }}>
      <div>
        <h1 className="cf-page-title">Profile & Preferences</h1>
        <p className="cf-muted">Manage your personal details, language, appearance, and security.</p>
      </div>

      <div className="cf-grid-sidebar" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <Card>
          <CardContent style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: 24 }}>
            <div style={{ width: 96, height: 96, borderRadius: 999, overflow: 'hidden', border: '2px solid var(--cf-teal)', background: 'var(--cf-surface-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt={profile?.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <User size={36} color="#c4a484" />
              )}
            </div>
            <h3 style={{ margin: '12px 0 2px' }}>{profile?.full_name}</h3>
            <p className="cf-muted" style={{ fontSize: 12 }}>{profile?.email}</p>
            <span className="cf-badge cf-badge-teal" style={{ marginTop: 8, textTransform: 'capitalize' }}>{profile?.role}</span>
            <label className="cf-btn cf-btn-outline cf-btn-sm" style={{ marginTop: 14 }}>
              <Upload size={14} />
              Upload Photo
              <input type="file" accept="image/jpeg,image/png,image/jpg" onChange={handleAvatarUpload} style={{ display: 'none' }} />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader style={{ flexDirection: 'column' }}>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>Keep contact details accurate for municipal coordination.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="cf-stack">
              <div className="cf-grid-2">
                <div className="cf-field"><Label htmlFor="prof-name">Full Name</Label><Input id="prof-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
                <div className="cf-field"><Label htmlFor="prof-phone">Phone</Label><Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              </div>
              <div className="cf-field"><Label htmlFor="prof-addr">Address</Label><Input id="prof-addr" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
              <div className="cf-grid-2">
                <div className="cf-field"><Label htmlFor="prof-city">City</Label><Input id="prof-city" value={city} onChange={(e) => setCity(e.target.value)} /></div>
                <div className="cf-field"><Label htmlFor="prof-state">State</Label><Input id="prof-state" value={stateName} onChange={(e) => setStateName(e.target.value)} /></div>
              </div>
              <div className="cf-grid-2">
                <div className="cf-field">
                  <Label htmlFor="prof-lang">Preferred Language</Label>
                  <Select id="prof-lang" value={preferredLang} onChange={(e) => setPreferredLang(e.target.value)}>
                    <option value="en">English</option>
                    <option value="ta">Tamil (தமிழ்)</option>
                  </Select>
                </div>
                <div className="cf-field">
                  <Label htmlFor="prof-theme">Interface Theme</Label>
                  <Select id="prof-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
                    <option value="light">Light Theme</option>
                    <option value="dark">Dark Mode</option>
                  </Select>
                </div>
              </div>
              <div>
                <Button type="submit" variant="teal" disabled={saving}>
                  <Save size={15} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Change Password</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="cf-flex" style={{ alignItems: 'flex-end' }}>
            <div className="cf-field" style={{ flex: 1, minWidth: 220 }}>
              <Label htmlFor="prof-newpass">New Password (min 8 chars)</Label>
              <Input id="prof-newpass" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} />
            </div>
            <Button type="submit" variant="outline" disabled={updatingPass}>
              {updatingPass ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
