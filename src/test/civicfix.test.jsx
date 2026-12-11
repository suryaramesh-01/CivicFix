import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { isComplaintOverdue, validateMediaFile } from '@/lib/utils';
import { localHeuristicAnalyze } from '@/services/ai';
import { LandingPage } from '@/pages/public/LandingPage';
import { TrackComplaintPage } from '@/pages/public/TrackComplaintPage';
import { StatusTimeline } from '@/components/common/StatusTimeline';
import { MyComplaintsPage } from '@/pages/citizen/MyComplaintsPage';
import { CitizenComplaintDetailPage } from '@/pages/citizen/CitizenComplaintDetailPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'cit-1', full_name: 'Priya Sundaram', role: 'citizen', preferred_language: 'en' },
  }),
}));

vi.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ language: 'en', setLanguage: vi.fn() }),
}));

vi.mock('@/components/common/LeafletMap', () => ({
  LeafletMap: () => <div data-testid="leaflet-map" />,
}));

vi.mock('@/components/common/VoiceControls', () => ({
  VoiceReaderAndTranslator: () => <div data-testid="voice-reader" />,
}));

const mockFetchComplaints = vi.fn();
const mockFetchComplaintDetails = vi.fn();
const mockConfirmComplaintResolution = vi.fn();

vi.mock('@/services/complaints', () => ({
  fetchComplaints: (...args) => mockFetchComplaints(...args),
  fetchComplaintDetails: (...args) => mockFetchComplaintDetails(...args),
  confirmComplaintResolution: (...args) => mockConfirmComplaintResolution(...args),
  uploadComplaintMediaFile: vi.fn(),
  transitionComplaintStatus: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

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
    expect(isComplaintOverdue({ status: 'Reopened', due_at: pastDue })).toBe(true);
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

describe('CivicFix Persistence, Timeline & Completion Workflow UI', () => {
  it('renders all 11 lifecycle stages in StatusTimeline with remarks and responsible person', () => {
    render(
      <StatusTimeline
        currentStatus="Resolved"
        history={[
          {
            id: 'h1',
            previous_status: null,
            new_status: 'Submitted',
            stage_label: 'Complaint Submitted',
            remarks: 'Submitted water leak report',
            created_at: '2026-12-10T09:00:00Z',
            updater: { id: 'cit-1', full_name: 'Priya Sundaram', role: 'citizen' },
          },
          {
            id: 'h2',
            previous_status: 'Resolution Submitted',
            new_status: 'Resolved',
            stage_label: 'Admin Verified',
            remarks: 'Verified after-work repair photo',
            created_at: '2026-12-10T14:00:00Z',
            updater: { id: 'adm-1', full_name: 'Municipal Administrator', role: 'admin' },
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Complaint Submitted').length).toBeGreaterThan(0);
    expect(screen.getByText('Admin Review')).toBeInTheDocument();
    expect(screen.getByText('Department Assigned')).toBeInTheDocument();
    expect(screen.getAllByText('Resolution Submitted').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Admin Verified').length).toBeGreaterThan(0);
    expect(screen.getByText('Citizen Confirmation')).toBeInTheDocument();
    expect(screen.getByText('Complaint Closed')).toBeInTheDocument();
    expect(screen.getAllByText('Verified after-work repair photo').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Municipal Administrator/).length).toBeGreaterThan(0);
  });

  it('displays persistent MyComplaintsPage with department, staff, status filters, and View Details', async () => {
    mockFetchComplaints.mockResolvedValue([
      {
        id: 'comp-1',
        complaint_code: 'CF-2026-00101',
        title: 'Water pipe burst on Main Street',
        category: 'Water Leakage',
        priority: 'urgent',
        status: 'Assigned',
        location_name: 'Anna Nagar',
        department: { id: 'd1', name: 'Water Department' },
        assigned_staff: { id: 's1', full_name: 'Arjun Kumar' },
        created_at: '2026-12-10T08:00:00Z',
        updated_at: '2026-12-10T10:00:00Z',
        resolved_at: null,
        closed_at: null,
      },
    ]);

    render(
      <MemoryRouter>
        <MyComplaintsPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('CF-2026-00101')).toBeInTheDocument());
    expect(screen.getByText('Water pipe burst on Main Street')).toBeInTheDocument();
    expect(screen.getByText('Water Department')).toBeInTheDocument();
    expect(screen.getByText('Arjun Kumar')).toBeInTheDocument();
    expect(screen.getByText('View Details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reopened/i })).toBeInTheDocument();
  });

  it('shows Citizen Completion Confirmation prompt on Resolved complaint and confirms solved', async () => {
    const resolvedComplaint = {
      id: 'comp-2',
      complaint_code: 'CF-2026-00102',
      title: 'Broken street valve',
      description: 'Valve leaking continuously',
      category: 'Water Leakage',
      priority: 'high',
      status: 'Resolved',
      location_name: 'T. Nagar',
      address: '10 South Boag Rd',
      department: { id: 'd1', name: 'Water Department' },
      assigned_staff: { id: 's1', full_name: 'Arjun Kumar' },
      resolution_remarks: 'Replaced valve seal',
      admin_verification: { verified_by_name: 'Municipal Administrator', verified_at: '2026-12-10T15:00:00Z', decision: 'accepted' },
      created_at: '2026-12-10T08:00:00Z',
      updated_at: '2026-12-10T15:00:00Z',
      resolved_at: '2026-12-10T15:00:00Z',
    };
    mockFetchComplaintDetails.mockResolvedValue({
      complaint: resolvedComplaint,
      history: [],
      media: [],
      progress: [],
      feedback: null,
      aiAnalysis: null,
    });
    mockConfirmComplaintResolution.mockResolvedValue({
      complaint: { ...resolvedComplaint, status: 'Closed' },
      feedback: { rating: 5, is_issue_solved: true },
    });

    render(
      <MemoryRouter initialEntries={['/citizen/complaints/comp-2']}>
        <Routes>
          <Route path="/citizen/complaints/:id" element={<CitizenComplaintDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('Has your problem been successfully solved?')).toBeInTheDocument());
    expect(screen.getAllByText('YES – Problem Solved').length).toBeGreaterThan(0);
    expect(screen.getAllByText('NO – Problem Not Solved').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByText('YES – Problem Solved')[0]);
    await waitFor(() => expect(screen.getByText('Confirm Solved & Close Complaint')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Confirm Solved & Close Complaint'));

    await waitFor(() =>
      expect(mockConfirmComplaintResolution).toHaveBeenCalledWith('comp-2', {
        solved: true,
        rating: 5,
        comments: null,
      }),
    );
  });
});
