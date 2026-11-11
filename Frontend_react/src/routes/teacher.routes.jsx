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

export const teacherRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
    <Route path="/teacher" element={<TeacherLayout />}>
      <Route index element={<TeacherDashboard />} />
      <Route path="schedule" element={<TeachingSchedule />} />
      <Route path="students" element={<TeacherFacultyStudentManager />} />
      <Route path="attendance" element={<AttendanceManager />} />
      <Route path="exams" element={<ExamSupervision />} />
      <Route path="face-registration" element={<Navigate to="/teacher/schedule" replace />} />
    </Route>
  </Route>
);

