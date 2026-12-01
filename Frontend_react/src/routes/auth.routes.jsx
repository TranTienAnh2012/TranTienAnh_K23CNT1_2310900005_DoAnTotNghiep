import React, { lazy } from 'react';
import { Route } from 'react-router-dom';

const LoginPage = lazy(() => import('../pages/auth/LoginPage'));

export const authRoutes = (
  <>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/login/student" element={<LoginPage portalRole="student" />} />
    <Route path="/login/teacher" element={<LoginPage portalRole="teacher" />} />
    <Route path="/login/faculty" element={<LoginPage portalRole="faculty_manager" />} />
    <Route path="/login/admin" element={<LoginPage portalRole="admin" />} />
  </>
);

