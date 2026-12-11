import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  Assignment,
  Complaint,
  ComplaintAiAnalysis,
  ComplaintMedia,
  ComplaintProgress,
  ComplaintStatusHistory,
  Department,
  Feedback,
  User,
  getNextComplaintCode,
} from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { sendComplaintEmail, statusToEmailEvent } from '../utils/email.js';
import { persistComplaintMediaFile } from '../utils/storage.js';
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
    obj.userId = obj.citizen.id;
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
    obj.assignedStaff = obj.assigned_staff;
  }

  if (obj.department_id && typeof obj.department_id === 'object') {
    obj.department = {
      id: obj.department_id.id || obj.department_id._id?.toString(),
      name: obj.department_id.name,
      code: obj.department_id.code,
      sla_hours: obj.department_id.sla_hours,
    };
    obj.department_id = obj.department.id;
    obj.assignedDepartment = obj.department;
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

function resolveMediaUrl(mediaDoc) {
  if (mediaDoc.url) return mediaDoc.url;
  if (mediaDoc.storage_path?.startsWith('http://') || mediaDoc.storage_path?.startsWith('https://') || mediaDoc.storage_path?.startsWith('/api/')) {
    return mediaDoc.storage_path;
  }
  return `/api/media/${mediaDoc.storage_path}`;
}

function stageLabelForStatus(status, oldStatus, role) {
  switch (status) {
    case 'Submitted':
      return 'Complaint Submitted';
    case 'Under Review':
      return 'Admin Review';
    case 'Approved':
      return 'Approved';
    case 'Assigned':
      return 'Department Assigned';
    case 'Ongoing':
      return oldStatus === 'Resolution Submitted' ? 'Resolution Rejected' : 'Work Started';
    case 'Resolution Submitted':
      return 'Resolution Submitted';
    case 'Resolved':
      return 'Problem Resolved';
    case 'Closed':
      return role === 'citizen' ? 'Citizen Confirmation & Complaint Closed' : 'Complaint Closed';
    case 'Reopened':
      return 'Complaint Reopened';
    case 'Rejected':
      return 'Rejected';
    default:
      return status;
  }
}

// Role-scoped complaint listing (+ search & pagination)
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
          { address: { $regex: q, $options: 'i' } },
        ];
      }
    }

    if (req.query.status && req.query.status !== 'ALL') {
      filter.status = String(req.query.status);
    }
    if (req.query.category && req.query.category !== 'ALL') {
      filter.category = String(req.query.category);
    }
    if (req.query.priority && req.query.priority !== 'ALL') {
      filter.priority = String(req.query.priority);
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const skip = req.query.page ? (page - 1) * limit : 0;

    const [docs, total] = await Promise.all([
      Complaint.find(filter)
        .populate('citizen_id', 'full_name email phone city state')
        .populate('assigned_staff_id', 'full_name email phone department_id')
        .populate('department_id', 'name code sla_hours')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit),
      Complaint.countDocuments(filter),
    ]);

    return res.json({
      complaints: docs.map(formatComplaint),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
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
    const now = new Date();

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
      incident_at: body.incident_at ? new Date(body.incident_at) : now,
      contact_name: body.contact_name.trim(),
      contact_phone: body.contact_phone.trim(),
      contact_email: body.contact_email?.trim() || req.user.email,
      due_at: computeDueAt(priority),
      submitted_at: now,
      is_seed: false,
    });

    await ComplaintStatusHistory.create({
      complaint_id: created._id,
      previous_status: null,
      new_status: 'Submitted',
      stage_label: 'Complaint Submitted',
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

    const [historyDocs, mediaDocs, progressDocs, feedbackDoc, aiDoc, assignmentDocs] = await Promise.all([
      ComplaintStatusHistory.find({ complaint_id: complaint._id })
        .populate('updated_by', 'full_name role')
        .sort({ created_at: 1 }),
      ComplaintMedia.find({ complaint_id: complaint._id }).sort({ created_at: 1 }),
      ComplaintProgress.find({ complaint_id: complaint._id })
        .populate('staff_id', 'full_name')
        .sort({ created_at: -1 }),
      Feedback.findOne({ complaint_id: complaint._id }),
      ComplaintAiAnalysis.findOne({ complaint_id: complaint._id }),
      Assignment.find({ complaint_id: complaint._id })
        .populate('department_id', 'name code')
        .populate('staff_id', 'full_name email')
        .populate('assigned_by', 'full_name')
        .sort({ created_at: -1 }),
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
      obj.signedUrl = resolveMediaUrl(obj);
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
      assignments: assignmentDocs.map((a) => a.toJSON()),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Upload complaint media (Cloudinary if configured, else MongoDB GridFS)
router.post('/:id/media', requireAuth, mediaUpload.single('file'), async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (!canAccessComplaint(req.user, complaint)) {
      return res.status(403).json({ error: 'Not authorized to upload media for this complaint.' });
    }
    if (!req.file) return res.status(400).json({ error: 'File is required.' });

    const isImage = req.file.mimetype.startsWith('image/');
    if (isImage && req.file.size > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Images must be 5 MB or smaller.' });
    }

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
    const stored = await persistComplaintMediaFile({
      buffer: req.file.buffer,
      filename: `${complaint.complaint_code}-${stage}-${Date.now()}${ext}`,
      contentType: req.file.mimetype,
      bucket,
      metadata: {
        stage,
        complaintId: complaint._id.toString(),
        uploadedBy: req.user._id.toString(),
      },
    });

    const media = await ComplaintMedia.create({
      complaint_id: complaint._id,
      uploaded_by: req.user._id,
      media_stage: stage,
      file_type,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      storage_provider: stored.storage_provider,
      storage_bucket: stored.storage_bucket,
      storage_path: stored.storage_path,
      url: stored.url,
      caption: req.body.caption || req.file.originalname,
    });

    const summaryEntry = {
      media_id: media._id,
      url: stored.url,
      file_type,
      media_stage: stage,
      storage_provider: stored.storage_provider,
      caption: media.caption,
      uploaded_at: media.created_at || new Date(),
    };
    complaint.media.push(summaryEntry);
    if (['after', 'resolution'].includes(stage)) {
      complaint.resolution_evidence.push(summaryEntry);
    }
    await complaint.save();

    const obj = media.toJSON();
    obj.signedUrl = stored.url;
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

    if (!is_resolution_submission) {
      const attachedMedia = media_ids.length
        ? await ComplaintMedia.find({ _id: { $in: media_ids }, complaint_id: complaint._id })
        : [];
      const evidenceUrls = attachedMedia.map((m) => ({
        url: resolveMediaUrl(m),
        file_type: m.file_type,
        media_stage: m.media_stage,
        caption: m.caption,
      }));

      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: complaint.status,
        new_status: complaint.status === 'Assigned' ? 'Ongoing' : complaint.status,
        stage_label: 'Work in Progress',
        updated_by: req.user._id,
        remarks: `${work_description.trim()} (${Number(progress_percent)}% complete)`,
        progress_image_paths: evidenceUrls.map((e) => e.url),
        evidence_urls: evidenceUrls,
      });
    }

    return res.status(201).json({ progress: prog.toJSON() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Atomic Workflow Status Transition
router.post('/:id/transition', requireAuth, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('citizen_id', 'full_name email')
      .populate('department_id', 'name code')
      .populate('assigned_staff_id', 'full_name email');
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

    const validStatuses = [
      'Submitted',
      'Under Review',
      'Approved',
      'Assigned',
      'Ongoing',
      'Resolution Submitted',
      'Resolved',
      'Closed',
      'Reopened',
      'Rejected',
    ];
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ error: `Invalid status: ${newStatus}` });
    }

    const role = req.user.role;
    const oldStatus = complaint.status;
    const now = new Date();
    let historyEvidenceUrls = [];

    if (role === 'citizen') {
      const wantsReopen = ['Reopened', 'Under Review'].includes(newStatus);
      if (!(['Resolved', 'Closed'].includes(oldStatus) && wantsReopen)) {
        return res.status(403).json({ error: 'Citizens can only reopen Resolved or Closed complaints.' });
      }
      if (!String(remarks || '').trim()) {
        return res.status(400).json({ error: 'A reason is required to reopen a complaint.' });
      }
    } else if (role === 'staff') {
      if (!['Ongoing', 'Resolution Submitted'].includes(newStatus)) {
        return res.status(403).json({ error: 'Field staff can only start work (Ongoing) or submit resolution for admin verification.' });
      }
      if (newStatus === 'Ongoing' && !['Assigned', 'Ongoing', 'Reopened'].includes(oldStatus)) {
        return res.status(400).json({ error: `Cannot start work from status ${oldStatus}.` });
      }
      if (newStatus === 'Resolution Submitted') {
        if (!['Assigned', 'Ongoing'].includes(oldStatus)) {
          return res.status(400).json({ error: 'Work must be Assigned or Ongoing before submitting resolution.' });
        }
        if (!String(remarks || '').trim()) {
          return res.status(400).json({ error: 'Resolution remarks are required before submitting for verification.' });
        }
        const afterMedia = await ComplaintMedia.find({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        });
        const hasImage = afterMedia.some((m) => m.file_type === 'image');
        if (!hasImage && (!Array.isArray(progressImagePaths) || progressImagePaths.length === 0)) {
          return res.status(400).json({ error: 'At least one after-work image is required before submitting resolution.' });
        }
        historyEvidenceUrls = afterMedia.map((m) => ({
          url: resolveMediaUrl(m),
          file_type: m.file_type,
          media_stage: m.media_stage,
          caption: m.caption,
        }));
      }
    }

    // Admin validations
    if (role === 'admin') {
      if (newStatus === 'Rejected' && !String(remarks || '').trim()) {
        return res.status(400).json({ error: 'Rejection reason is required.' });
      }
      if (newStatus === 'Ongoing' && oldStatus === 'Resolution Submitted' && !String(remarks || '').trim()) {
        return res.status(400).json({ error: 'A rejection reason is required when returning a resolution to Ongoing.' });
      }
      if (newStatus === 'Resolved') {
        const evidenceCount = await ComplaintMedia.countDocuments({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        });
        if (evidenceCount === 0 && (complaint.resolution_evidence || []).length === 0) {
          return res.status(400).json({ error: 'Cannot mark Resolved without staff resolution evidence.' });
        }
        const resMedia = await ComplaintMedia.find({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        });
        historyEvidenceUrls = resMedia.map((m) => ({
          url: resolveMediaUrl(m),
          file_type: m.file_type,
          media_stage: m.media_stage,
          caption: m.caption,
        }));
      }
      if (newStatus === 'Closed') {
        const evidenceCount = await ComplaintMedia.countDocuments({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        });
        if (
          (evidenceCount === 0 && (complaint.resolution_evidence || []).length === 0) ||
          (!complaint.admin_verification?.verified_at && oldStatus !== 'Resolved')
        ) {
          return res.status(400).json({ error: 'Cannot close a complaint without resolution evidence and admin verification.' });
        }
      }
    }

    const effectiveNewStatus = role === 'citizen' && newStatus === 'Under Review' ? 'Reopened' : newStatus;

    if (effectiveNewStatus === 'Assigned') {
      const targetDept = departmentId || complaint.department_id?._id || complaint.department_id;
      const targetStaff = staffId || complaint.assigned_staff_id?._id || complaint.assigned_staff_id;
      if (!targetDept || !targetStaff) {
        return res.status(400).json({ error: 'Department and field staff member are required to assign a complaint.' });
      }
      const [deptDoc, staffDoc] = await Promise.all([
        Department.findById(targetDept),
        User.findOne({ _id: targetStaff, role: 'staff', is_active: true }),
      ]);
      if (!deptDoc) return res.status(400).json({ error: 'Selected department was not found.' });
      if (!staffDoc) return res.status(400).json({ error: 'Selected active field staff member was not found.' });

      await Assignment.updateMany(
        { complaint_id: complaint._id, is_active: true },
        { is_active: false },
      );
      await Assignment.create({
        complaint_id: complaint._id,
        department_id: targetDept,
        staff_id: targetStaff,
        assigned_by: req.user._id,
        notes: remarks,
        is_active: true,
      });

      complaint.department_id = targetDept;
      complaint.assigned_staff_id = targetStaff;
      complaint.assigned_at = now;
      if (!complaint.approved_at) {
        complaint.approved_at = now;
        complaint.priority_approved = true;
      }
    }

    if (role === 'staff' && oldStatus === 'Assigned' && effectiveNewStatus === 'Ongoing') {
      await Assignment.updateOne(
        { complaint_id: complaint._id, staff_id: req.user._id, is_active: true, accepted_at: null },
        { accepted_at: now },
      );
      complaint.work_started_at = complaint.work_started_at || now;
    }

    complaint.status = effectiveNewStatus;
    if (priority) complaint.priority = priority;
    if (typeof priorityApproved === 'boolean') complaint.priority_approved = priorityApproved;
    if (role === 'admin' && remarks) complaint.admin_remarks = remarks;

    if (effectiveNewStatus === 'Under Review') complaint.reviewed_at = now;
    if (effectiveNewStatus === 'Approved') {
      complaint.approved_at = now;
      complaint.priority_approved = true;
    }
    if (effectiveNewStatus === 'Rejected' && remarks) complaint.rejection_reason = remarks;

    if (effectiveNewStatus === 'Resolution Submitted') {
      complaint.resolution_remarks = String(remarks).trim();
      complaint.resolution_submitted_at = now;
      complaint.resolution_rejection_reason = null;
    }

    if (role === 'admin' && oldStatus === 'Resolution Submitted' && effectiveNewStatus === 'Ongoing') {
      complaint.resolution_rejection_reason = String(remarks).trim();
      complaint.admin_verification = {
        verified_by: req.user._id,
        verified_by_name: req.user.full_name,
        verified_at: now,
        decision: 'rejected',
        remarks: String(remarks).trim(),
      };
    }

    if (effectiveNewStatus === 'Resolved') {
      complaint.resolved_at = now;
      complaint.resolution_rejection_reason = null;
      complaint.admin_verification = {
        verified_by: req.user._id,
        verified_by_name: req.user.full_name,
        verified_at: now,
        decision: 'accepted',
        remarks: remarks?.trim() || 'Resolution evidence verified and accepted.',
      };
    }

    if (effectiveNewStatus === 'Closed') complaint.closed_at = now;

    if (effectiveNewStatus === 'Reopened') {
      complaint.reopen_count = (complaint.reopen_count || 0) + 1;
      complaint.reopen_reason = remarks;
      complaint.reopened_at = now;
      complaint.citizen_confirmation = {
        solved: false,
        reason: remarks,
        evidence_url: Array.isArray(progressImagePaths) && progressImagePaths[0] ? progressImagePaths[0] : null,
        confirmed_at: now,
      };
    }

    await complaint.save();

    // Record history stages
    if (role === 'admin' && effectiveNewStatus === 'Resolved') {
      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: oldStatus,
        new_status: 'Resolved',
        stage_label: 'Admin Verified',
        updated_by: req.user._id,
        remarks: remarks?.trim() || 'Resolution evidence reviewed and verified by administrator.',
        progress_image_paths: historyEvidenceUrls.map((e) => e.url),
        evidence_urls: historyEvidenceUrls,
      });
      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: 'Resolved',
        new_status: 'Resolved',
        stage_label: 'Problem Resolved',
        updated_by: req.user._id,
        remarks: 'Complaint marked as Resolved. Awaiting citizen confirmation.',
        progress_image_paths: historyEvidenceUrls.map((e) => e.url),
        evidence_urls: historyEvidenceUrls,
      });
    } else {
      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: oldStatus,
        new_status: effectiveNewStatus,
        stage_label: stageLabelForStatus(effectiveNewStatus, oldStatus, role),
        updated_by: req.user._id,
        remarks,
        progress_image_paths: progressImagePaths || [],
        supporting_doc_paths: supportingDocPaths || [],
        evidence_urls: historyEvidenceUrls,
      });
    }

    const updatedPopulated = await Complaint.findById(complaint._id)
      .populate('citizen_id', 'full_name email phone city state')
      .populate('assigned_staff_id', 'full_name email phone department_id')
      .populate('department_id', 'name code sla_hours');

    const citizenId = updatedPopulated.citizen_id?._id || updatedPopulated.citizen_id;
    const staffObjId = updatedPopulated.assigned_staff_id?._id || updatedPopulated.assigned_staff_id;

    // Notify Citizen
    if (citizenId.toString() !== req.user._id.toString()) {
      const deptLabel = updatedPopulated.department_id?.name ? ` (${updatedPopulated.department_id.name})` : '';
      const staffLabel = updatedPopulated.assigned_staff_id?.full_name ? ` — Officer: ${updatedPopulated.assigned_staff_id.full_name}` : '';
      const msg =
        effectiveNewStatus === 'Assigned'
          ? `Assigned to ${updatedPopulated.department_id?.name || 'Department'}${staffLabel}.`
          : effectiveNewStatus === 'Resolved'
            ? `Your complaint has been verified and resolved. Please confirm if the problem is solved.`
            : remarks || `Your complaint status changed from ${oldStatus} to ${effectiveNewStatus}.`;

      await pushNotification({
        user_id: citizenId,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Status Updated: ${complaint.complaint_code} (${effectiveNewStatus})${deptLabel}`,
        message: msg,
        type: 'status_update',
      });
    }

    // Notify Assigned Staff
    if (effectiveNewStatus === 'Assigned' && staffObjId) {
      await pushNotification({
        user_id: staffObjId,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `New Assignment: ${complaint.complaint_code}`,
        message: `You have been assigned "${complaint.title}" at ${complaint.location_name}.`,
        type: 'assignment',
      });
    }

    if (role === 'admin' && oldStatus === 'Resolution Submitted' && effectiveNewStatus === 'Ongoing' && staffObjId) {
      await pushNotification({
        user_id: staffObjId,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Resolution Returned: ${complaint.complaint_code}`,
        message: `Admin rejected resolution proof: ${remarks}`,
        type: 'resolution_rejected',
      });
    }

    // Notify Admins when staff submits resolution or citizen reopens
    if (role === 'staff' && effectiveNewStatus === 'Resolution Submitted') {
      const admins = await User.find({ role: 'admin', is_active: true }, '_id');
      for (const adm of admins) {
        await pushNotification({
          user_id: adm._id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Resolution Pending Verification: ${complaint.complaint_code}`,
          message: `${req.user.full_name} submitted resolution evidence for review.`,
          type: 'resolution_review',
        });
      }
    }

    if (role === 'citizen' && effectiveNewStatus === 'Reopened') {
      const admins = await User.find({ role: 'admin', is_active: true }, '_id');
      for (const adm of admins) {
        await pushNotification({
          user_id: adm._id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Complaint Reopened: ${complaint.complaint_code}`,
          message: remarks || 'Citizen reported the issue is not solved.',
          type: 'reopened',
        });
      }
      if (staffObjId) {
        await pushNotification({
          user_id: staffObjId,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Assigned Issue Reopened: ${complaint.complaint_code}`,
          message: remarks || 'Citizen reopened this issue.',
          type: 'reopened',
        });
      }
    }

    const emailEvent =
      role === 'admin' && oldStatus === 'Resolution Submitted' && effectiveNewStatus === 'Ongoing'
        ? 'resolution_rejected'
        : statusToEmailEvent(effectiveNewStatus);

    void sendComplaintEmail({
      complaint: formatComplaint(updatedPopulated),
      citizenName: updatedPopulated.citizen_id?.full_name || updatedPopulated.contact_name,
      recipientEmail: updatedPopulated.citizen_id?.email || updatedPopulated.contact_email,
      eventType: emailEvent,
      remarks,
    });

    return res.json({ complaint: formatComplaint(updatedPopulated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Citizen Completion Confirmation ("Has your problem been successfully solved?")
router.post('/:id/confirm', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('citizen_id', 'full_name email')
      .populate('department_id', 'name code')
      .populate('assigned_staff_id', 'full_name email');

    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });
    if (complaint.citizen_id._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only confirm your own complaints.' });
    }

    const { solved, rating = null, comments = null, reason = null, evidence_url = null } = req.body || {};
    if (typeof solved !== 'boolean') {
      return res.status(400).json({ error: 'solved (boolean) is required.' });
    }

    const now = new Date();
    const oldStatus = complaint.status;

    if (solved) {
      if (complaint.status !== 'Resolved') {
        return res.status(400).json({ error: 'Only Resolved complaints verified by Admin can be confirmed and closed.' });
      }
      const hasEvidence =
        (complaint.resolution_evidence || []).length > 0 ||
        (await ComplaintMedia.countDocuments({
          complaint_id: complaint._id,
          media_stage: { $in: ['after', 'resolution'] },
        })) > 0;
      if (!hasEvidence || !complaint.admin_verification?.verified_at) {
        return res.status(400).json({ error: 'Resolution evidence and admin verification are required before closure.' });
      }
      const numRating = Number(rating);
      if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
        return res.status(400).json({ error: 'Please provide a rating from 1 to 5 stars.' });
      }

      const fb = await Feedback.findOneAndUpdate(
        { complaint_id: complaint._id },
        {
          complaint_id: complaint._id,
          citizen_id: req.user._id,
          department_id: complaint.department_id?._id || complaint.department_id || null,
          rating: numRating,
          is_issue_solved: true,
          comments: comments?.trim() || null,
          reopen_requested: false,
          reopen_reason: null,
          admin_reviewed: false,
        },
        { upsert: true, new: true },
      );

      complaint.status = 'Closed';
      complaint.closed_at = now;
      complaint.citizen_confirmation = {
        solved: true,
        rating: numRating,
        comments: comments?.trim() || null,
        reason: null,
        evidence_url: null,
        confirmed_at: now,
      };
      await complaint.save();

      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: oldStatus,
        new_status: 'Closed',
        stage_label: 'Citizen Confirmation',
        updated_by: req.user._id,
        remarks: `Citizen confirmed problem solved (${numRating}/5 stars). ${comments?.trim() || ''}`.trim(),
      });
      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: 'Closed',
        new_status: 'Closed',
        stage_label: 'Complaint Closed',
        updated_by: req.user._id,
        remarks: 'Complaint permanently closed after citizen confirmation.',
      });

      const admins = await User.find({ role: 'admin', is_active: true }, '_id');
      for (const adm of admins) {
        await pushNotification({
          user_id: adm._id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Complaint Closed: ${complaint.complaint_code}`,
          message: `Citizen confirmed issue solved (${numRating}/5★).`,
          type: 'closed',
        });
      }
      if (complaint.assigned_staff_id) {
        await pushNotification({
          user_id: complaint.assigned_staff_id._id || complaint.assigned_staff_id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Work Confirmed & Closed: ${complaint.complaint_code}`,
          message: `Citizen rated resolution ${numRating}/5★.`,
          type: 'closed',
        });
      }

      void sendComplaintEmail({
        complaint: formatComplaint(complaint),
        citizenName: complaint.citizen_id?.full_name || complaint.contact_name,
        recipientEmail: complaint.citizen_id?.email || complaint.contact_email,
        eventType: 'closed',
        remarks: `Confirmed solved with ${numRating}/5 rating.`,
      });

      return res.json({ complaint: formatComplaint(complaint), feedback: fb.toJSON() });
    }

    // Citizen says NO — Problem Not Solved -> Reopen
    if (!['Resolved', 'Closed'].includes(complaint.status)) {
      return res.status(400).json({ error: 'Only Resolved or Closed complaints can be reopened.' });
    }
    const cleanReason = String(reason || comments || '').trim();
    if (!cleanReason) {
      return res.status(400).json({ error: 'Please provide a reason why the problem is not solved.' });
    }

    const fb = await Feedback.findOneAndUpdate(
      { complaint_id: complaint._id },
      {
        complaint_id: complaint._id,
        citizen_id: req.user._id,
        department_id: complaint.department_id?._id || complaint.department_id || null,
        rating: rating ? Number(rating) : null,
        is_issue_solved: false,
        comments: cleanReason,
        reopen_requested: true,
        reopen_reason: cleanReason,
        feedback_image_path: evidence_url || null,
        admin_reviewed: false,
      },
      { upsert: true, new: true },
    );

    complaint.status = 'Reopened';
    complaint.reopen_count = (complaint.reopen_count || 0) + 1;
    complaint.reopen_reason = cleanReason;
    complaint.reopened_at = now;
    complaint.citizen_confirmation = {
      solved: false,
      rating: rating ? Number(rating) : null,
      comments: comments?.trim() || null,
      reason: cleanReason,
      evidence_url: evidence_url || null,
      confirmed_at: now,
    };
    await complaint.save();

    await ComplaintStatusHistory.create({
      complaint_id: complaint._id,
      previous_status: oldStatus,
      new_status: 'Reopened',
      stage_label: 'Complaint Reopened',
      updated_by: req.user._id,
      remarks: cleanReason,
      progress_image_paths: evidence_url ? [evidence_url] : [],
      evidence_urls: evidence_url ? [{ url: evidence_url, file_type: 'image', media_stage: 'feedback', caption: 'Citizen reopen evidence' }] : [],
    });

    const admins = await User.find({ role: 'admin', is_active: true }, '_id');
    for (const adm of admins) {
      await pushNotification({
        user_id: adm._id,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Complaint Reopened: ${complaint.complaint_code}`,
        message: cleanReason,
        type: 'reopened',
      });
    }
    if (complaint.assigned_staff_id) {
      await pushNotification({
        user_id: complaint.assigned_staff_id._id || complaint.assigned_staff_id,
        complaint_id: complaint._id,
        complaint_code: complaint.complaint_code,
        title: `Assigned Issue Reopened: ${complaint.complaint_code}`,
        message: cleanReason,
        type: 'reopened',
      });
    }

    void sendComplaintEmail({
      complaint: formatComplaint(complaint),
      citizenName: complaint.citizen_id?.full_name || complaint.contact_name,
      recipientEmail: complaint.citizen_id?.email || complaint.contact_email,
      eventType: 'reopened',
      remarks: cleanReason,
    });

    return res.json({ complaint: formatComplaint(complaint), feedback: fb.toJSON() });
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
      Assignment.deleteMany({ complaint_id: complaint._id }),
      Feedback.deleteMany({ complaint_id: complaint._id }),
      ComplaintAiAnalysis.deleteMany({ complaint_id: complaint._id }),
    ]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
