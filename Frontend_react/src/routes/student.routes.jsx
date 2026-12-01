import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

// Layout
const StudentLayout = lazy(() => import('../components/layouts/StudentLayout'));

// Pages
const StudentDashboard = lazy(() => import('../pages/student/StudentDashboard'));
const StudentResume = lazy(() => import('../pages/student/StudentResume'));
const StudentSchedule = lazy(() => import('../pages/student/StudentSchedule'));
const StudentCurriculum = lazy(() => import('../pages/student/StudentCurriculum'));
const StudentGrades = lazy(() => import('../pages/student/StudentGrades'));
const StudentTuition = lazy(() => import('../pages/student/StudentTuition'));
const StudentAcademicWarnings = lazy(() => import('../pages/student/StudentAcademicWarnings'));
const FaceRegistration = lazy(() => import('../pages/student/FaceRegistration'));
const ClassCheckin = lazy(() => import('../pages/student/ClassCheckin'));
const ExamCheckin = lazy(() => import('../pages/student/ExamCheckin'));
const NotificationsPage = lazy(() => import('../pages/common/NotificationsPage'));

export const studentRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['student']} />}>
    <Route path="/student" element={<StudentLayout />}>
      <Route index element={<StudentDashboard />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="resume" element={<StudentResume />} />
      <Route path="schedule" element={<StudentSchedule />} />
      <Route path="curriculum" element={<StudentCurriculum />} />
      <Route path="grades" element={<StudentGrades />} />
      <Route path="tuition" element={<StudentTuition />} />
      <Route path="warnings" element={<StudentAcademicWarnings />} />
      <Route path="face-registration" element={<FaceRegistration />} />
      <Route path="checkin" element={<ClassCheckin />} />
      <Route path="exam-checkin" element={<ExamCheckin />} />
    </Route>
  </Route>
);

