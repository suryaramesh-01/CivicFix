import { useEffect, useMemo, useState } from 'react';
import { Search, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { adminToggleUserActive, adminUpdateUserRole, fetchAllProfiles, fetchDepartments, fetchUserComplaints } from '@/services/admin';
import { formatDate } from '@/lib/utils';
import { Badge, Button, Card, CardContent, Input, Modal, Select } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';
import { StatusBadge } from '@/components/common/StatusBadge';

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [selectedUser, setSelectedUser] = useState(null);
  const [userComplaints, setUserComplaints] = useState([]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, d] = await Promise.all([fetchAllProfiles(), fetchDepartments(true)]);
      setUsers(u);
      setDepartments(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (q && !u.full_name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q) && !(u.city || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, search, roleFilter]);

  const handleToggleActive = async (u) => {
    try {
      await adminToggleUserActive(u.id, !u.is_active);
      toast.success(`${u.full_name} ${u.is_active ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleRoleChange = async (u, role) => {
    try {
      const defaultDept = role === 'staff' ? u.department_id || departments[0]?.id || null : null;
      await adminUpdateUserRole(u.id, role, defaultDept);
      toast.success(`${u.full_name} role updated to ${role}.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const openUserHistory = async (u) => {
    setSelectedUser(u);
    try {
      setUserComplaints(await fetchUserComplaints(u.id));
    } catch {
      setUserComplaints([]);
    }
  };

  if (loading) return <LoadingState label="Loading registered users..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div>
        <h1 className="cf-page-title">User Management</h1>
        <p className="cf-muted">Search citizens, inspect complaint histories, manage roles, and toggle account status.</p>
      </div>

      <Card>
        <CardContent className="cf-grid-2">
          <div className="cf-input-icon-wrap">
            <Search size={15} className="cf-input-icon" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, or city..." className="cf-input-with-icon" />
          </div>
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="ALL">All Roles</option>
            <option value="citizen">Citizen</option>
            <option value="staff">Field Staff</option>
            <option value="admin">Admin</option>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <div className="cf-table-wrap">
          <table className="cf-table">
            <thead>
              <tr>
                <th>User</th>
                <th>City / Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{u.email}</div>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    <div>{u.city || '—'}</div>
                    <div style={{ color: 'var(--cf-text-muted)' }}>{u.phone || '—'}</div>
                  </td>
                  <td>
                    <Select aria-label={`Role for ${u.full_name}`} value={u.role} onChange={(e) => handleRoleChange(u, e.target.value)} style={{ width: 110, height: 32, fontSize: 12 }}>
                      <option value="citizen">citizen</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </Select>
                  </td>
                  <td><Badge variant={u.is_active ? 'teal' : 'danger'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  <td style={{ fontSize: 12, color: 'var(--cf-text-muted)' }}>{formatDate(u.created_at)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
                      <Button size="sm" variant="outline" onClick={() => openUserHistory(u)}>Profile & History</Button>
                      <Button size="sm" variant={u.is_active ? 'outline' : 'teal'} onClick={() => handleToggleActive(u)}>
                        {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} title={`${selectedUser?.full_name || ''} — Profile & History`} large>
        {selectedUser && (
          <div className="cf-stack">
            <div className="cf-card cf-card-soft cf-grid-2" style={{ padding: 14, fontSize: 13 }}>
              <div><strong>Email:</strong> {selectedUser.email}</div>
              <div><strong>Phone:</strong> {selectedUser.phone || '—'}</div>
              <div><strong>Address:</strong> {selectedUser.address || '—'}</div>
              <div><strong>Location:</strong> {[selectedUser.city, selectedUser.state].filter(Boolean).join(', ') || '—'}</div>
            </div>
            <div className="cf-stack-sm" style={{ maxHeight: 260, overflowY: 'auto' }}>
              <strong>Submitted Complaints ({userComplaints.length})</strong>
              {userComplaints.length === 0 ? (
                <p className="cf-muted">No complaints submitted by this user.</p>
              ) : (
                userComplaints.map((c) => (
                  <div key={c.id} className="cf-between cf-card" style={{ padding: '8px 12px', fontSize: 12 }}>
                    <span><strong style={{ color: 'var(--cf-teal)' }}>{c.complaint_code}</strong> — {c.title}</span>
                    <StatusBadge status={c.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
