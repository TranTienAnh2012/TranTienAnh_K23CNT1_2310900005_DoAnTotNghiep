import React, { lazy } from 'react';
import { Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

// Layout
const TeacherLayout = lazy(() => import('../components/layouts/TeacherLayout'));

// Pages
const TeacherDashboard = lazy(() => import('../pages/teacher/TeacherDashboard'));
const TeachingSchedule = lazy(() => import('../pages/teacher/TeachingSchedule'));
const TeacherFacultyStudentManager = lazy(() => import('../pages/teacher/FacultyStudentManager'));
const AttendanceManager = lazy(() => import('../pages/teacher/AttendanceManager'));
const ExamSupervision = lazy(() => import('../pages/teacher/ExamSupervision'));
const TeacherGradeManagement = lazy(() => import('../pages/teacher/TeacherGradeManagement'));
const TeacherOnlineLearning = lazy(() => import('../pages/teacher/TeacherOnlineLearning'));
const ScopedNotificationCenter = lazy(() => import('../pages/common/ScopedNotificationCenter'));
const NotificationsPage = lazy(() => import('../pages/common/NotificationsPage'));
const ProfilePage = lazy(() => import('../pages/common/ProfilePage'));
const AccountSettingsPage = lazy(() => import('../pages/common/AccountSettingsPage'));

export const teacherRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
    <Route path="/teacher" element={<TeacherLayout />}>
      <Route index element={<TeacherDashboard />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="fcm-center" element={<ScopedNotificationCenter />} />
      <Route path="schedule" element={<TeachingSchedule />} />
      <Route path="students" element={<TeacherFacultyStudentManager />} />
      <Route path="online-learning" element={<TeacherOnlineLearning />} />
      <Route path="grades" element={<TeacherGradeManagement />} />
      <Route path="attendance" element={<AttendanceManager />} />
      <Route path="exams" element={<ExamSupervision />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="settings" element={<AccountSettingsPage />} />
      {/* Đăng ký khuôn mặt Face AI chỉ do Quản trị viên thực hiện */}
      <Route path="face-registration" element={<Navigate to="/teacher/settings?tab=face-test" replace />} />
    </Route>
  </Route>
);

