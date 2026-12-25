import api from './api';

export const studentService = {
  // 1. Hồ sơ cá nhân cơ bản & Khuôn mặt
  getMyProfile: () => api.get('/student/profile'),

  registerFace: (formData) => {
    return api.post('/student/register-face', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  // 2. Sơ yếu lý lịch chuyên sâu (UniSoft / Edusoft)
  getResume: () => api.get('/student/resume'),
  updatePersonalInfo: (data) => api.put('/student/resume/personal', data),
  addFamilyMember: (data) => api.post('/student/resume/family', data),
  updateFamilyMember: (id, data) => api.put(`/student/resume/family/${id}`, data),
  deleteFamilyMember: (id) => api.delete(`/student/resume/family/${id}`),
  updateAdmissionInfo: (data) => api.put('/student/resume/admission', data),

  // 3. Khung Chương trình đào tạo (CTĐT)
  getCurriculum: () => api.get('/student/curriculum'),

  // 4. Bảng điểm học tập & Cảnh báo học vụ
  getGrades: (params) => api.get('/student/grades', { params }),
  getAcademicWarnings: () => api.get('/student/academic-warnings'),

  // 5. Học phí & Công nợ
  getTuition: () => api.get('/student/tuition'),

  // 6. Điểm rèn luyện & Khen thưởng
  getConductScores: () => api.get('/student/conduct-scores'),
  selfEvaluateConduct: (data) => api.post('/student/conduct-scores/self-evaluate', data),
  getRewardsDisciplines: () => api.get('/student/rewards-disciplines'),

  // 7. Ý kiến & Khiếu nại
  getFeedbacks: () => api.get('/student/feedback'),
  submitFeedback: (data) => api.post('/student/feedback', data),

  // 8. Điểm danh buổi học (Face AI + GPS)
  getGpsConfig: () => api.get('/student/attendance/gps-config'),
  getTodaySessions: (params) => api.get('/student/attendance/today', { params }),
  getAttendanceHistory: () => api.get('/student/attendance/history'),

  checkinSession: (formData) => {
    return api.post('/student/attendance/checkin', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  fallbackCheckinSession: (formData) => {
    return api.post('/student/attendance/fallback-checkin', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getMyFallbackRequests: (params) => api.get('/student/attendance/fallback-requests', { params }),

  // 8.1. Lịch học & Thời khóa biểu (Cá nhân hoặc băm nhỏ theo Khoa -> Lớp)
  getSchedule: (params) => api.get('/student/schedule', { params }),
  getSessionStudentDetails: (sessionId) => api.get(`/student/schedule/session/${sessionId}/students`),

  // 9. Ca thi
  getMyExams: () => api.get('/student/exams/my-exams'),

  checkinExam: (formData) => {
    return api.post('/student/exams/checkin', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  // 10. Học trực tuyến (E-Learning) & Bài tập / Kiểm tra AI Proctoring
  detectOnlinePose: (formData) => {
    return api.post('/student/online/detect-pose', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getOnlineAssignments: () => api.get('/student/online/assignments'),
  startOnlineAttempt: (assignmentId, formData) => {
    return api.post(`/student/online/assignments/${assignmentId}/start`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  saveAttemptDraft: (attemptId, answers) => api.put(`/student/online/attempts/${attemptId}/draft`, { answers }),
  logProctorEvent: (attemptId, formData) => {
    return api.post(`/student/online/attempts/${attemptId}/proctor-event`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  verifyAttemptIdentity: (attemptId, formData) => {
    return api.post(`/student/online/attempts/${attemptId}/verify-identity`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  submitOnlineAttempt: (attemptId, answers) => api.post(`/student/online/attempts/${attemptId}/submit`, { answers }),
  getOnlineAttemptResult: (attemptId) => api.get(`/student/online/attempts/${attemptId}/result`),

  getOnlineLessons: () => api.get('/student/online/lessons'),
  verifyLessonPresence: (lessonId, formData) => {
    return api.post(`/student/online/lessons/${lessonId}/verify-presence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  sendLessonHeartbeat: (lessonId, delta_seconds = 30) =>
    api.post(`/student/online/lessons/${lessonId}/heartbeat`, { delta_seconds })
};
