import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

// Layout
const FacultyLayout = lazy(() => import('../components/layouts/FacultyLayout'));

// Pages
const FacultyDashboard = lazy(() => import('../pages/faculty/FacultyDashboard'));
const FacultyCurriculumManager = lazy(() => import('../pages/faculty/FacultyCurriculumManager'));
const FacultyGradeManagement = lazy(() => import('../pages/faculty/FacultyGradeManagement'));
const FacultyStudentManager = lazy(() => import('../pages/faculty/FacultyStudentManager'));
const FacultyTuitionManager = lazy(() => import('../pages/faculty/FacultyTuitionManager'));
const FacultyWarningsManager = lazy(() => import('../pages/faculty/FacultyWarningsManager'));
const FacultyLeadsManager = lazy(() => import('../pages/faculty/FacultyLeadsManager'));
const ScopedNotificationCenter = lazy(() => import('../pages/common/ScopedNotificationCenter'));
const NotificationsPage = lazy(() => import('../pages/common/NotificationsPage'));
const ProfilePage = lazy(() => import('../pages/common/ProfilePage'));
const AccountSettingsPage = lazy(() => import('../pages/common/AccountSettingsPage'));

export const facultyRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['faculty_manager', 'admin']} />}>
    <Route path="/faculty" element={<FacultyLayout />}>
      <Route index element={<FacultyDashboard />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="fcm-center" element={<ScopedNotificationCenter />} />
      <Route path="leads" element={<FacultyLeadsManager />} />
      <Route path="curriculums" element={<FacultyCurriculumManager />} />
      <Route path="grades" element={<FacultyGradeManagement />} />
      <Route path="students" element={<FacultyStudentManager />} />
      <Route path="tuition" element={<FacultyTuitionManager />} />
      <Route path="warnings" element={<FacultyWarningsManager />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="settings" element={<AccountSettingsPage />} />
    </Route>
  </Route>
);

