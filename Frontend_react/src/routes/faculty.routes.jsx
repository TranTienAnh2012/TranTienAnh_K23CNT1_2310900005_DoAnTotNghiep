import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

// Layout
const FacultyLayout = lazy(() => import('../components/layouts/FacultyLayout'));

// Pages
const FacultyDashboard = lazy(() => import('../pages/faculty/FacultyDashboard'));
const FacultyCurriculumManager = lazy(() => import('../pages/faculty/FacultyCurriculumManager'));
const FacultyStudentManager = lazy(() => import('../pages/faculty/FacultyStudentManager'));
const FacultyTuitionManager = lazy(() => import('../pages/faculty/FacultyTuitionManager'));
const FacultyWarningsManager = lazy(() => import('../pages/faculty/FacultyWarningsManager'));

export const facultyRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['faculty_manager', 'admin']} />}>
    <Route path="/faculty" element={<FacultyLayout />}>
      <Route index element={<FacultyDashboard />} />
      <Route path="curriculums" element={<FacultyCurriculumManager />} />
      <Route path="students" element={<FacultyStudentManager />} />
      <Route path="tuition" element={<FacultyTuitionManager />} />
      <Route path="warnings" element={<FacultyWarningsManager />} />
    </Route>
  </Route>
);

