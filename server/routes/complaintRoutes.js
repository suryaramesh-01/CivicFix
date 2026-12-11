import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  Complaint,
  ComplaintAiAnalysis,
  ComplaintAssignment,
  ComplaintMedia,
  ComplaintProgress,
  ComplaintStatusHistory,
  Feedback,
  User,
  getNextComplaintCode,
} from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { sendComplaintEmail, statusToEmailEvent } from '../utils/email.js';
import { uploadBufferToGridFS } from '../utils/gridfs.js';
import { pushNotification } from './notificationRoutes.js';

const router = express.Router();

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/jpg',
  'video/mp4',
  'video/webm',
  'application/pdf',
]);

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported file format. Allowed: JPG, PNG, JPEG, MP4, WEBM, PDF.'));
  },
});

function formatComplaint(doc) {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc, id: doc._id?.toString() || doc.id };
  delete obj._id;

  if (obj.citizen_id && typeof obj.citizen_id === 'object') {
    obj.citizen = {
      id: obj.citizen_id.id || obj.citizen_id._id?.toString(),
      full_name: obj.citizen_id.full_name,
      email: obj.citizen_id.email,
      phone: obj.citizen_id.phone,
      city: obj.citizen_id.city,
      state: obj.citizen_id.state,
    };
    obj.citizen_id = obj.citizen.id;
  }

  if (obj.assigned_staff_id && typeof obj.assigned_staff_id === 'object') {
    obj.assigned_staff = {
      id: obj.assigned_staff_id.id || obj.assigned_staff_id._id?.toString(),
      full_name: obj.assigned_staff_id.full_name,
      email: obj.assigned_staff_id.email,
      phone: obj.assigned_staff_id.phone,
      department_id: obj.assigned_staff_id.department_id?.toString() || null,
    };
    obj.assigned_staff_id = obj.assigned_staff.id;
  }

  if (obj.department_id && typeof obj.department_id === 'object') {
    obj.department = {
      id: obj.department_id.id || obj.department_id._id?.toString(),
      name: obj.department_id.name,
      code: obj.department_id.code,
      sla_hours: obj.department_id.sla_hours,
    };
    obj.department_id = obj.department.id;
  }

  return obj;
}

function canAccessComplaint(user, complaint) {
  if (user.role === 'admin') return true;
  const citizenId = complaint.citizen_id?._id?.toString() || complaint.citizen_id?.toString();
  const staffId = complaint.assigned_staff_id?._id?.toString() || complaint.assigned_staff_id?.toString();
  if (user.role === 'citizen') return citizenId === user._id.toString();
  if (user.role === 'staff') return staffId === user._id.toString();
  return false;
}

function computeDueAt(priority) {
  const hours = priority === 'urgent' ? 24 : priority === 'high' ? 48 : priority === 'medium' ? 72 : 120;
  return new Date(Date.now() + hours * 3600 * 1000);
}

