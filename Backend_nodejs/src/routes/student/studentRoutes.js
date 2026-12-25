const express = require('express');
const router = express.Router();
const profileController = require('../../controllers/student/profileController');
const attendanceController = require('../../controllers/student/attendanceController');
const examController = require('../../controllers/student/examController');
const resumeController = require('../../controllers/student/resumeController');
const academicController = require('../../controllers/student/academicController');
const upload = require('../../middlewares/uploadMiddleware');

// 1. Hồ sơ cá nhân cơ bản (Đăng ký khuôn mặt Face AI chỉ do Quản trị viên thực hiện)
router.get('/profile', profileController.getMyProfile);
router.post('/register-face', (req, res) => {
  return res.status(403).json({
    success: false,
    code: 'ADMIN_ONLY_FACE_REGISTRATION',
    message: 'Chỉ Quản trị viên (Admin / Phòng Đào tạo) mới có quyền đăng ký hoặc cập nhật dữ liệu khuôn mặt Face AI. Sinh viên vui lòng liên hệ Quản trị viên.'
  });
});

// 2. Sơ yếu lý lịch sinh viên chuyên sâu (Cập nhật hồ sơ, gia đình, tuyển sinh)
router.get('/resume', resumeController.getFullResume);
router.put('/resume/personal', resumeController.updatePersonalInfo);
router.post('/resume/family', resumeController.addFamilyMember);
router.put('/resume/family/:id', resumeController.updateFamilyMember);
router.delete('/resume/family/:id', resumeController.deleteFamilyMember);
router.put('/resume/admission', resumeController.updateAdmissionInfo);

const scheduleController = require('../../controllers/student/scheduleController');

// 3. Nghiệp vụ Đào tạo & Học tập
router.get('/curriculum', academicController.getCurriculum);
router.get('/grades', academicController.getGrades);
router.get('/academic-warnings', academicController.getAcademicWarnings);
router.get('/tuition', academicController.getTuition);
router.get('/conduct-scores', academicController.getConductScores);
router.post('/conduct-scores/self-evaluate', academicController.selfEvaluateConduct);
router.get('/rewards-disciplines', academicController.getRewardsAndDisciplines);
router.get('/feedback', academicController.getFeedbackHistory);
router.post('/feedback', academicController.submitFeedback);

// 3.1. Lịch học & Thời khóa biểu (Cá nhân hoặc băm nhỏ theo Khoa -> Lớp)
router.get('/schedule', scheduleController.getStudentSchedule);
router.get('/schedule/session/:sessionId/students', scheduleController.getSessionStudentDetails);

// 4. Điểm danh buổi học (Face AI + GPS & Dự phòng sự cố Camera)
router.get('/attendance/gps-config', attendanceController.getGpsConfig);
router.get('/attendance/today', attendanceController.getTodaySessions);
router.get('/attendance/history', attendanceController.getAttendanceHistory);
router.get('/attendance/fallback-requests', attendanceController.getMyFallbackRequests);
router.post('/attendance/checkin', upload.single('captured_image'), attendanceController.checkinSession);
router.post('/attendance/fallback-checkin', upload.single('evidence_image'), attendanceController.fallbackCheckinSession);

// 5. Check-in ca thi (Face AI + GPS)
router.get('/exams/my-exams', examController.getMyExams);
router.post('/exams/checkin', upload.single('captured_image'), examController.checkinExam);

// 6. Học trực tuyến (E-Learning) & Làm bài Kiểm tra AI Proctoring (Không yêu cầu GPS — chỉ Face AI + Proctoring)
const multer = require('multer');
const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});
const onlineLearningController = require('../../controllers/common/onlineLearningController');

router.post('/online/detect-pose', memoryUpload.single('frame'), onlineLearningController.studentDetectPose);
router.get('/online/assignments', onlineLearningController.studentGetAssignments);
router.post('/online/assignments/:id/start', memoryUpload.single('frame'), onlineLearningController.studentStartAttempt);
router.put('/online/attempts/:attemptId/draft', onlineLearningController.studentSaveDraft);
router.post('/online/attempts/:attemptId/proctor-event', memoryUpload.single('evidence'), onlineLearningController.studentLogProctorEvent);
router.post('/online/attempts/:attemptId/verify-identity', memoryUpload.single('frame'), onlineLearningController.studentVerifyIdentityMidExam);
router.post('/online/attempts/:attemptId/submit', onlineLearningController.studentSubmitAttempt);
router.get('/online/attempts/:attemptId/result', onlineLearningController.studentGetAttemptResult);

router.get('/online/lessons', onlineLearningController.studentGetLessons);
router.post('/online/lessons/:lessonId/verify-presence', memoryUpload.single('frame'), onlineLearningController.studentVerifyLessonPresence);
router.post('/online/lessons/:lessonId/heartbeat', onlineLearningController.studentLessonHeartbeat);

module.exports = router;
