import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';

import { LandingPage } from '@/pages/public/LandingPage';
import { AboutPage, HowItWorksPage } from '@/pages/public/AboutPage';
import { TrackComplaintPage } from '@/pages/public/TrackComplaintPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { FaqPage, HelpSupportPage, NotFoundPage, PrivacyPage, TermsPage } from '@/pages/public/InfoPages';

import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

import { CitizenDashboardPage } from '@/pages/citizen/CitizenDashboardPage';
import { ReportIssuePage } from '@/pages/citizen/ReportIssuePage';
import { MyComplaintsPage } from '@/pages/citizen/MyComplaintsPage';
import { CitizenComplaintDetailPage } from '@/pages/citizen/CitizenComplaintDetailPage';
import { NotificationsPage } from '@/pages/citizen/NotificationsPage';
import { CitizenFeedbackPage } from '@/pages/citizen/CitizenFeedbackPage';

import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminComplaintsPage } from '@/pages/admin/AdminComplaintsPage';
import { AdminComplaintDetailPage } from '@/pages/admin/AdminComplaintDetailPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminStaffPage } from '@/pages/admin/AdminStaffPage';
import { AdminDepartmentsPage } from '@/pages/admin/AdminDepartmentsPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminFeedbackPage } from '@/pages/admin/AdminFeedbackPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';

import { StaffDashboardPage } from '@/pages/staff/StaffDashboardPage';
import { StaffAssignedPage } from '@/pages/staff/StaffAssignedPage';
import { StaffComplaintDetailPage } from '@/pages/staff/StaffComplaintDetailPage';
import { StaffCompletedPage, StaffUpdateProgressPage } from '@/pages/staff/StaffWorkPages';

import { ProfilePage } from '@/pages/shared/ProfilePage';

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/track" element={<TrackComplaintPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/help" element={<HelpSupportPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/login" element={<LoginPage portal="all" />} />
                <Route path="/admin/login" element={<LoginPage portal="admin" />} />
                <Route path="/staff/login" element={<LoginPage portal="staff" />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['citizen']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/citizen/dashboard" element={<CitizenDashboardPage />} />
                  <Route path="/citizen/report" element={<ReportIssuePage />} />
                  <Route path="/citizen/complaints" element={<MyComplaintsPage />} />
                  <Route path="/citizen/complaints/:id" element={<CitizenComplaintDetailPage />} />
                  <Route path="/citizen/notifications" element={<NotificationsPage />} />
                  <Route path="/citizen/feedback" element={<CitizenFeedbackPage />} />
                  <Route path="/citizen/profile" element={<ProfilePage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                  <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
                  <Route path="/admin/complaints/:id" element={<AdminComplaintDetailPage />} />
                  <Route path="/admin/users" element={<AdminUsersPage />} />
                  <Route path="/admin/staff" element={<AdminStaffPage />} />
                  <Route path="/admin/departments" element={<AdminDepartmentsPage />} />
                  <Route path="/admin/reports" element={<AdminReportsPage />} />
                  <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
                  <Route path="/admin/settings" element={<AdminSettingsPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/staff/dashboard" element={<StaffDashboardPage />} />
                  <Route path="/staff/assigned" element={<StaffAssignedPage />} />
                  <Route path="/staff/complaints/:id" element={<StaffComplaintDetailPage />} />
                  <Route path="/staff/progress" element={<StaffUpdateProgressPage />} />
                  <Route path="/staff/completed" element={<StaffCompletedPage />} />
                  <Route path="/staff/profile" element={<ProfilePage />} />
                </Route>
              </Route>

              <Route element={<PublicLayout />}>
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
