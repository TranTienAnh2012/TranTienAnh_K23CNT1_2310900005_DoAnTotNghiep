import api from './api';

export const adminService = {
  getStats: () => api.get('/admin/dashboard/stats'),

  // Users & Roles
  getUsers: () => api.get('/admin/users'),
  provisionUser: (data) => api.post('/admin/users/provision', data),
  bulkProvisionUsers: (data) => api.post('/admin/users/bulk-provision', data),
  toggleUserActive: (id) => api.patch(`/admin/users/${id}/toggle-active`),
  resetUserPassword: (id, data) => api.patch(`/admin/users/${id}/reset-password`, data),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),

  getTeachers: () => api.get('/admin/teachers'),
  createTeacher: (data) => api.post('/admin/teachers', data),
  updateTeacher: (id, data) => api.put(`/admin/teachers/${id}`, data),
  deleteTeacher: (id) => api.delete(`/admin/teachers/${id}`),
  registerTeacherFace: (id, formData) =>
    api.post(`/admin/teachers/${id}/register-face`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
  deleteTeacherFace: (id) => api.delete(`/admin/teachers/${id}/face`),

  getStudents: () => api.get('/admin/students'),
  createStudent: (data) => api.post('/admin/students', data),
  updateStudent: (id, data) => api.put(`/admin/students/${id}`, data),
  deleteStudent: (id) => api.delete(`/admin/students/${id}`),
  registerStudentFace: (id, formData) =>
    api.post(`/admin/students/${id}/register-face`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
  deleteStudentFace: (id) => api.delete(`/admin/students/${id}/face`),
  checkDuplicateFace: (formData) =>
    api.post('/admin/face/check-duplicate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),

  // Academic
  getFaculties: () => api.get('/admin/faculties'),
  createFaculty: (data) => api.post('/admin/faculties', data),
  updateFaculty: (id, data) => api.put(`/admin/faculties/${id}`, data),
  deleteFaculty: (id) => api.delete(`/admin/faculties/${id}`),

  // Majors (Ngành đào tạo)
  getMajors: (params) => api.get('/admin/majors', { params }),
  createMajor: (data) => api.post('/admin/majors', data),
  updateMajor: (id, data) => api.put(`/admin/majors/${id}`, data),
  deleteMajor: (id) => api.delete(`/admin/majors/${id}`),

  getCohorts: () => api.get('/admin/cohorts'),
  createCohort: (data) => api.post('/admin/cohorts', data),
  updateCohort: (id, data) => api.put(`/admin/cohorts/${id}`, data),
  deleteCohort: (id) => api.delete(`/admin/cohorts/${id}`),
  getCohortClasses: (id) => api.get(`/admin/cohorts/${id}/classes`),
  getClasses: (params) => api.get('/admin/classes', { params }),
  createClass: (data) => api.post('/admin/classes', data),
  updateClass: (id, data) => api.put(`/admin/classes/${id}`, data),
  deleteClass: (id) => api.delete(`/admin/classes/${id}`),
  getClassStudents: (classId) => api.get(`/admin/classes/${classId}/students`),
  getClassCurriculumPlan: (classId, params) => api.get(`/admin/classes/${classId}/curriculum-plan`, { params }),

  getSubjects: (params) => api.get('/admin/subjects', { params }),
  createSubject: (data) => api.post('/admin/subjects', data),
  updateSubject: (id, data) => api.put(`/admin/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/admin/subjects/${id}`),

  getSemesters: () => api.get('/admin/semesters'),
  createSemester: (data) => api.post('/admin/semesters', data),
  generateAcademicYearSemesters: (data) => api.post('/admin/semesters/generate-year', data),
  updateSemester: (id, data) => api.put(`/admin/semesters/${id}`, data),
  setActiveSemester: (id) => api.patch(`/admin/semesters/${id}/set-active`),
  deleteSemester: (id) => api.delete(`/admin/semesters/${id}`),

  // Courses & Sessions
  getCourses: (params) => api.get('/admin/courses', { params }),
  createCourse: (data) => api.post('/admin/courses', data),
  openCoursesFromPlan: (data) => api.post('/admin/courses/open-from-plan', data),
  updateCourse: (id, data) => api.put(`/admin/courses/${id}`, data),
  deleteCourse: (id) => api.delete(`/admin/courses/${id}`),
  getSessions: (courseId) => api.get(`/admin/courses/${courseId}/sessions`),
  getAllSessions: (params) => api.get('/admin/sessions', { params }),
  createSession: (data) => api.post('/admin/sessions', data),
  updateSession: (id, data) => api.put(`/admin/sessions/${id}`, data),
  deleteSession: (id) => api.delete(`/admin/sessions/${id}`),
  toggleSessionActive: (id) => api.patch(`/admin/sessions/${id}/toggle-active`),
  getReopenRequests: () => api.get('/admin/sessions/reopen-requests'),
  approveReopenSession: (id, data) => api.post(`/admin/sessions/${id}/approve-reopen`, data),
  rejectReopenSession: (id, data) => api.post(`/admin/sessions/${id}/reject-reopen`, data),
  getFallbackAttendanceRequests: (params) => api.get('/admin/attendance/fallback-requests', { params }),
  reviewFallbackAttendanceRequest: (requestId, data) =>
    api.post(`/admin/attendance/fallback-requests/${requestId}/review`, data),
  getCourseStudents: (courseId) => api.get(`/admin/courses/${courseId}/students`),
  enrollStudentToCourse: (courseId, data) => api.post(`/admin/courses/${courseId}/students`, data),
  removeStudentFromCourse: (courseId, studentId) => api.delete(`/admin/courses/${courseId}/students/${studentId}`),
  toggleCourseStudentEligibility: (courseId, studentId, data) => api.patch(`/admin/courses/${courseId}/students/${studentId}/eligibility`, data),

  // Exams
  getExams: () => api.get('/admin/exams'),
  getExamSubjectReadiness: (params) => api.get('/admin/exams/subject-readiness', { params }),
  createExam: (data) => api.post('/admin/exams', data),
  updateExam: (id, data) => api.put(`/admin/exams/${id}`, data),
  rescheduleExam: (id, data) => api.post(`/admin/exams/${id}/reschedule`, data),
  bulkRescheduleExams: (data) => api.post('/admin/exams/bulk-reschedule', data),
  getExamRescheduleHistory: (id) => api.get(`/admin/exams/${id}/reschedule-history`),
  deleteExam: (id) => api.delete(`/admin/exams/${id}`),
  getExamCandidates: (examId) => api.get(`/admin/exams/${examId}/candidates`),
  assignCandidate: (examId, data) => api.post(`/admin/exams/${examId}/candidates`, data),
  toggleExamActive: (id) => api.patch(`/admin/exams/${id}/toggle-active`),

  // Quản lý Cán bộ Khoa (quan_ly_khoa)
  getFacultyManagers: (params) => api.get('/admin/faculty-managers', { params }),
  createFacultyManager: (data) => api.post('/admin/faculty-managers', data),
  updateFacultyManager: (id, data) => api.put(`/admin/faculty-managers/${id}`, data),
  deleteFacultyManager: (id) => api.delete(`/admin/faculty-managers/${id}`),

  // Quản lý Học phí & Công nợ (Kế toán / Admin)
  getAllTuition: (params) => api.get('/admin/tuition', { params }),
  getFacultyTuitionRates: () => api.get('/admin/tuition/faculty-rates'),
  updateFacultyTuitionRates: (id, data) => api.put(`/admin/tuition/faculty-rates/${id}`, data),
  applyFacultyTuitionRate: (data) => api.post('/admin/tuition/apply-rate', data),
  createTuition: (data) => api.post('/admin/tuition', data),
  updateTuition: (id, data) => api.put(`/admin/tuition/${id}`, data),
  confirmTuition: (id, data) => api.put(`/admin/tuition/${id}/confirm`, data),
  deleteTuition: (id) => api.delete(`/admin/tuition/${id}`),

  // Cấu hình Vị trí GPS & Quản lý nhiều Địa điểm
  getLocationSettings: () => api.get('/admin/location-settings'),
  updateLocationSettings: (data) => api.put('/admin/location-settings', data),
  reverseGeocodeLocation: (lat, lng) =>
    api.get('/admin/locations/reverse-geocode', { params: { lat, lng } }),
  getSavedLocations: () => api.get('/admin/locations'),
  createSavedLocation: (data) => api.post('/admin/locations', data),
  updateSavedLocation: (id, data) => api.put(`/admin/locations/${id}`, data),
  activateSavedLocation: (id) => api.patch(`/admin/locations/${id}/activate`),
  deleteSavedLocation: (id) => api.delete(`/admin/locations/${id}`),

  // Quản lý Truyền thông & Marketing
  getMarketingStats: () => api.get('/admin/marketing/stats'),
  getTestimonials: () => api.get('/admin/marketing/testimonials'),
  createTestimonial: (data) =>
    api.post(
      '/admin/marketing/testimonials',
      data,
      data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    ),
  updateTestimonial: (id, data) =>
    api.put(
      `/admin/marketing/testimonials/${id}`,
      data,
      data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    ),
  toggleTestimonial: (id) => api.patch(`/admin/marketing/testimonials/${id}/toggle`),
  deleteTestimonial: (id) => api.delete(`/admin/marketing/testimonials/${id}`),
  getLeads: (params) => api.get('/admin/marketing/leads', { params }),
  createLead: (data) => api.post('/admin/marketing/leads', data),
  updateLead: (id, data) => api.put(`/admin/marketing/leads/${id}`, data),
  deleteLead: (id) => api.delete(`/admin/marketing/leads/${id}`),

  // Public Marketing APIs (Trang chủ & Form tuyển sinh)
  getPublicTestimonials: () => api.get('/public/testimonials'),
  getPublicFaculties: () => api.get('/public/faculties'),
  submitConsultation: (data) => api.post('/public/consultations', data),

  // Quản lý Bảng điểm & Khóa sổ (Phòng Đào Tạo)
  getAllGradeCourses: (params) => api.get('/admin/grades/courses', { params }),
  updateCourseWeights: (courseId, data) => api.put(`/admin/grades/courses/${courseId}/weights`, data),
  publishCourseGrades: (courseId) => api.post(`/admin/grades/courses/${courseId}/publish`),
  lockCourseGrades: (courseId) => api.post(`/admin/grades/courses/${courseId}/lock`),
  calculateGpaCpaSummary: (data) => api.post('/admin/grades/gpa-summary/calculate', data)
};

