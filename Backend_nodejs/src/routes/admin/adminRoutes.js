const express = require('express');
const router = express.Router();
const userController = require('../../controllers/admin/userController');
const academicController = require('../../controllers/admin/academicController');
const courseController = require('../../controllers/admin/courseController');
const examController = require('../../controllers/admin/examController');
const facultyOperationsController = require('../../controllers/admin/facultyOperationsController');
const upload = require('../../middlewares/uploadMiddleware');

// 1. Thống kê Dashboard
router.get('/dashboard/stats', userController.getDashboardStats);

// 2. Quản lý Tài khoản (Users)
router.get('/users', userController.getAllUsers);
router.post('/users/provision', userController.provisionAccount);
router.post('/users/bulk-provision', userController.bulkProvisionAccounts);
router.patch('/users/:id/toggle-active', userController.toggleUserActive);
router.patch('/users/:id/reset-password', userController.resetPassword);
router.put('/users/:id', userController.updateUser);
router.delete('/users/:id', userController.deleteUser);

// 3. Quản lý Giảng viên & Face AI
router.get('/teachers', userController.getAllTeachers);
router.post('/teachers', userController.createTeacher);
router.put('/teachers/:id', userController.updateTeacher);
router.delete('/teachers/:id', userController.deleteTeacher);
router.post('/teachers/:id/register-face', upload.single('avatar'), userController.registerTeacherFace);
router.delete('/teachers/:id/face', userController.deleteTeacherFace);

// 4. Quản lý Sinh viên & Face AI
router.post('/face/check-duplicate', upload.single('avatar'), userController.checkDuplicateFace);
router.get('/students', userController.getAllStudents);
router.post('/students', userController.createStudent);
router.put('/students/:id', userController.updateStudent);
router.delete('/students/:id', userController.deleteStudent);
router.post('/students/:id/register-face', upload.single('avatar'), userController.registerStudentFace);
router.delete('/students/:id/face', userController.deleteStudentFace);

// 5. Quản lý Khoa
router.get('/faculties', academicController.getFaculties);
router.post('/faculties', academicController.createFaculty);
router.put('/faculties/:id', academicController.updateFaculty);
router.delete('/faculties/:id', academicController.deleteFaculty);

// 5.1 Quản lý Ngành đào tạo (nganh_hoc)
router.get('/majors', academicController.getMajors);
router.post('/majors', academicController.createMajor);
router.put('/majors/:id', academicController.updateMajor);
router.delete('/majors/:id', academicController.deleteMajor);

// 6. Quản lý Khóa đào tạo & Lớp sinh hoạt
router.get('/cohorts', academicController.getCohorts);
router.post('/cohorts', academicController.createCohort);
router.put('/cohorts/:id', academicController.updateCohort);
router.delete('/cohorts/:id', academicController.deleteCohort);
router.get('/cohorts/:id/classes', academicController.getCohortClasses);
router.get('/classes', academicController.getClasses);
router.post('/classes', academicController.createClass);
router.put('/classes/:id', academicController.updateClass);
router.delete('/classes/:id', academicController.deleteClass);
router.get('/classes/:classId/students', academicController.getClassStudents);
router.get('/classes/:classId/curriculum-plan', academicController.getClassCurriculumPlan);

// 7. Quản lý Môn học
router.get('/subjects', academicController.getSubjects);
router.post('/subjects', academicController.createSubject);
router.put('/subjects/:id', academicController.updateSubject);
router.delete('/subjects/:id', academicController.deleteSubject);

// 8. Quản lý Học kỳ
router.get('/semesters', academicController.getSemesters);
router.post('/semesters', academicController.createSemester);
router.post('/semesters/generate-year', academicController.generateAcademicYearSemesters);
router.put('/semesters/:id', academicController.updateSemester);
router.patch('/semesters/:id/set-active', academicController.setActiveSemester);
router.delete('/semesters/:id', academicController.deleteSemester);

// 9. Quản lý Lớp học phần & Buổi học
router.get('/courses', courseController.getAllCourses);
router.post('/courses', courseController.createCourse);
router.post('/courses/open-from-plan', courseController.openCoursesFromPlan);
router.put('/courses/:id', courseController.updateCourse);
router.delete('/courses/:id', courseController.deleteCourse);
router.get('/courses/:courseId/sessions', courseController.getSessionsByCourse);
router.get('/sessions', courseController.getAllSessions);
router.get('/sessions/reopen-requests', courseController.getReopenRequests);
router.post('/sessions', courseController.createSession);
router.put('/sessions/:id', courseController.updateSession);
router.delete('/sessions/:id', courseController.deleteSession);
router.patch('/sessions/:id/toggle-active', courseController.toggleSessionActive);
router.post('/sessions/:id/approve-reopen', courseController.approveReopenSession);
router.post('/sessions/:id/reject-reopen', courseController.rejectReopenSession);
router.get('/attendance/fallback-requests', courseController.getFallbackAttendanceRequests);
router.post('/attendance/fallback-requests/:requestId/review', courseController.reviewFallbackAttendanceRequest);
router.get('/courses/:courseId/students', courseController.getCourseStudents);
router.post('/courses/:courseId/students', courseController.enrollStudent);
router.delete('/courses/:courseId/students/:studentId', courseController.removeStudentFromCourse);
router.patch('/courses/:courseId/students/:studentId/eligibility', courseController.toggleEligibility);

