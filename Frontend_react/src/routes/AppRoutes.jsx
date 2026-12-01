import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import PageLoader from '../components/common/PageLoader';

const NotFoundPage = lazy(() => import('../pages/common/NotFoundPage'));
const UnauthorizedPage = lazy(() => import('../pages/common/UnauthorizedPage'));

// Micro-module Routes
import { publicRoutes } from './public.routes';
import { authRoutes } from './auth.routes';
import { adminRoutes } from './admin.routes';
import { facultyRoutes } from './faculty.routes';
import { teacherRoutes } from './teacher.routes';
import { studentRoutes } from './student.routes';

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader text="Đang tải giao diện..." />}>
      <Routes>
        {/* Phân hệ 1: Cổng thông tin công khai & Tuyển sinh */}
        {publicRoutes}

        {/* Phân hệ 2: Xác thực & Đăng nhập */}
        {authRoutes}

        {/* Phân hệ 3: Quản trị viên (Admin) */}
        {adminRoutes}

        {/* Phân hệ 4: Quản lý Khoa (Faculty Manager) */}
        {facultyRoutes}

        {/* Phân hệ 5: Giảng viên (Teacher) */}
        {teacherRoutes}

        {/* Phân hệ 6: Sinh viên (Student) */}
        {studentRoutes}

        {/* Trang lỗi hệ thống chuẩn responsive */}
        <Route path="/403" element={<UnauthorizedPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
