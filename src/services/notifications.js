import { apiRequest } from '@/lib/api';

export async function fetchNotifications() {
  const data = await apiRequest('/api/notifications');
  return data.notifications;
}

export async function markNotificationRead(id) {
  await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
}

export async function markAllNotificationsRead() {
  await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
}
