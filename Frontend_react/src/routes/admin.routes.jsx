import React, { lazy } from 'react';
import { Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

// Layout
const AdminLayout = lazy(() => import('../components/layouts/AdminLayout'));

// Pages
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const StudentManagement = lazy(() => import('../pages/admin/students/StudentManagement'));
const TeacherManagement = lazy(() => import('../pages/admin/teachers/TeacherManagement'));
const FacultyManagerManagement = lazy(() => import('../pages/admin/faculties/FacultyManagerManagement'));
const FaceRegistrationManagement = lazy(() => import('../pages/admin/face/FaceRegistrationManagement'));
const AccountManagement = lazy(() => import('../pages/admin/accounts/AccountManagement'));
const FacultyManagement = lazy(() => import('../pages/admin/faculties/FacultyManagement'));
const MajorManagement = lazy(() => import('../pages/admin/majors/MajorManagement'));
const CohortManagement = lazy(() => import('../pages/admin/cohorts/CohortManagement'));
const ClassManagement = lazy(() => import('../pages/admin/classes/ClassManagement'));
const FacultyCurriculumManager = lazy(() => import('../pages/faculty/FacultyCurriculumManager'));
const FacultyWarningsManager = lazy(() => import('../pages/faculty/FacultyWarningsManager'));
const SubjectManagement = lazy(() => import('../pages/admin/subjects/SubjectManagement'));
const SemesterManagement = lazy(() => import('../pages/admin/semesters/SemesterManagement'));
const TuitionManagement = lazy(() => import('../pages/admin/tuition/TuitionManagement'));
const CourseManagement = lazy(() => import('../pages/admin/courses/CourseManagement'));
const ScheduleManagement = lazy(() => import('../pages/admin/schedules/ScheduleManagement'));
const ExamManagement = lazy(() => import('../pages/admin/exams/ExamManagement'));
const AdminGradeManagement = lazy(() => import('../pages/admin/grades/AdminGradeManagement'));
const LocationSettings = lazy(() => import('../pages/admin/settings/LocationSettings'));
const NotificationManagement = lazy(() => import('../pages/admin/notifications/NotificationManagement'));
const NotificationsPage = lazy(() => import('../pages/common/NotificationsPage'));
const ProfilePage = lazy(() => import('../pages/common/ProfilePage'));
const AccountSettingsPage = lazy(() => import('../pages/common/AccountSettingsPage'));
const MarketingDashboard = lazy(() => import('../pages/admin/marketing/MarketingDashboard'));
const TestimonialsManagement = lazy(() => import('../pages/admin/marketing/TestimonialsManagement'));
const ConsultationLeadsManagement = lazy(() => import('../pages/admin/marketing/ConsultationLeadsManagement'));
const AdminRagManagement = lazy(() => import('../pages/admin/rag/AdminRagManagement'));

export const adminRoutes = (
  <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
    <Route path="/admin" element={<AdminLayout />}>
      <Route index element={<AdminDashboard />} />
      <Route path="students" element={<StudentManagement />} />
      <Route path="teachers" element={<TeacherManagement />} />
      <Route path="faculty-managers" element={<FacultyManagerManagement />} />
      <Route path="face-registration" element={<FaceRegistrationManagement />} />
      <Route path="accounts" element={<AccountManagement />} />
      <Route path="users" element={<Navigate to="/admin/students" replace />} />

      <Route path="faculties" element={<FacultyManagement />} />
      <Route path="majors" element={<MajorManagement />} />
      <Route path="cohorts" element={<CohortManagement />} />
      <Route path="classes" element={<ClassManagement />} />
      <Route path="curriculums" element={<FacultyCurriculumManager />} />
      <Route path="academic-warnings" element={<FacultyWarningsManager />} />
      <Route path="subjects" element={<SubjectManagement />} />
      <Route path="semesters" element={<SemesterManagement />} />
      <Route path="academic" element={<Navigate to="/admin/faculties" replace />} />

      {/* Học phí & Công nợ */}
      <Route path="tuition" element={<TuitionManagement />} />

      {/* Lịch trình & Ca thi */}
      <Route path="courses" element={<CourseManagement />} />
      <Route path="schedules" element={<ScheduleManagement />} />
      <Route path="exams" element={<ExamManagement />} />
      <Route path="grades" element={<AdminGradeManagement />} />
      <Route path="location-settings" element={<LocationSettings />} />
      <Route path="notifications" element={<NotificationManagement />} />
      <Route path="notifications-inbox" element={<NotificationsPage />} />
      <Route path="rag-ai" element={<AdminRagManagement />} />

      {/* Truyền thông & Marketing */}
      <Route path="marketing" element={<MarketingDashboard />} />
      <Route path="marketing/testimonials" element={<TestimonialsManagement />} />
      <Route path="marketing/consultations" element={<ConsultationLeadsManagement />} />

      {/* Trang cá nhân & Cài đặt */}
      <Route path="profile" element={<ProfilePage />} />
      <Route path="settings" element={<AccountSettingsPage />} />
    </Route>
  </Route>
);

