import mongoose from 'mongoose';

const { Schema } = mongoose;

const baseOptions = {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      ret.id = ret._id.toString();
      delete ret._id;
      return ret;
    },
  },
};

// Counter for CF-YYYY-00001 codes
const counterSchema = new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
export const Counter = mongoose.model('Counter', counterSchema);

export async function getNextComplaintCode() {
  const year = new Date().getFullYear();
  const key = `complaint_${year}`;
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return `CF-${year}-${String(doc.seq).padStart(5, '0')}`;
}

// 1. Departments
const departmentSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: null },
    sla_hours: { type: Number, default: 72, min: 1 },
    contact_email: { type: String, default: null },
    is_active: { type: Boolean, default: true },
  },
  baseOptions,
);
export const Department = mongoose.model('Department', departmentSchema);

// 2. Users (Profiles + Auth)
const userSchema = new Schema(
  {
    full_name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true, select: false },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    avatar_url: { type: String, default: null },
    role: { type: String, enum: ['admin', 'citizen', 'staff'], default: 'citizen', index: true },
    department_id: { type: Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    is_active: { type: Boolean, default: true, index: true },
    preferred_language: { type: String, enum: ['en', 'ta'], default: 'en' },
    reset_token: { type: String, default: null, select: false },
    reset_token_expires: { type: Date, default: null, select: false },
  },
  baseOptions,
);
export const User = mongoose.model('User', userSchema);

// 3. Complaints
const mediaSummarySchema = new Schema(
  {
    media_id: { type: Schema.Types.ObjectId, ref: 'ComplaintMedia', default: null },
    url: { type: String, required: true },
    file_type: { type: String, enum: ['image', 'video', 'document'], required: true },
    media_stage: { type: String, default: 'evidence' },
    storage_provider: { type: String, default: 'gridfs' },
    caption: { type: String, default: null },
    uploaded_at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const complaintSchema = new Schema(
  {
    complaint_code: { type: String, required: true, unique: true, index: true },
    citizen_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department_id: { type: Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    assigned_staff_id: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: [
        'Water Leakage',
        'Road Damage',
        'Garbage Collection',
        'Drainage Problems',
        'Street Light Problems',
        'Electricity Issues',
        'Public Safety',
        'Sanitation',
        'Other',
      ],
      index: true,
    },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium', index: true },
    ai_suggested_priority: { type: String, enum: ['low', 'medium', 'high', 'urgent', null], default: null },
    priority_approved: { type: Boolean, default: false },
    status: {
      type: String,
      enum: [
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
      ],
      default: 'Submitted',
      index: true,
    },
    location_name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, default: null },
    state: { type: String, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    incident_at: { type: Date, default: Date.now },
    contact_name: { type: String, required: true, trim: true },
    contact_phone: { type: String, required: true, trim: true },
    contact_email: { type: String, default: null },
    media: { type: [mediaSummarySchema], default: [] },
    admin_remarks: { type: String, default: null },
    rejection_reason: { type: String, default: null },
    resolution_remarks: { type: String, default: null },
    resolution_evidence: { type: [mediaSummarySchema], default: [] },
    resolution_rejection_reason: { type: String, default: null },
    admin_verification: {
      verified_by: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      verified_by_name: { type: String, default: null },
      verified_at: { type: Date, default: null },
      decision: { type: String, enum: ['accepted', 'rejected', null], default: null },
      remarks: { type: String, default: null },
    },
    citizen_confirmation: {
      solved: { type: Boolean, default: null },
      rating: { type: Number, min: 1, max: 5, default: null },
      comments: { type: String, default: null },
      reason: { type: String, default: null },
      evidence_url: { type: String, default: null },
      confirmed_at: { type: Date, default: null },
    },
    reopen_count: { type: Number, default: 0 },
    reopen_reason: { type: String, default: null },
    due_at: { type: Date, default: null, index: true },
    submitted_at: { type: Date, default: Date.now },
    reviewed_at: { type: Date, default: null },
    approved_at: { type: Date, default: null },
    assigned_at: { type: Date, default: null },
    work_started_at: { type: Date, default: null },
    resolution_submitted_at: { type: Date, default: null },
    resolved_at: { type: Date, default: null },
    closed_at: { type: Date, default: null },
    reopened_at: { type: Date, default: null },
    is_seed: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        ret.complaintId = ret.complaint_code;
        ret.userId = ret.citizen_id?._id?.toString?.() || ret.citizen_id?.id || ret.citizen_id?.toString?.() || null;
        ret.assignedDepartment = ret.department_id;
        ret.assignedStaff = ret.assigned_staff_id;
        ret.resolutionRemarks = ret.resolution_remarks || null;
        ret.resolutionEvidence = ret.resolution_evidence || [];
        ret.resolvedAt = ret.resolved_at || null;
        ret.citizenConfirmation = ret.citizen_confirmation || null;
        ret.closedAt = ret.closed_at || null;
        ret.createdAt = ret.created_at;
        ret.updatedAt = ret.updated_at;
        return ret;
      },
    },
  },
);
complaintSchema.index({ created_at: -1 });
export const Complaint = mongoose.model('Complaint', complaintSchema);

