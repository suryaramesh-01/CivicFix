import express from 'express';
import { Complaint, ComplaintStatusHistory, Feedback, User } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { pushNotification } from './notificationRoutes.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizen_id = req.user._id;
    } else if (req.user.role === 'staff') {
      const assignedIds = await Complaint.find({ assigned_staff_id: req.user._id }).distinct('_id');
      filter.complaint_id = { $in: assignedIds };
    }

    const docs = await Feedback.find(filter)
      .populate('complaint_id', 'complaint_code title status category')
      .populate('citizen_id', 'full_name email')
      .populate('department_id', 'name')
      .sort({ created_at: -1 });

    const feedback = docs.map((d) => {
      const obj = d.toJSON();
      if (obj.complaint_id && typeof obj.complaint_id === 'object') {
        obj.complaint = {
          id: obj.complaint_id.id || obj.complaint_id._id?.toString(),
          complaint_code: obj.complaint_id.complaint_code,
          title: obj.complaint_id.title,
          status: obj.complaint_id.status,
          category: obj.complaint_id.category,
        };
        obj.complaint_id = obj.complaint.id;
      }
      if (obj.citizen_id && typeof obj.citizen_id === 'object') {
        obj.citizen = {
          id: obj.citizen_id.id || obj.citizen_id._id?.toString(),
          full_name: obj.citizen_id.full_name,
          email: obj.citizen_id.email,
        };
        obj.citizen_id = obj.citizen.id;
      }
      if (obj.department_id && typeof obj.department_id === 'object') {
        obj.department = {
          id: obj.department_id.id || obj.department_id._id?.toString(),
          name: obj.department_id.name,
        };
        obj.department_id = obj.department.id;
      }
      return obj;
    });

    return res.json({ feedback });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      complaint_id,
      rating = null,
      is_issue_solved,
      comments = null,
      reopen_requested = false,
      reopen_reason = null,
      feedback_image_path = null,
    } = req.body || {};

    const complaint = await Complaint.findById(complaint_id);
    if (!complaint || complaint.citizen_id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only submit feedback for your own complaints.' });
    }
    if (!['Resolved', 'Closed'].includes(complaint.status)) {
      return res.status(400).json({ error: 'Feedback can only be submitted once a complaint is Resolved or Closed.' });
    }

    const solved = Boolean(is_issue_solved);
    const numRating = rating !== null && rating !== undefined ? Number(rating) : null;
    if (solved && (!Number.isFinite(numRating) || numRating < 1 || numRating > 5)) {
      return res.status(400).json({ error: 'A 1-5 star rating is required when confirming an issue as solved.' });
    }

    const fb = await Feedback.findOneAndUpdate(
      { complaint_id: complaint._id },
      {
        complaint_id: complaint._id,
        citizen_id: req.user._id,
        department_id: complaint.department_id || null,
        rating: numRating,
        is_issue_solved: solved,
        comments: comments?.trim() || null,
        reopen_requested: Boolean(reopen_requested || !solved),
        reopen_reason: reopen_reason?.trim() || null,
        feedback_image_path: feedback_image_path || undefined,
        admin_reviewed: false,
      },
      { upsert: true, new: true },
    );

    const now = new Date();
    const oldStatus = complaint.status;

    if (solved && complaint.status === 'Resolved') {
      complaint.status = 'Closed';
      complaint.closed_at = now;
      complaint.citizen_confirmation = {
        solved: true,
        rating: numRating,
        comments: comments?.trim() || null,
        reason: null,
        evidence_url: feedback_image_path || null,
        confirmed_at: now,
      };
      await complaint.save();

      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: oldStatus,
        new_status: 'Closed',
        stage_label: 'Citizen Confirmation',
        updated_by: req.user._id,
        remarks: `Citizen confirmed issue solved (${numRating}/5★). ${comments?.trim() || ''}`.trim(),
      });
      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: 'Closed',
        new_status: 'Closed',
        stage_label: 'Complaint Closed',
        updated_by: req.user._id,
        remarks: 'Complaint closed after citizen confirmation.',
      });
    } else if (!solved && (reopen_requested || !solved)) {
      const reason = reopen_reason?.trim() || comments?.trim() || 'Citizen indicated issue is not resolved.';
      complaint.status = 'Reopened';
      complaint.reopen_count = (complaint.reopen_count || 0) + 1;
      complaint.reopen_reason = reason;
      complaint.reopened_at = now;
      complaint.citizen_confirmation = {
        solved: false,
        rating: numRating,
        comments: comments?.trim() || null,
        reason,
        evidence_url: feedback_image_path || null,
        confirmed_at: now,
      };
      await complaint.save();

      await ComplaintStatusHistory.create({
        complaint_id: complaint._id,
        previous_status: oldStatus,
        new_status: 'Reopened',
        stage_label: 'Complaint Reopened',
        updated_by: req.user._id,
        remarks: reason,
        progress_image_paths: feedback_image_path ? [feedback_image_path] : [],
        evidence_urls: feedback_image_path
          ? [{ url: feedback_image_path, file_type: 'image', media_stage: 'feedback', caption: 'Citizen reopen evidence' }]
          : [],
      });

      const admins = await User.find({ role: 'admin', is_active: true }, '_id');
      for (const adm of admins) {
        await pushNotification({
          user_id: adm._id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Complaint Reopened via Feedback: ${complaint.complaint_code}`,
          message: reason,
          type: 'reopened',
        });
      }
      if (complaint.assigned_staff_id) {
        await pushNotification({
          user_id: complaint.assigned_staff_id,
          complaint_id: complaint._id,
          complaint_code: complaint.complaint_code,
          title: `Assigned Issue Reopened: ${complaint.complaint_code}`,
          message: reason,
          type: 'reopened',
        });
      }
    }

    return res.status(201).json({ feedback: fb.toJSON(), complaintStatus: complaint.status });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/review', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const fb = await Feedback.findByIdAndUpdate(
      req.params.id,
      { admin_reviewed: true, admin_notes: req.body?.admin_notes || null },
      { new: true },
    );
    if (!fb) return res.status(404).json({ error: 'Feedback not found.' });
    return res.json({ feedback: fb.toJSON() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
