const express = require('express');
const router = express.Router();
const scheduleController = require('../../controllers/teacher/scheduleController');
const attendanceController = require('../../controllers/teacher/attendanceController');
const examController = require('../../controllers/teacher/examController');
const upload = require('../../middlewares/uploadMiddleware');

// 1. Hồ sơ cá nhân & Đăng ký khuôn mặt giảng viên
router.get('/profile', scheduleController.getMyProfile);
router.post('/register-face', upload.single('avatar'), scheduleController.registerFace);
router.post('/detect-pose', upload.single('frame'), scheduleController.detectPose);


// 2. Lịch dạy & Lớp học phần phân công (theo Khoa của Giảng viên)
router.get('/courses', scheduleController.getMyCourses);
router.get('/schedule', scheduleController.getMySchedule);
router.get('/students', scheduleController.getFacultyStudents);
router.get('/faculty-students', scheduleController.getFacultyStudents);

// 3. Điểm danh buổi học, Face AI Check-in / Check-out & Manual Override
router.get('/sessions/:sessionId/attendance', attendanceController.getSessionAttendance);
router.post('/sessions/:sessionId/attendance/override', attendanceController.manualOverride);
router.post('/sessions/:sessionId/teacher-checkin', upload.single('frame'), attendanceController.teacherCheckin);
router.post('/sessions/:sessionId/student-face-checkin', upload.single('frame'), attendanceController.studentAssistedCheckin);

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

module.exports = router;
