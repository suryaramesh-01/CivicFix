import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { isComplaintOverdue, validateMediaFile } from '@/lib/utils';
import { localHeuristicAnalyze } from '@/services/ai';
import { LandingPage } from '@/pages/public/LandingPage';
import { TrackComplaintPage } from '@/pages/public/TrackComplaintPage';

describe('CivicFix Utilities & Validation', () => {
  it('validates supported image and video types and rejects unsupported files', () => {
    const validImg = new File(['abc'], 'photo.jpg', { type: 'image/jpeg' });
    const validVid = new File(['abc'], 'clip.mp4', { type: 'video/mp4' });
    const badFile = new File(['abc'], 'script.exe', { type: 'application/x-msdownload' });

    expect(validateMediaFile(validImg)).toEqual({ valid: true, fileType: 'image' });
    expect(validateMediaFile(validVid)).toEqual({ valid: true, fileType: 'video' });
    expect(validateMediaFile(badFile).valid).toBe(false);
  });

  it('rejects oversized images over 5MB', () => {
    const bigImg = new File([new Uint8Array(6 * 1024 * 1024)], 'large.png', { type: 'image/png' });
    const res = validateMediaFile(bigImg);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('5 MB');
  });

  it('detects overdue active complaints but ignores resolved/closed ones', () => {
    const pastDue = new Date(Date.now() - 86400000).toISOString();
    expect(isComplaintOverdue({ status: 'Ongoing', due_at: pastDue })).toBe(true);
    expect(isComplaintOverdue({ status: 'Resolved', due_at: pastDue })).toBe(false);
    expect(isComplaintOverdue({ status: 'Closed', due_at: pastDue })).toBe(false);
  });

  it('classifies civic complaint text with heuristic fallback', () => {
    const res = localHeuristicAnalyze(
      'Water main burst near school',
      'Clean drinking water pipeline burst flooding the road outside the school gate.',
    );
    expect(res.suggestedCategory).toBe('Water Leakage');
    expect(res.suggestedPriority).toBe('urgent');
    expect(res.summary.length).toBeGreaterThan(10);
  });
});

describe('CivicFix Public Pages', () => {
  it('renders LandingPage headline and primary CTAs', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Building Better Communities Together.')).toBeInTheDocument();
    expect(screen.getByText('Report Public Issues')).toBeInTheDocument();
    expect(screen.getByText('Track Complaint')).toBeInTheDocument();
  });

  it('renders TrackComplaintPage search form', () => {
    render(
      <MemoryRouter>
        <TrackComplaintPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Track Public Complaint')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/CF-2026-00001/i)).toBeInTheDocument();
  });
});
