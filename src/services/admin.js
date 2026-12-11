import { apiRequest } from '@/lib/api';

export async function fetchDepartments(includeInactive = false) {
  const data = await apiRequest(
    `/api/admin/departments?includeInactive=${includeInactive ? 'true' : 'false'}`,
  );
  return data.departments;
}

export async function createDepartment(payload) {
  const data = await apiRequest('/api/admin/departments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.department;
}

export async function updateDepartment(id, payload) {
  const data = await apiRequest(`/api/admin/departments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.department;
}

export async function fetchAllProfiles(role) {
  const qs = role ? `?role=${encodeURIComponent(role)}` : '';
  const data = await apiRequest(`/api/admin/users${qs}`);
  return data.users;
}

export async function adminCreateUser(payload) {
  const data = await apiRequest('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function adminUpdateUserRole(targetUserId, role, department_id = null) {
  const data = await apiRequest(`/api/admin/users/${targetUserId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role, department_id: department_id || null }),
  });
  return data.user;
}

export async function adminToggleUserActive(targetUserId, is_active) {
  const data = await apiRequest(`/api/admin/users/${targetUserId}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active }),
  });
  return data.user;
}

export async function fetchUserComplaints(userId) {
  const data = await apiRequest(`/api/admin/users/${userId}/complaints`);
  return data.complaints;
}