// 10. Quản lý Ca thi & Thí sinh
router.get('/exams', examController.getAllExams);
router.get('/exams/subject-readiness', examController.getSubjectsReadiness);
router.post('/exams', examController.createExam);
router.post('/exams/bulk-reschedule', examController.bulkRescheduleExams);
router.put('/exams/:id', examController.updateExam);
router.post('/exams/:id/reschedule', examController.rescheduleExam);
router.get('/exams/:id/reschedule-history', examController.getExamRescheduleHistory);
router.delete('/exams/:id', examController.deleteExam);
router.get('/exams/:examId/candidates', examController.getExamCandidates);
router.post('/exams/:examId/candidates', examController.assignCandidate);
router.patch('/exams/:id/toggle-active', examController.toggleExamActive);

// 11. Quản lý Cán bộ Quản lý Khoa (quan_ly_khoa)
router.get('/faculty-managers', facultyOperationsController.getFacultyManagers);
router.post('/faculty-managers', facultyOperationsController.createFacultyManager);
router.put('/faculty-managers/:id', facultyOperationsController.updateFacultyManager);
router.delete('/faculty-managers/:id', facultyOperationsController.deleteFacultyManager);

// 12. Quản lý Học phí & Xác nhận Công nợ (Kế toán / Admin duyệt tiền)
router.get('/tuition', facultyOperationsController.getAllTuition);
router.get('/tuition/faculty-rates', facultyOperationsController.getFacultyTuitionRates);
router.put('/tuition/faculty-rates/:id', facultyOperationsController.updateFacultyTuitionRates);
router.post('/tuition/apply-rate', facultyOperationsController.applyFacultyTuitionRate);
router.post('/tuition', facultyOperationsController.createTuition);
router.put('/tuition/:id', facultyOperationsController.updateTuition);
router.put('/tuition/:id/confirm', facultyOperationsController.confirmTuition);
router.delete('/tuition/:id', facultyOperationsController.deleteTuition);

// 13. Cấu hình Vị trí GPS Giảng đường & Quản lý Nhiều Địa Điểm (Multi-Location)
const settingController = require('../../controllers/admin/settingController');
router.get('/location-settings', settingController.getLocationSettings);
router.put('/location-settings', settingController.updateLocationSettings);
router.get('/locations/reverse-geocode', settingController.reverseGeocode);
router.get('/locations', settingController.listLocations);
router.post('/locations', settingController.createLocation);
router.put('/locations/:id', settingController.updateLocation);
router.patch('/locations/:id/activate', settingController.activateLocation);
router.delete('/locations/:id', settingController.deleteLocation);

// 14. Quản lý Truyền thông & Marketing (Dashboard, Testimonials, Tuyển sinh Leads)
const marketingController = require('../../controllers/admin/marketingController');
router.get('/marketing/stats', marketingController.getMarketingStats);
router.get('/marketing/testimonials', marketingController.getTestimonials);
router.post('/marketing/testimonials', upload.single('avatar'), marketingController.createTestimonial);
router.put('/marketing/testimonials/:id', upload.single('avatar'), marketingController.updateTestimonial);
router.patch('/marketing/testimonials/:id/toggle', marketingController.toggleTestimonial);
router.delete('/marketing/testimonials/:id', marketingController.deleteTestimonial);
router.get('/marketing/leads', marketingController.getLeads);
router.post('/marketing/leads', marketingController.createLead);
router.put('/marketing/leads/:id', marketingController.updateLead);
router.delete('/marketing/leads/:id', marketingController.deleteLead);

// 15. Quản lý Bảng điểm toàn trường & Khóa sổ điểm (Phòng Đào Tạo)
const gradeController = require('../../controllers/admin/gradeController');
router.get('/grades/courses', gradeController.getAllCoursesGrades);
router.put('/grades/courses/:id/weights', gradeController.updateCourseWeights);
router.post('/grades/courses/:id/publish', gradeController.publishGrades);
router.post('/grades/courses/:id/lock', gradeController.lockGrades);
router.post('/grades/gpa-summary/calculate', gradeController.calculateGpaCpaSummary);

module.exports = router;
