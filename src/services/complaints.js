import { apiRequest, buildMediaUrl } from '@/lib/api';

export async function fetchComplaints(params = {}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.status) sp.set('status', params.status);
  if (params.category) sp.set('category', params.category);
  if (params.priority) sp.set('priority', params.priority);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  const data = await apiRequest(`/api/complaints${qs ? `?${qs}` : ''}`);
  return data.complaints;
}

export async function fetchComplaintsPaginated(params = {}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.status) sp.set('status', params.status);
  if (params.category) sp.set('category', params.category);
  if (params.priority) sp.set('priority', params.priority);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return apiRequest(`/api/complaints${qs ? `?${qs}` : ''}`);
}

export async function confirmComplaintResolution(complaintId, payload) {
  return apiRequest(`/api/complaints/${complaintId}/confirm`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadComplaintMediaFile({ complaintId, file, bucket, stage, caption }) {
  const form = new FormData();
  form.append('file', file);
  form.append('bucket', bucket);
  form.append('stage', stage);
  if (caption) form.append('caption', caption);

  const data = await apiRequest(`/api/complaints/${complaintId}/media`, {
    method: 'POST',
    body: form,
  });

  return {
    ...data.media,
    signedUrl: buildMediaUrl(data.media.signedUrl) || undefined,
  };
}

export async function submitComplaint(input) {
  const data = await apiRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.complaint;
}

export async function transitionComplaintStatus(params) {
  const data = await apiRequest(`/api/complaints/${params.complaintId}/transition`, {
    method: 'POST',
    body: JSON.stringify({
      newStatus: params.newStatus,
      remarks: params.remarks ?? null,
      departmentId: params.departmentId ?? null,
      staffId: params.staffId ?? null,
      priority: params.priority ?? null,
      priorityApproved: params.priorityApproved ?? null,
      progressImagePaths: params.progressImagePaths ?? [],
      supportingDocPaths: params.supportingDocPaths ?? [],
    }),
  });
  return data.complaint;
}

export async function fetchComplaintDetails(complaintId) {
  const data = await apiRequest(`/api/complaints/${complaintId}`);
  return {
    ...data,
    media: data.media.map((m) => ({
      ...m,
      signedUrl: buildMediaUrl(m.signedUrl) || undefined,
    })),
  };
}

export async function logStaffProgress(complaintId, payload) {
  return apiRequest(`/api/complaints/${complaintId}/progress`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteComplaintById(complaintId) {
  return apiRequest(`/api/complaints/${complaintId}`, { method: 'DELETE' });
}
