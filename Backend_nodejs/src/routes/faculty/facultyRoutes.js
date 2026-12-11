const express = require('express');
const multer = require('multer');
const router = express.Router();
const facultyController = require('../../controllers/faculty/facultyController');

const curriculumUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // Tối đa 15MB (Excel, PDF, Word, HTML, Ảnh...)
});

// 1. Tổng quan Dashboard Khoa
router.get('/dashboard', facultyController.getDashboardStats);

// 2. Danh sách sinh viên & Chi tiết hồ sơ SV
router.get('/students', facultyController.getStudents);
router.get('/students/:id/resume', facultyController.getStudentResume);

// 3. Quản lý Khung CTĐT của Khoa (bao gồm Import đa định dạng: Excel, PDF, Word, HTML, JSON, Ảnh...)
router.get('/curriculums', facultyController.getCurriculums);
router.post('/curriculums', facultyController.createCurriculum);
router.get('/curriculums/import-template', facultyController.downloadCurriculumTemplate);
router.post('/curriculums/parse-file', curriculumUpload.single('file'), facultyController.parseCurriculumImportFile);
router.post('/curriculums/import-commit', facultyController.commitCurriculumImport);
router.get('/curriculums/:id', facultyController.getCurriculumDetail);
router.post('/curriculums/:id/courses', facultyController.addCourseToCurriculum);
router.put('/curriculums/:id/courses/:courseId', facultyController.updateCourseInCurriculum);
router.post('/curriculums/:id/courses/bulk', facultyController.bulkAddCoursesToCurriculum);
router.delete('/curriculums/:id/courses/:courseId', facultyController.removeCourseFromCurriculum);

// 4. Quản lý Cảnh báo học vụ
router.get('/academic-warnings', facultyController.getAcademicWarnings);
router.post('/academic-warnings', facultyController.createAcademicWarning);
router.put('/academic-warnings/:id', facultyController.updateAcademicWarning);
router.delete('/academic-warnings/:id', facultyController.deleteAcademicWarning);

// 5. Phê duyệt Điểm rèn luyện
router.get('/conduct-scores', facultyController.getConductScores);
router.put('/conduct-scores/:id/approve', facultyController.approveConductScore);

// 6. Ý kiến / Khiếu nại từ Sinh viên trong Khoa
router.get('/feedback', facultyController.getFeedbacks);
router.put('/feedback/:id/reply', facultyController.replyFeedback);

// 7. Theo dõi Học phí & Công nợ sinh viên trong Khoa
router.get('/tuition', facultyController.getFacultyTuition);

// 8. Quản lý & Xét duyệt bảng điểm của Khoa
const gradeController = require('../../controllers/faculty/gradeController');
router.get('/grades/courses', gradeController.getFacultyCoursesGrades);
router.get('/grades/courses/:id', gradeController.getCourseGradeDetails);
router.post('/grades/courses/:id/approve', gradeController.approveGrades);
router.post('/grades/courses/:id/reject', gradeController.rejectGrades);

// 9. Quản lý yêu cầu Tư vấn tuyển sinh (Leads) thuộc Khoa
router.get('/leads', facultyController.getFacultyLeads);
router.put('/leads/:id', facultyController.updateFacultyLead);

module.exports = router;
