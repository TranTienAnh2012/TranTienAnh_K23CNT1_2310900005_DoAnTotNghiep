import React, { lazy } from 'react';
import { Route } from 'react-router-dom';

const LoginPage = lazy(() => import('../pages/auth/LoginPage'));

export const authRoutes = (
  <Route path="/login" element={<LoginPage />} />
);

