import React, { lazy } from 'react';
import { Route, Navigate } from 'react-router-dom';

// Layouts
const UniversityLayout = lazy(() => import('../components/layouts/landing/UniversityLayout'));
const AdmissionsLayout = lazy(() => import('../components/layouts/landing/AdmissionsLayout'));

// University Pages
const UniversityHomePage = lazy(() => import('../pages/public/university/UniversityHomePage'));
const UniversityAboutPage = lazy(() => import('../pages/public/university/UniversityAboutPage'));
const UniversityNewsPage = lazy(() => import('../pages/public/university/UniversityNewsPage'));
const UniversityAcademicsPage = lazy(() => import('../pages/public/university/UniversityAcademicsPage'));
const UniversityResearchPage = lazy(() => import('../pages/public/university/UniversityResearchPage'));
const UniversityCampusLifePage = lazy(() => import('../pages/public/university/UniversityCampusLifePage'));

// Admissions Pages
const AdmissionsHomePage = lazy(() => import('../pages/public/admissions/AdmissionsHomePage'));
const AdmissionMethodsPage = lazy(() => import('../pages/public/admissions/AdmissionMethodsPage'));
const AdmissionsMajorsPage = lazy(() => import('../pages/public/admissions/AdmissionsMajorsPage'));
const AdmissionsExperiencePage = lazy(() => import('../pages/public/admissions/AdmissionsExperiencePage'));
const AdmissionsTuitionPage = lazy(() => import('../pages/public/admissions/AdmissionsTuitionPage'));
const AdmissionsFaqPage = lazy(() => import('../pages/public/admissions/AdmissionsFaqPage'));
const AdmissionsRegisterPage = lazy(() => import('../pages/public/admissions/AdmissionsRegisterPage'));

export const publicRoutes = (
  <>
    {/* =========================================================================
        1. CỔNG THÔNG TIN TRƯỜNG ĐẠI HỌC NGUYỄN TRÃI (PORTAL NTU)
    ========================================================================= */}
    <Route element={<UniversityLayout />}>
      <Route path="/" element={<UniversityHomePage />} />
      <Route path="/landing" element={<Navigate to="/" replace />} />
      <Route path="/gioi-thieu" element={<UniversityAboutPage />} />
      <Route path="/tin-tuc" element={<UniversityNewsPage />} />
      <Route path="/dao-tao" element={<UniversityAcademicsPage />} />
      <Route path="/nghien-cuu" element={<UniversityResearchPage />} />
      <Route path="/doi-song-sinh-vien" element={<UniversityCampusLifePage />} />
    </Route>

    {/* =========================================================================
        2. CỔNG TUYỂN SINH ĐẠI HỌC NGUYỄN TRÃI 2026 (ADMISSIONS PORTAL)
    ========================================================================= */}
    <Route path="/tuyensinh" element={<AdmissionsLayout />}>
      <Route index element={<AdmissionsHomePage />} />
      <Route path="xet-tuyen" element={<AdmissionMethodsPage />} />
      <Route path="nganh-hoc" element={<AdmissionsMajorsPage />} />
      <Route path="trai-nghiem" element={<AdmissionsExperiencePage />} />
      <Route path="hoc-phi" element={<AdmissionsTuitionPage />} />
      <Route path="faq" element={<AdmissionsFaqPage />} />
      <Route path="dang-ky" element={<AdmissionsRegisterPage />} />
    </Route>

    {/* Aliases for Admissions routes */}
    <Route path="/admissions/*" element={<Navigate to="/tuyensinh" replace />} />
    <Route path="/landing/admissions" element={<Navigate to="/tuyensinh" replace />} />
    <Route path="/landing/tuyensinh" element={<Navigate to="/tuyensinh" replace />} />
  </>
);

