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
  getMySchedule: () => api.get('/teacher/schedule'),
  getFacultyStudents: (params) => api.get('/teacher/students', { params }),
  getSessionAttendance: (sessionId) => api.get(`/teacher/sessions/${sessionId}/attendance`),
  manualOverride: (sessionId, data) => api.post(`/teacher/sessions/${sessionId}/attendance/override`, data),
  teacherCheckin: (sessionId, formData) => {
    return api.post(`/teacher/sessions/${sessionId}/teacher-checkin`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  studentFaceCheckin: (sessionId, formData) => {
    return api.post(`/teacher/sessions/${sessionId}/student-face-checkin`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getExams: () => api.get('/teacher/exams'),
  getExamSupervision: (examId) => api.get(`/teacher/exams/${examId}/supervision`),
  toggleExamGate: (examId) => api.patch(`/teacher/exams/${examId}/toggle-active`),
  updateCandidateStatus: (examId, data) => api.patch(`/teacher/exams/${examId}/candidates/status`, data),

  // Quản lý nhập điểm học phần
  getGradeCourses: () => api.get('/teacher/grades/courses'),
  getCourseGradeDetails: (courseId) => api.get(`/teacher/grades/courses/${courseId}`),
  autoCalculateAttendance: (courseId) => api.post(`/teacher/grades/courses/${courseId}/auto-attendance`),
  saveGrades: (courseId, grades) => api.post(`/teacher/grades/courses/${courseId}/save`, { grades }),
  submitGrades: (courseId, grades) => api.post(`/teacher/grades/courses/${courseId}/submit`, { grades })
};
