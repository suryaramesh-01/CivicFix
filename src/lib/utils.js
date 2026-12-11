import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from './constants';
import { buildMediaUrl } from './api';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date);
}

export function isComplaintOverdue(complaint) {
  if (!complaint?.due_at) return false;
  if (['Resolved', 'Closed', 'Rejected'].includes(complaint.status)) return false;
  return new Date(complaint.due_at).getTime() < Date.now();
}

export function validateMediaFile(file) {
  if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
    if (file.size > MAX_IMAGE_BYTES) {
      return { valid: false, error: `"${file.name}" exceeds the 5 MB image limit.` };
    }
    return { valid: true, fileType: 'image' };
  }

  if (ALLOWED_VIDEO_TYPES.includes(file.type)) {
    if (file.size > MAX_VIDEO_BYTES) {
      return { valid: false, error: `"${file.name}" exceeds the 25 MB video limit.` };
    }
    return { valid: true, fileType: 'video' };
  }

  return {
    valid: false,
    error: `"${file.name}" has unsupported type (${file.type || 'unknown'}). Allowed: JPG, PNG, JPEG, MP4, WEBM.`,
  };
}

export async function getSignedUrl(bucket, path) {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/api/')) {
    return buildMediaUrl(path);
  }
  return buildMediaUrl(`/api/media/${path}`);
}

export function exportToCsv(filename, headers, rows) {
  const escapeCell = (cell) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    return `"${str.replaceAll('"', '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPdf(filename, title, subtitle, headers, rows) {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('CivicFix – Smart Public Issue Management System', 14, 12);
  doc.setFontSize(10);
  doc.text(`${title} • ${subtitle}`, 14, 20);

  autoTable(doc, {
    startY: 32,
    head: [headers],
    body: rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : String(c)))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename);
}