// 4. Complaint Media
const complaintMediaSchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
    uploaded_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    media_stage: {
      type: String,
      enum: ['evidence', 'before', 'progress', 'after', 'resolution', 'feedback', 'supporting_doc'],
      required: true,
    },
    file_type: { type: String, enum: ['image', 'video', 'document'], required: true },
    mime_type: { type: String, required: true },
    file_size: { type: Number, required: true },
    storage_provider: { type: String, enum: ['gridfs', 'cloudinary'], default: 'gridfs' },
    storage_bucket: { type: String, required: true },
    storage_path: { type: String, required: true },
    url: { type: String, default: null },
    caption: { type: String, default: null },
  },
  baseOptions,
);
export const ComplaintMedia = mongoose.model('ComplaintMedia', complaintMediaSchema);

// 5. Complaint Assignments
const assignmentSchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
    department_id: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    staff_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assigned_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    accepted_at: { type: Date, default: null },
    notes: { type: String, default: null },
    is_active: { type: Boolean, default: true },
  },
  baseOptions,
);
export const ComplaintAssignment = mongoose.model('ComplaintAssignment', assignmentSchema);
export const Assignment = ComplaintAssignment;

// 6. Complaint Status History
const historyEvidenceSchema = new Schema(
  {
    url: { type: String, required: true },
    file_type: { type: String, default: 'image' },
    media_stage: { type: String, default: null },
    caption: { type: String, default: null },
  },
  { _id: false },
);

const statusHistorySchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
    previous_status: { type: String, default: null },
    new_status: { type: String, required: true },
    stage_label: { type: String, default: null },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, default: null },
    progress_image_paths: { type: [String], default: [] },
    supporting_doc_paths: { type: [String], default: [] },
    evidence_urls: { type: [historyEvidenceSchema], default: [] },
  },
  baseOptions,
);
export const ComplaintStatusHistory = mongoose.model('ComplaintStatusHistory', statusHistorySchema);

// 7. Complaint Progress
const progressSchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
    staff_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    work_description: { type: String, required: true },
    progress_percent: { type: Number, min: 0, max: 100, default: 0 },
    is_resolution_submission: { type: Boolean, default: false },
    media_ids: { type: [Schema.Types.ObjectId], default: [] },
  },
  baseOptions,
);
export const ComplaintProgress = mongoose.model('ComplaintProgress', progressSchema);

// 8. Notifications
const notificationSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', default: null },
    complaint_code: { type: String, default: null },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, default: 'status_update' },
    is_read: { type: Boolean, default: false, index: true },
    read_at: { type: Date, default: null },
  },
  baseOptions,
);
export const Notification = mongoose.model('Notification', notificationSchema);

// 9. Feedback
const feedbackSchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, unique: true },
    citizen_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department_id: { type: Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    rating: { type: Number, min: 1, max: 5, default: null },
    is_issue_solved: { type: Boolean, required: true },
    comments: { type: String, default: null },
    reopen_requested: { type: Boolean, default: false },
    reopen_reason: { type: String, default: null },
    feedback_image_path: { type: String, default: null },
    admin_reviewed: { type: Boolean, default: false },
    admin_notes: { type: String, default: null },
  },
  baseOptions,
);
export const Feedback = mongoose.model('Feedback', feedbackSchema);

// 10. Complaint AI Analysis
const aiAnalysisSchema = new Schema(
  {
    complaint_id: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, unique: true },
    suggested_category: { type: String, default: null },
    category_confidence: { type: Number, default: null },
    suggested_priority: { type: String, default: null },
    summary: { type: String, default: null },
    duplicate_complaint_ids: { type: [Schema.Types.ObjectId], default: [] },
    duplicate_scores: { type: [Schema.Types.Mixed], default: [] },
    translated_texts: { type: Schema.Types.Mixed, default: {} },
    provider: { type: String, default: 'rule-based' },
  },
  baseOptions,
);
export const ComplaintAiAnalysis = mongoose.model('ComplaintAiAnalysis', aiAnalysisSchema);
