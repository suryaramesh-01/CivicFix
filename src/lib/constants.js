export const COMPLAINT_CATEGORIES = [
  'Water Leakage',
  'Road Damage',
  'Garbage Collection',
  'Drainage Problems',
  'Street Light Problems',
  'Electricity Issues',
  'Public Safety',
  'Sanitation',
  'Other',
];

export const COMPLAINT_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

export const COMPLAINT_STATUSES = [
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

export const ROLE_HOME_ROUTES = {
  admin: '/admin/dashboard',
  citizen: '/citizen/dashboard',
  staff: '/staff/dashboard',
};

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/jpg'];
export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

export const STATUS_BADGE_CLASS = {
  Submitted: 'cf-badge-default',
  'Under Review': 'cf-badge-warning',
  Approved: 'cf-badge-info',
  Assigned: 'cf-badge-indigo',
  Ongoing: 'cf-badge-teal',
  'Resolution Submitted': 'cf-badge-orange',
  Resolved: 'cf-badge-emerald',
  Closed: 'cf-badge-emerald',
  Reopened: 'cf-badge-danger',
  Rejected: 'cf-badge-danger',
};

export const PRIORITY_BADGE_CLASS = {
  low: 'cf-badge-default',
  medium: 'cf-badge-info',
  high: 'cf-badge-orange',
  urgent: 'cf-badge-danger',
};