// Role-scoped complaint listing (+ global search via ?q=...)
router.get('/', requireAuth, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizen_id = req.user._id;
    } else if (req.user.role === 'staff') {
      filter.assigned_staff_id = req.user._id;
    }

    if (req.query.q) {
      const q = String(req.query.q).trim();
      if (q) {
        filter.$or = [
          { complaint_code: { $regex: q, $options: 'i' } },
          { title: { $regex: q, $options: 'i' } },
          { location_name: { $regex: q, $options: 'i' } },
        ];
      }
    }

    if (req.query.status && req.query.status !== 'ALL') {
      filter.status = String(req.query.status);
    }

    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const docs = await Complaint.find(filter)
      .populate('citizen_id', 'full_name email phone city state')
      .populate('assigned_staff_id', 'full_name email phone department_id')
      .populate('department_id', 'name code sla_hours')
      .sort({ created_at: -1 })
      .limit(limit);

    return res.json({ complaints: docs.map(formatComplaint) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Citizen submits a new complaint
router.post('/', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const required = ['title', 'description', 'category', 'location_name', 'address', 'contact_name', 'contact_phone'];
    for (const field of required) {
      if (!String(body[field] || '').trim()) {
        return res.status(400).json({ error: `${field} is required.` });
      }
    }

    const priority = ['low', 'medium', 'high', 'urgent'].includes(body.priority) ? body.priority : 'medium';
    const complaint_code = await getNextComplaintCode();

    const created = await Complaint.create({
      complaint_code,
      citizen_id: req.user._id,
      title: body.title.trim(),
      description: body.description.trim(),
      category: body.category,
      priority,
      ai_suggested_priority: body.ai_suggested_priority || null,
      priority_approved: false,
      status: 'Submitted',
      location_name: body.location_name.trim(),
      address: body.address.trim(),
      city: body.city?.trim() || null,
      state: body.state?.trim() || null,
      latitude: typeof body.latitude === 'number' ? body.latitude : null,
      longitude: typeof body.longitude === 'number' ? body.longitude : null,
      incident_at: body.incident_at ? new Date(body.incident_at) : new Date(),
      contact_name: body.contact_name.trim(),
      contact_phone: body.contact_phone.trim(),
      contact_email: body.contact_email?.trim() || req.user.email,
      due_at: computeDueAt(priority),
      is_seed: false,
    });

    await ComplaintStatusHistory.create({
      complaint_id: created._id,
      previous_status: null,
      new_status: 'Submitted',
      updated_by: req.user._id,
      remarks: 'Complaint submitted by citizen.',
    });

    if (body.ai_analysis) {
      await ComplaintAiAnalysis.create({
        complaint_id: created._id,
        suggested_category: body.ai_analysis.suggestedCategory || null,
        category_confidence: body.ai_analysis.categoryConfidence ?? null,
        suggested_priority: body.ai_analysis.suggestedPriority || null,
        summary: body.ai_analysis.summary || null,
        duplicate_complaint_ids: (body.ai_analysis.duplicates || []).map((d) => d.id).filter(Boolean),
        duplicate_scores: body.ai_analysis.duplicates || [],
        provider: body.ai_analysis.provider || 'rule-based',
      });
    }

    // Notify citizen
    await pushNotification({
      user_id: req.user._id,
      complaint_id: created._id,
      complaint_code: created.complaint_code,
      title: `Complaint Submitted: ${created.complaint_code}`,
      message: `Your issue "${created.title}" has been received and logged for review.`,
      type: 'submission',
    });

    // Notify all active admins
    const admins = await User.find({ role: 'admin', is_active: true }, '_id');
    for (const adm of admins) {
      await pushNotification({
        user_id: adm._id,
        complaint_id: created._id,
        complaint_code: created.complaint_code,
        title: `New Issue Reported: ${created.complaint_code}`,
        message: `Category: ${created.category} | Location: ${created.location_name}`,
        type: 'new_complaint',
      });
    }

    void sendComplaintEmail({
      complaint: formatComplaint(created),
      citizenName: req.user.full_name,
      recipientEmail: created.contact_email || req.user.email,
      eventType: 'submitted',
      remarks: 'Your complaint has been logged.',
    });

    return res.status(201).json({ complaint: formatComplaint(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Get full complaint details (role-verified)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('citizen_id', 'full_name email phone city state')
      .populate('assigned_staff_id', 'full_name email phone department_id')
      .populate('department_id', 'name code sla_hours');

    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (!canAccessComplaint(req.user, complaint)) {
      return res.status(403).json({ error: 'Access denied for this complaint.' });
    }

    const [historyDocs, mediaDocs, progressDocs, feedbackDoc, aiDoc] = await Promise.all([
      ComplaintStatusHistory.find({ complaint_id: complaint._id })
        .populate('updated_by', 'full_name role')
        .sort({ created_at: 1 }),
      ComplaintMedia.find({ complaint_id: complaint._id }).sort({ created_at: 1 }),
      ComplaintProgress.find({ complaint_id: complaint._id })
        .populate('staff_id', 'full_name')
        .sort({ created_at: -1 }),
      Feedback.findOne({ complaint_id: complaint._id }),
      ComplaintAiAnalysis.findOne({ complaint_id: complaint._id }),
    ]);

    const history = historyDocs.map((h) => {
      const obj = h.toJSON();
      if (obj.updated_by && typeof obj.updated_by === 'object') {
        obj.updater = {
          id: obj.updated_by.id || obj.updated_by._id?.toString(),
          full_name: obj.updated_by.full_name,
          role: obj.updated_by.role,
        };
        obj.updated_by = obj.updater.id;
      }
      return obj;
    });

    const media = mediaDocs.map((m) => {
      const obj = m.toJSON();
      obj.signedUrl = obj.storage_path.startsWith('/api/')
        ? obj.storage_path
        : `/api/media/${obj.storage_path}`;
      return obj;
    });

    const progress = progressDocs.map((p) => {
      const obj = p.toJSON();
      if (obj.staff_id && typeof obj.staff_id === 'object') {
        obj.staff = {
          id: obj.staff_id.id || obj.staff_id._id?.toString(),
          full_name: obj.staff_id.full_name,
        };
        obj.staff_id = obj.staff.id;
      }
      return obj;
    });

    return res.json({
      complaint: formatComplaint(complaint),
      history,
      media,
      progress,
      feedback: feedbackDoc ? feedbackDoc.toJSON() : null,
      aiAnalysis: aiDoc ? aiDoc.toJSON() : null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Upload complaint media
router.post('/:id/media', requireAuth, mediaUpload.single('file'), async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (!canAccessComplaint(req.user, complaint)) {
      return res.status(403).json({ error: 'Not authorized to upload media for this complaint.' });
    }
    if (!req.file) return res.status(400).json({ error: 'File is required.' });

    const stage = String(req.body.stage || 'evidence');
    const bucket = String(req.body.bucket || 'complaint-evidence').replace(/[^a-z-]/g, '');

    if (req.user.role === 'citizen' && !['evidence', 'feedback'].includes(stage)) {
      return res.status(403).json({ error: 'Citizens can only upload evidence or feedback media.' });
    }
    if (req.user.role === 'staff' && !['before', 'progress', 'after', 'resolution', 'supporting_doc'].includes(stage)) {
      return res.status(403).json({ error: 'Invalid staff media stage.' });
    }

    const file_type = req.file.mimetype.startsWith('video/')
      ? 'video'
      : req.file.mimetype === 'application/pdf'
        ? 'document'
        : 'image';

    const ext = path.extname(req.file.originalname).toLowerCase() || '.bin';
    const stored = await uploadBufferToGridFS({
      buffer: req.file.buffer,
      filename: `${complaint.complaint_code}-${stage}-${Date.now()}${ext}`,
      contentType: req.file.mimetype,
      metadata: {
        bucket,
        stage,
        complaintId: complaint._id.toString(),
        uploadedBy: req.user._id.toString(),
      },
    });

    const storage_path = stored.fileId;
    const media = await ComplaintMedia.create({
      complaint_id: complaint._id,
      uploaded_by: req.user._id,
      media_stage: stage,
      file_type,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      storage_bucket: bucket,
      storage_path,
      caption: req.body.caption || req.file.originalname,
    });

    const obj = media.toJSON();
    obj.signedUrl = `/api/media/${storage_path}`;
    return res.status(201).json({ media: obj });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Staff progress log
router.post('/:id/progress', requireAuth, requireRole('staff', 'admin'), async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (!canAccessComplaint(req.user, complaint)) {
      return res.status(403).json({ error: 'Not assigned to this complaint.' });
    }

    const { work_description, progress_percent = 0, is_resolution_submission = false, media_ids = [] } = req.body || {};
    if (!String(work_description || '').trim()) {
      return res.status(400).json({ error: 'Work description is required.' });
    }

    const prog = await ComplaintProgress.create({
      complaint_id: complaint._id,
      staff_id: req.user._id,
      work_description: work_description.trim(),
      progress_percent: Number(progress_percent),
      is_resolution_submission: Boolean(is_resolution_submission),
      media_ids,
    });

    return res.status(201).json({ progress: prog.toJSON() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Atomic Workflow Status Transition
router.post('/:id/transition', requireAuth, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id).populate('citizen_id', 'full_name email');
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (!canAccessComplaint(req.user, complaint)) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const {
      newStatus,
      remarks = null,
      departmentId = null,
      staffId = null,
      priority = null,
      priorityApproved = null,
      progressImagePaths = [],
      supportingDocPaths = [],
    } = req.body || {};

    const validStatuses = ['Submitted', 'Under Review', 'Approved', 'Assigned', 'Ongoing', 'Resolved', 'Closed', 'Rejected'];
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ error: `Invalid status: ${newStatus}` });
    }

    const role = req.user.role;
    const oldStatus = complaint.status;

    if (role === 'citizen') {
      if (!(['Resolved', 'Closed'].includes(oldStatus) && newStatus === 'Under Review')) {
        return res.status(403).json({ error: 'Citizens can only reopen Resolved or Closed complaints.' });
      }
      if (!String(remarks || '').trim()) {
        return res.status(400).json({ error: 'A reason is required to reopen a complaint.' });
      }
    } else if (role === 'staff') {
      if (['Closed', 'Rejected', 'Approved', 'Assigned'].includes(newStatus)) {
        return res.status(403).json({ error: 'Field staff cannot close, reject, approve, or reassign complaints.' });
      }
      if (newStatus === 'Resolved') {
        if (!String(remarks || '').trim()) {
          return res.status(400).json({ error: 'Resolution remarks are required before marking Resolved.' });
        }
        const mediaCount = await ComplaintMedia.countDocuments({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        });
        if (mediaCount === 0 && (!Array.isArray(progressImagePaths) || progressImagePaths.length === 0)) {
          return res.status(400).json({ error: 'Resolution proof (after photo or video) is required before marking Resolved.' });
        }
      }
    }

    if (role === 'admin' && newStatus === 'Rejected' && !String(remarks || '').trim()) {
      return res.status(400).json({ error: 'Rejection reason is required.' });
    }

    if (newStatus === 'Assigned') {
      const targetDept = departmentId || complaint.department_id;
      const targetStaff = staffId || complaint.assigned_staff_id;
      if (!targetDept || !targetStaff) {
        return res.status(400).json({ error: 'Department and field staff member are required to assign a complaint.' });
      }
      await ComplaintAssignment.updateMany(
        { complaint_id: complaint._id, is_active: true },
        { is_active: false },
      );
      await ComplaintAssignment.create({
        complaint_id: complaint._id,
        department_id: targetDept,
        staff_id: targetStaff,
        assigned_by: req.user._id,
        notes: remarks,
        is_active: true,
      });
    }

    if (role === 'staff' && oldStatus === 'Assigned' && newStatus === 'Ongoing') {
      await ComplaintAssignment.updateOne(
        { complaint_id: complaint._id, staff_id: req.user._id, is_active: true, accepted_at: null },
        { accepted_at: new Date() },
      );
    }

    complaint.status = newStatus;
    if (departmentId) complaint.department_id = departmentId;
    if (staffId) complaint.assigned_staff_id = staffId;
    if (priority) complaint.priority = priority;
    if (typeof priorityApproved === 'boolean') complaint.priority_approved = priorityApproved;
    if (role === 'admin' && remarks) complaint.admin_remarks = remarks;
    if (newStatus === 'Rejected' && remarks) complaint.rejection_reason = remarks;
    if (role === 'citizen' && newStatus === 'Under Review') {
      complaint.reopen_count = (complaint.reopen_count || 0) + 1;
      complaint.reopen_reason = remarks;
    }
    if (newStatus === 'Resolved') complaint.resolved_at = new Date();
    if (newStatus === 'Closed') complaint.closed_at = new Date();

    await complaint.save();

    await ComplaintStatusHistory.create({
      complaint_id: complaint._id,
      previous_status: oldStatus,
      new_status: newStatus,
      updated_by: req.user._id,
      remarks,
      progress_image_paths: progressImagePaths || [],
      supporting_doc_paths: supportingDocPaths || [],
    });

    const citizenId = complaint.citizen_id?._id || complaint.citizen_id;
    if (citizenId.toString() !== req.user._id.toString()) {
      await pushNotification({
        user_id: citizenId,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Status Updated: ${complaint.complaint_code} (${newStatus})`,
        message: remarks || `Your complaint status changed from ${oldStatus} to ${newStatus}.`,
        type: 'status_update',
      });
    }

    if (newStatus === 'Assigned' && complaint.assigned_staff_id) {
      await pushNotification({
        user_id: complaint.assigned_staff_id,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `New Assignment: ${complaint.complaint_code}`,
        message: `You have been assigned "${complaint.title}" at ${complaint.location_name}.`,
        type: 'assignment',
      });
    }

    if (role === 'staff' || role === 'citizen') {
      const admins = await User.find({ role: 'admin', is_active: true }, '_id');
      for (const adm of admins) {
        await pushNotification({
          user_id: adm._id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: role === 'citizen' ? `Complaint Reopened: ${complaint.complaint_code}` : `Resolution Submitted: ${complaint.complaint_code}`,
          message: remarks || `Complaint status updated to ${newStatus}.`,
          type: role === 'citizen' ? 'reopened' : 'resolution_review',
        });
      }
    }

    if (role === 'citizen' && complaint.assigned_staff_id) {
      await pushNotification({
        user_id: complaint.assigned_staff_id,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Assigned Issue Reopened: ${complaint.complaint_code}`,
        message: remarks || 'Citizen reopened this issue.',
        type: 'reopened',
      });
    }

    const emailEvent = role === 'citizen' && newStatus === 'Under Review' ? 'reopened' : statusToEmailEvent(newStatus);
    void sendComplaintEmail({
      complaint: formatComplaint(complaint),
      citizenName: complaint.citizen_id?.full_name || complaint.contact_name,
      recipientEmail: complaint.citizen_id?.email || complaint.contact_email,
      eventType: emailEvent,
      remarks,
    });

    return res.json({ complaint: formatComplaint(complaint) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Admin delete complaint
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const complaint = await Complaint.findByIdAndDelete(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    await Promise.all([
      ComplaintStatusHistory.deleteMany({ complaint_id: complaint._id }),
      ComplaintMedia.deleteMany({ complaint_id: complaint._id }),
      ComplaintProgress.deleteMany({ complaint_id: complaint._id }),
      ComplaintAssignment.deleteMany({ complaint_id: complaint._id }),
      Feedback.deleteMany({ complaint_id: complaint._id }),
      ComplaintAiAnalysis.deleteMany({ complaint_id: complaint._id }),
    ]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
