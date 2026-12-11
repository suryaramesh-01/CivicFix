import { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createDepartment, fetchDepartments, updateDepartment } from '@/services/admin';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Textarea } from '@/components/ui/primitives';
import { ErrorBanner, LoadingState } from '@/components/common/StateBlocks';

export function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [slaHours, setSlaHours] = useState(48);
  const [contactEmail, setContactEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setDepartments(await fetchDepartments(true));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load departments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null); setName(''); setCode(''); setDescription(''); setSlaHours(48); setContactEmail('');
    setOpenModal(true);
  };

  const openEdit = (d) => {
    setEditing(d); setName(d.name); setCode(d.code); setDescription(d.description || ''); setSlaHours(d.sla_hours); setContactEmail(d.contact_email || '');
    setOpenModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { name: name.trim(), code: code.trim().toUpperCase(), description: description.trim() || null, sla_hours: Number(slaHours), contact_email: contactEmail.trim() || null };
      if (editing) {
        await updateDepartment(editing.id, payload);
        toast.success('Department updated.');
      } else {
        await createDepartment(payload);
        toast.success('Department created.');
      }
      setOpenModal(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (d) => {
    try {
      await updateDepartment(d.id, { is_active: !d.is_active });
      toast.success(`${d.name} ${d.is_active ? 'disabled' : 'enabled'}.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (loading) return <LoadingState label="Loading departments..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="cf-stack">
      <div className="cf-page-head">
        <div>
          <h1 className="cf-page-title">Department Management</h1>
          <p className="cf-muted">Configure municipal service departments and SLA targets.</p>
        </div>
        <Button variant="teal" onClick={openCreate}><Plus size={15} />Add Department</Button>
      </div>

      <div className="cf-grid-3">
        {departments.map((d) => (
          <Card key={d.id}>
            <CardHeader>
              <div className="cf-flex">
                <div className="cf-icon-box cf-accent-navy"><Building2 size={18} /></div>
                <div>
                  <CardTitle>{d.name}</CardTitle>
                  <p className="cf-muted" style={{ fontSize: 12 }}>Code: {d.code} • SLA: {d.sla_hours}h</p>
                </div>
              </div>
              <Badge variant={d.is_active ? 'teal' : 'danger'}>{d.is_active ? 'Active' : 'Inactive'}</Badge>
            </CardHeader>
            <CardContent className="cf-stack-sm" style={{ fontSize: 13 }}>
              <p className="cf-muted" style={{ margin: 0 }}>{d.description || 'No description provided.'}</p>
              <p className="cf-muted" style={{ margin: 0, fontSize: 12 }}>{d.contact_email || 'No contact email'}</p>
              <div className="cf-flex">
                <Button size="sm" variant="outline" onClick={() => openEdit(d)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => toggleActive(d)}>{d.is_active ? 'Disable' : 'Enable'}</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title={editing ? 'Edit Department' : 'New Department'}>
        <form onSubmit={handleSave} className="cf-stack">
          <div className="cf-field"><Label>Department Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="cf-grid-2">
            <div className="cf-field"><Label>Short Code</Label><Input value={code} onChange={(e) => setCode(e.target.value)} required /></div>
            <div className="cf-field"><Label>SLA Hours</Label><Input type="number" min={1} value={slaHours} onChange={(e) => setSlaHours(Number(e.target.value))} required /></div>
          </div>
          <div className="cf-field"><Label>Contact Email</Label><Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></div>
          <div className="cf-field"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="cf-flex" style={{ justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button type="submit" variant="teal" disabled={saving}>{saving ? 'Saving...' : 'Save Department'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
