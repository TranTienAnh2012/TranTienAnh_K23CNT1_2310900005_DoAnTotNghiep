const express = require('express');
const router = express.Router();
const scheduleController = require('../../controllers/teacher/scheduleController');
const attendanceController = require('../../controllers/teacher/attendanceController');
const examController = require('../../controllers/teacher/examController');
const upload = require('../../middlewares/uploadMiddleware');

// 1. Hồ sơ cá nhân (Đăng ký khuôn mặt Face AI chỉ do Quản trị viên thực hiện)
router.get('/profile', scheduleController.getMyProfile);
router.post('/register-face', (req, res) => {
  return res.status(403).json({
    success: false,
    code: 'ADMIN_ONLY_FACE_REGISTRATION',
    message: 'Chỉ Quản trị viên (Admin / Phòng Đào tạo) mới có quyền đăng ký hoặc cập nhật dữ liệu khuôn mặt Face AI. Giảng viên vui lòng liên hệ Quản trị viên.'
  });
});
router.post('/detect-pose', upload.single('frame'), scheduleController.detectPose);


// 2. Lịch dạy & Lớp học phần phân công (theo Khoa của Giảng viên)
router.get('/courses', scheduleController.getMyCourses);
router.get('/schedule', scheduleController.getMySchedule);
router.get('/students', scheduleController.getFacultyStudents);
router.get('/faculty-students', scheduleController.getFacultyStudents);

// 3. Điểm danh buổi học, Face AI Check-in / Check-out & Manual Override
router.get('/gps-config', attendanceController.getGpsConfig);
router.get('/sessions/:sessionId/attendance', attendanceController.getSessionAttendance);
router.post('/sessions/:sessionId/attendance/override', attendanceController.manualOverride);
router.post('/sessions/:sessionId/teacher-checkin', upload.single('frame'), attendanceController.teacherCheckin);
router.post('/sessions/:sessionId/teacher-fallback-checkin', upload.single('evidence_image'), attendanceController.teacherFallbackCheckin);
router.post('/sessions/:sessionId/student-face-checkin', upload.single('frame'), attendanceController.studentAssistedCheckin);
router.post('/sessions/:sessionId/request-reopen', attendanceController.requestReopenSession);
router.get('/attendance/fallback-requests', attendanceController.getFallbackRequests);
router.post('/attendance/fallback-requests/:requestId/review', attendanceController.reviewFallbackRequest);

// 4. Giám sát ca thi & Mở/Đóng cổng phòng thi
router.get('/exams', examController.getExamList);
router.get('/exams/:examId/supervision', examController.getExamSupervision);
router.patch('/exams/:examId/toggle-active', examController.toggleExamGate);
router.patch('/exams/:examId/candidates/status', examController.updateCandidateStatus);

// 5. Quản lý & Nhập điểm học phần
const gradeController = require('../../controllers/teacher/gradeController');
router.get('/grades/courses', gradeController.getMyCourses);
router.get('/grades/courses/:id', gradeController.getCourseGradeDetails);
router.post('/grades/courses/:id/auto-attendance', gradeController.autoCalculateAttendance);
router.post('/grades/courses/:id/save', gradeController.saveGrades);
router.post('/grades/courses/:id/submit', gradeController.submitGrades);

// 6. Học trực tuyến (E-Learning) & Bài tập / Kiểm tra AI Proctoring (Polyglot MySQL + MongoDB)
const multer = require('multer');
const questionFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});
const onlineLearningController = require('../../controllers/common/onlineLearningController');
router.post('/online/questions/parse', questionFileUpload.single('file'), onlineLearningController.teacherParseQuestions);
router.get('/online/questions/template', onlineLearningController.teacherDownloadQuestionTemplate);
router.get('/online/assignments', onlineLearningController.teacherGetAssignments);
router.post('/online/assignments', onlineLearningController.teacherCreateAssignment);
router.get('/online/assignments/:id', onlineLearningController.teacherGetAssignmentDetail);
router.put('/online/assignments/:id', onlineLearningController.teacherUpdateAssignment);
router.delete('/online/assignments/:id', onlineLearningController.teacherDeleteAssignment);
router.get('/online/assignments/:id/submissions', onlineLearningController.teacherGetSubmissions);
router.post('/online/assignments/:id/sync-grades', onlineLearningController.teacherSyncGrades);
router.get('/online/attempts/:attemptId/review', onlineLearningController.teacherReviewAttempt);
router.put('/online/attempts/:attemptId/grade', onlineLearningController.teacherGradeAttempt);

router.get('/online/lessons', onlineLearningController.teacherGetLessons);
router.post('/online/lessons', onlineLearningController.teacherCreateLesson);
router.put('/online/lessons/:lessonId', onlineLearningController.teacherUpdateLesson);
router.delete('/online/lessons/:lessonId', onlineLearningController.teacherDeleteLesson);
router.get('/online/lessons/:lessonId/progress', onlineLearningController.teacherGetLessonProgress);

module.exports = router;
