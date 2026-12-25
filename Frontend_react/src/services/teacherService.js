import api from './api';

export const teacherService = {
  getMyProfile: () => api.get('/teacher/profile'),
  registerFace: (formData) => {
    return api.post('/teacher/register-face', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  checkDuplicateFace: (formData) => {
    return api.post('/admin/face/check-duplicate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  detectPose: (formData) => {
    return api.post('/teacher/detect-pose', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getMyCourses: () => api.get('/teacher/courses'),
  getMySchedule: (params) => api.get('/teacher/schedule', { params }),
  getFacultyStudents: (params) => api.get('/teacher/students', { params }),
  getGpsConfig: () => api.get('/teacher/gps-config'),
  getSessionAttendance: (sessionId) => api.get(`/teacher/sessions/${sessionId}/attendance`),
  manualOverride: (sessionId, data) => api.post(`/teacher/sessions/${sessionId}/attendance/override`, data),
  teacherCheckin: (sessionId, formData) => {
    return api.post(`/teacher/sessions/${sessionId}/teacher-checkin`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  teacherFallbackCheckin: (sessionId, formData) => {
    return api.post(`/teacher/sessions/${sessionId}/teacher-fallback-checkin`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  studentFaceCheckin: (sessionId, formData) => {
    return api.post(`/teacher/sessions/${sessionId}/student-face-checkin`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  requestReopenSession: (sessionId, data) => api.post(`/teacher/sessions/${sessionId}/request-reopen`, data),
  getFallbackRequests: (params) => api.get('/teacher/attendance/fallback-requests', { params }),
  reviewFallbackRequest: (requestId, data) => api.post(`/teacher/attendance/fallback-requests/${requestId}/review`, data),
  getExams: () => api.get('/teacher/exams'),
  getExamSupervision: (examId) => api.get(`/teacher/exams/${examId}/supervision`),
  toggleExamGate: (examId) => api.patch(`/teacher/exams/${examId}/toggle-active`),
  updateCandidateStatus: (examId, data) => api.patch(`/teacher/exams/${examId}/candidates/status`, data),

  // Quản lý nhập điểm học phần
  getGradeCourses: () => api.get('/teacher/grades/courses'),
  getCourseGradeDetails: (courseId) => api.get(`/teacher/grades/courses/${courseId}`),
  autoCalculateAttendance: (courseId) => api.post(`/teacher/grades/courses/${courseId}/auto-attendance`),
  saveGrades: (courseId, grades) => api.post(`/teacher/grades/courses/${courseId}/save`, { grades }),
  submitGrades: (courseId, grades) => api.post(`/teacher/grades/courses/${courseId}/submit`, { grades }),

  // Học trực tuyến (E-Learning) & Bài tập / Kiểm tra AI Proctoring
  parseOnlineQuestions: (formData) => {
    return api.post('/teacher/online/questions/parse', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000
    });
  },
  downloadQuestionTemplate: () => {
    return api.get('/teacher/online/questions/template', {
      responseType: 'blob'
    });
  },
  getOnlineAssignments: (params) => api.get('/teacher/online/assignments', { params }),
  getOnlineAssignmentDetail: (id) => api.get(`/teacher/online/assignments/${id}`),
  createOnlineAssignment: (data) => api.post('/teacher/online/assignments', data),
  updateOnlineAssignment: (id, data) => api.put(`/teacher/online/assignments/${id}`, data),
  deleteOnlineAssignment: (id) => api.delete(`/teacher/online/assignments/${id}`),
  getAssignmentSubmissions: (id) => api.get(`/teacher/online/assignments/${id}/submissions`),
  syncAssignmentGrades: (id) => api.post(`/teacher/online/assignments/${id}/sync-grades`),
  reviewStudentAttempt: (attemptId) => api.get(`/teacher/online/attempts/${attemptId}/review`),
  gradeStudentAttempt: (attemptId, data) => api.put(`/teacher/online/attempts/${attemptId}/grade`, data),

  getOnlineLessons: (params) => api.get('/teacher/online/lessons', { params }),
  createOnlineLesson: (data) => api.post('/teacher/online/lessons', data),
  updateOnlineLesson: (lessonId, data) => api.put(`/teacher/online/lessons/${lessonId}`, data),
  deleteOnlineLesson: (lessonId) => api.delete(`/teacher/online/lessons/${lessonId}`),
  getOnlineLessonProgress: (lessonId) => api.get(`/teacher/online/lessons/${lessonId}/progress`)
};
