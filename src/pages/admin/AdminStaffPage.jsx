import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { adminCreateUser, adminUpdateUserRole, fetchAllProfiles, fetchDepartments } from '@/services/admin';
import { fetchComplaints } from '@/services/complaints';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';

export function AdminStaffPage() {
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [openCreate, setOpenCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [deptId, setDeptId] = useState('');
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profiles, depts, compList] = await Promise.all([fetchAllProfiles('staff'), fetchDepartments(true), fetchComplaints({ limit: 500 })]);
      setStaff(profiles);
      setDepartments(depts);
      if (depts.length > 0 && !deptId) setDeptId(depts[0].id);
      setComplaints(compList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load field staff.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminCreateUser({ full_name: fullName.trim(), email: email.trim(), phone: phone.trim(), password, role: 'staff', department_id: deptId || null });
      toast.success('Department officer created.');
      setOpenCreate(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create staff.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeptChange = async (staffId, departmentId) => {
    try {
      await adminUpdateUserRole(staffId, 'staff', departmentId);
      toast.success('Department updated.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to assign department.');
    }
  };

  if (loading) return <LoadingState label="Loading field officers..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Field Staff & Department Officers</h1>
          <p className="cf-muted">Provision officers, assign departments, and track active field workload.</p>
        </div>
        <Button variant="teal" onClick={() => setOpenCreate(true)}><UserPlus size={15} />Add Department Officer</Button>
      </div>

      <div className="cf-grid-3">
        {staff.length === 0 ? (
          <Card style={{ gridColumn: '1 / -1' }}><CardContent style={{ textAlign: 'center', padding: 32 }}>No field staff accounts yet.</CardContent></Card>
        ) : (
          staff.map((officer) => {
            const assigned = complaints.filter((c) => c.assigned_staff_id === officer.id);
            const ongoing = assigned.filter((c) => c.status === 'Ongoing').length;
            const done = assigned.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
            return (
              <Card key={officer.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{officer.full_name}</CardTitle>
                    <p className="cf-muted" style={{ fontSize: 12 }}>{officer.email}</p>
                  </div>
                  <Badge variant={officer.is_active ? 'teal' : 'danger'}>{officer.is_active ? 'Active' : 'Inactive'}</Badge>
                </CardHeader>
                <CardContent className="cf-stack-sm" style={{ fontSize: 12 }}>
                  <div className="cf-field">
                    <Label>Assigned Department</Label>
                    <Select value={officer.department_id || ''} onChange={(e) => handleDeptChange(officer.id, e.target.value)} style={{ height: 34, fontSize: 12 }}>
                      <option value="">Unassigned</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </Select>
                  </div>
                  <div className="cf-card cf-card-soft cf-grid-3" style={{ padding: 10, textAlign: 'center' }}>
                    <div><div className="cf-muted" style={{ fontSize: 11 }}>Assigned</div><strong>{assigned.length}</strong></div>
                    <div><div className="cf-muted" style={{ fontSize: 11 }}>Ongoing</div><strong style={{ color: 'var(--cf-teal)' }}>{ongoing}</strong></div>
                    <div><div className="cf-muted" style={{ fontSize: 11 }}>Completed</div><strong style={{ color: '#059669' }}>{done}</strong></div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Create Field Officer Account" subtitle="Creates a staff officer account directly in MongoDB.">
        <form onSubmit={handleCreateStaff} className="cf-stack">
          <div className="cf-field"><Label>Full Name</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
          <div className="cf-field"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="cf-field"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div className="cf-field">
            <Label>Department</Label>
            <Select value={deptId} onChange={(e) => setDeptId(e.target.value)}>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>
          <div className="cf-field"><Label>Initial Password (min 8 chars)</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setOpenCreate(false)}>Cancel</Button>
            <Button type="submit" variant="teal" disabled={creating}>{creating ? 'Creating...' : 'Create Staff Account'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
