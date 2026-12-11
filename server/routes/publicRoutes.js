import express from 'express';
import { Complaint, ComplaintStatusHistory, Feedback } from '../models/index.js';

const router = express.Router();

// Public Impact Stats (NO PII)
router.get('/stats', async (_req, res) => {
  try {
    const complaints = await Complaint.find({}, 'status category created_at resolved_at').lean();
    const total_complaints = complaints.length;
    const resolved_complaints = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
    const active_complaints = complaints.filter((c) => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length;

    const resolvedItems = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status) && c.resolved_at);
    const avg_resolution_hours =
      resolvedItems.length > 0
        ? Number(
            (
              resolvedItems.reduce(
                (acc, c) => acc + (new Date(c.resolved_at).getTime() - new Date(c.created_at).getTime()) / 3600000,
                0,
              ) / resolvedItems.length
            ).toFixed(1),
          )
        : 0;

    const catMap = new Map();
    for (const c of complaints) {
      catMap.set(c.category, (catMap.get(c.category) || 0) + 1);
    }
    const categories = Array.from(catMap.entries()).map(([category, count]) => ({ category, count }));

    const allFeedback = await Feedback.find({})
      .populate('citizen_id', 'full_name')
      .populate('department_id', 'name')
      .sort({ created_at: -1 })
      .lean();

    const ratedFeedback = allFeedback.filter((f) => typeof f.rating === 'number');
    const total_feedback = allFeedback.length;
    const avg_rating =
      ratedFeedback.length > 0
        ? Number((ratedFeedback.reduce((s, f) => s + f.rating, 0) / ratedFeedback.length).toFixed(1))
        : 0;

    const testimonials = allFeedback
      .filter((f) => f.is_issue_solved && f.rating >= 4 && f.comments && f.comments.trim().length > 0)
      .slice(0, 6)
      .map((f) => {
        const parts = (f.citizen_id?.full_name || 'Resident').split(' ');
        const display = parts[0] + (parts[1] ? ` ${parts[1][0]}.` : '');
        return {
          rating: f.rating,
          comments: f.comments,
          department_name: f.department_id?.name || 'Municipal Services',
          created_at: f.created_at,
          citizen_display: display,
        };
      });

    return res.json({
      total_complaints,
      resolved_complaints,
      active_complaints,
      avg_resolution_hours,
      avg_rating,
      total_feedback,
      categories,
      testimonials,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Public Anonymized Complaint Tracking (NO PII, NO private street address)
router.get('/track/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const complaint = await Complaint.findOne({ complaint_code: code })
      .populate('department_id', 'name')
      .lean();

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const history = await ComplaintStatusHistory.find({ complaint_id: complaint._id })
      .sort({ created_at: 1 })
      .lean();

    return res.json({
      complaint_code: complaint.complaint_code,
      title: complaint.title,
      category: complaint.category,
      priority: complaint.priority,
      status: complaint.status,
      location_name: complaint.location_name,
      city: complaint.city,
      state: complaint.state,
      latitude: complaint.latitude !== null ? Number(complaint.latitude.toFixed(3)) : null,
      longitude: complaint.longitude !== null ? Number(complaint.longitude.toFixed(3)) : null,
      department_name: complaint.department_id?.name || null,
      admin_remarks: complaint.admin_remarks,
      reopen_count: complaint.reopen_count,
      created_at: complaint.created_at,
      updated_at: complaint.updated_at,
      resolved_at: complaint.resolved_at,
      closed_at: complaint.closed_at,
      history: history.map((h) => ({
        id: h._id.toString(),
        previous_status: h.previous_status,
        new_status: h.new_status,
        stage_label: h.stage_label || null,
        remarks: h.remarks,
        created_at: h.created_at,
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
