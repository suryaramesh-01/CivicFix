const EVENT_TITLES = {
  submitted: 'Complaint Successfully Submitted',
  under_review: 'Complaint Received and Under Review',
  approved: 'Complaint Approved for Action',
  staff_assigned: 'Field Staff Assigned to Your Issue',
  work_started: 'Field Work Started on Your Issue',
  progress_updated: 'Field Work Progress Updated',
  resolution_submitted: 'Resolution Submitted for Admin Verification',
  resolution_rejected: 'Resolution Returned for Rework',
  resolved: 'Your Complaint Has Been Resolved',
  closed: 'Complaint Confirmed & Closed',
  rejected: 'Complaint Status Update: Rejected',
  feedback_request: 'Please Confirm Resolution & Share Feedback',
  reopened: 'Complaint Reopened for Review',
};

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function statusToEmailEvent(status) {
  switch (status) {
    case 'Submitted':
      return 'submitted';
    case 'Under Review':
      return 'under_review';
    case 'Approved':
      return 'approved';
    case 'Assigned':
      return 'staff_assigned';
    case 'Ongoing':
      return 'work_started';
    case 'Resolution Submitted':
      return 'resolution_submitted';
    case 'Resolved':
      return 'resolved';
    case 'Rejected':
      return 'rejected';
    case 'Reopened':
      return 'reopened';
    case 'Closed':
      return 'closed';
    default:
      return 'progress_updated';
  }
}

export async function sendComplaintEmail({ complaint, citizenName, recipientEmail, eventType, remarks }) {
  if (!recipientEmail) return { sent: false, reason: 'No recipient email.' };
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    return { sent: false, configured: false, message: 'RESEND_API_KEY not configured.' };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || 'CivicFix Support <onboarding@resend.dev>';
  const appUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = `CivicFix – Complaint Status Update [${complaint.complaint_code}]`;

  const html = `<!DOCTYPE html>
<html><body style="font-family:Segoe UI,Arial,sans-serif;background:#f6f7f5;padding:24px;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:#0f2942;color:#fff;padding:20px 28px;">
      <strong style="font-size:18px;">CivicFix</strong>
      <div style="font-size:12px;opacity:.85;">${escapeHtml(EVENT_TITLES[eventType] || 'Complaint Status Update')}</div>
    </div>
    <div style="padding:28px;">
      <p>Dear ${escapeHtml(citizenName || 'Citizen')},</p>
      <p>Your complaint has been successfully updated.</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:16px 0;font-size:14px;">
        <div><strong>Complaint ID:</strong> ${escapeHtml(complaint.complaint_code)}</div>
        <div><strong>Issue:</strong> ${escapeHtml(complaint.title)}</div>
        <div><strong>Category:</strong> ${escapeHtml(complaint.category)}</div>
        <div><strong>Current Status:</strong> ${escapeHtml(complaint.status)}</div>
        <div><strong>Admin Remarks:</strong> ${escapeHtml(remarks || complaint.admin_remarks || 'Updated in CivicFix.')}</div>
      </div>
      <p><a href="${escapeHtml(appUrl)}/citizen/complaints/${escapeHtml(complaint.id)}" style="display:inline-block;background:#0d9488;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">View Complaint</a></p>
      <p>Thank you for helping improve our community.<br/><strong>CivicFix Support Team</strong></p>
    </div>
  </div>
</body></html>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: fromEmail, to: [recipientEmail], subject, html }),
    });
    const data = await res.json();
    return res.ok ? { sent: true, configured: true, id: data.id } : { sent: false, error: data.message };
  } catch (err) {
    return { sent: false, error: err.message };
  }
}
