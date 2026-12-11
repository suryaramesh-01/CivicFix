import express from 'express';
import bcrypt from 'bcryptjs';
import { Complaint, Department, User } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

function formatProfile(u) {
  const obj = u.toJSON();
  if (obj.department_id && typeof obj.department_id === 'object') {
    obj.department = obj.department_id;
    obj.department_id = obj.department.id || obj.department._id?.toString() || null;
  }
  return obj;
}

// Departments (authenticated read, admin manage)
router.get('/departments', requireAuth, async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user.role === 'admin';
    const filter = includeInactive ? {} : { is_active: true };
    const depts = await Department.find(filter).sort({ name: 1 });
    return res.json({ departments: depts.map((d) => d.toJSON()) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/departments', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { name, code, description, sla_hours, contact_email } = req.body || {};
    const dept = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: description?.trim() || null,
      sla_hours: Number(sla_hours) || 48,
      contact_email: contact_email?.trim() || null,
    });
    return res.status(201).json({ department: dept.toJSON() });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/departments/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.code) updates.code = String(updates.code).trim().toUpperCase();
    const dept = await Department.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!dept) return res.status(404).json({ error: 'Department not found.' });
    return res.json({ department: dept.toJSON() });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// Admin User & Staff Management
router.get('/users', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = String(req.query.role);
    const users = await User.find(filter)
      .populate('department_id', 'id name code sla_hours')
      .sort({ created_at: -1 });
    return res.json({ users: users.map(formatProfile) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/users', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { email, password, full_name, phone, role = 'staff', department_id = null, city, state } = req.body || {};
    if (!email || !password || !full_name) {
      return res.status(400).json({ error: 'Email, password, and full_name are required.' });
    }
    if (!['staff', 'admin', 'citizen'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Email already registered.' });

    const password_hash = await bcrypt.hash(password, 10);
    const created = await User.create({
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      password_hash,
      phone: phone?.trim() || null,
      city: city?.trim() || null,
      state: state?.trim() || null,
      role,
      department_id: role === 'staff' ? department_id || null : null,
      is_active: true,
    });
    const populated = await User.findById(created._id).populate('department_id', 'id name code sla_hours');
    return res.status(201).json({ user: formatProfile(populated) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/users/:id/role', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { role, department_id = null } = req.body || {};
    if (!['staff', 'admin', 'citizen'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    if (req.params.id === req.user._id.toString() && role !== 'admin') {
      return res.status(400).json({ error: 'Administrators cannot demote themselves.' });
    }
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { role, department_id: role === 'staff' ? department_id || null : null },
      { new: true },
    ).populate('department_id', 'id name code sla_hours');
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: formatProfile(updated) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/users/:id/active', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { is_active } = req.body || {};
    if (req.params.id === req.user._id.toString() && !is_active) {
      return res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
    }
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { is_active: Boolean(is_active) },
      { new: true },
    ).populate('department_id', 'id name code sla_hours');
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: formatProfile(updated) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get('/users/:id/complaints', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const complaints = await Complaint.find({ citizen_id: req.params.id }).sort({ created_at: -1 });
    return res.json({ complaints: complaints.map((c) => c.toJSON()) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Live MongoDB Analytics Summary
router.get('/analytics', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { start, end } = req.query;
    const filter = {};
    if (start || end) {
      filter.created_at = {};
      if (start) filter.created_at.$gte = new Date(String(start));
      if (end) filter.created_at.$lte = new Date(String(end));
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [complaints, allComplaints, citizenCount, departments] = await Promise.all([
      Complaint.find(filter).lean(),
      Complaint.find({}, 'status created_at resolved_at reopen_count').lean(),
      User.countDocuments({ role: 'citizen' }),
      Department.find({}).lean(),
    ]);

    const total = complaints.length;
    const submittedToday = allComplaints.filter((c) => new Date(c.created_at) >= todayStart).length;
    const underReview = complaints.filter((c) => c.status === 'Under Review').length;
    const assigned = complaints.filter((c) => c.status === 'Assigned').length;
    const ongoing = complaints.filter((c) => c.status === 'Ongoing').length;
    const pendingVerification = complaints.filter((c) => c.status === 'Resolution Submitted').length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const closed = complaints.filter((c) => c.status === 'Closed').length;
    const reopened = complaints.filter((c) => c.status === 'Reopened').length;
    const rejected = complaints.filter((c) => c.status === 'Rejected').length;
    const completedCount = resolved + closed;
    const resolutionRate = total > 0 ? Number(((completedCount / total) * 100).toFixed(1)) : 0;

    return res.json({
      summary: {
        citizenCount,
        total,
        submittedToday,
        underReview,
        assigned,
        ongoing,
        pendingVerification,
        resolved,
        closed,
        reopened,
        rejected,
        completedCount,
        resolutionRate,
      },
      departmentsCount: departments.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
