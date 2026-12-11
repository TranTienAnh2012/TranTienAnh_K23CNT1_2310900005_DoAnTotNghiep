# HOÀN THIỆN CÁC MỤC BÁO CÁO ĐỒ ÁN TỐT NGHIỆP SMARTEDU (PHIÊN BẢN MỚI NHẤT — 25 BẢNG MYSQL `smart_edu_v2`)

> **Ghi chú đồng bộ đánh số bảng Chương 3:** Trong file báo cáo hiện tại, Mục `3.1.2` đã sử dụng `Bảng 3.1` và `Bảng 3.2`. Do đó, các bảng trong Mục `3.3.1` được đánh số liên tiếp từ **Bảng 3.3 đến Bảng 3.27** (25 lớp tương ứng 25 bảng MySQL `smart_edu_v2`), và Mục `3.4.1` từ **Bảng 3.28 đến Bảng 3.52**.

> **Kiến trúc lưu trữ đa mô hình (Polyglot Persistence) ở phiên bản mới nhất:** Hệ thống SmartEdu hiện sử dụng **MySQL (`smart_edu_v2` — 25 bảng)** cho toàn bộ dữ liệu quan hệ, giao dịch học vụ, điểm danh, khảo thí, bài kiểm tra trực tuyến, học phí và tuyển sinh; đồng thời sử dụng **MongoDB (`smart_edu_rag` — 10 collections)** để lưu trữ dữ liệu phi cấu trúc/ghi tần suất cao cho **Trợ lý AI RAG** (`rag_documents`, `rag_document_chunks`, `rag_chat_sessions`, `rag_chat_messages`, `chatbot_configs`) và **E-Learning / Nhật ký AI Proctoring** (`online_quiz_question_sets`, `online_attempt_drafts`, `online_proctor_event_logs`, `online_lessons`, `online_lesson_progress`).

---

## 3.3.1 Một số biểu đồ lớp

Dưới đây là đặc tả chi tiết **Phương thức** và **Thuộc tính** của toàn bộ **25 lớp thực thể** tương ứng với 25 bảng trong cơ sở dữ liệu MySQL phiên bản mới nhất (`smart_edu_v2`) của hệ thống SmartEdu, được trình bày theo đúng chuẩn mẫu báo cáo:

### Nhóm 1: Người dùng, Phân quyền và Thông báo

*Bảng 3.3. Lớp `users` — Tài khoản người dùng và xác thực (users)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + login(username, password) : AuthToken<br>+ loginFace(faceImage) : AuthToken<br>+ checkFaceAccount(faceImage) : Object<br>+ getAllUsers(filters) : List<User><br>+ provisionAccount(userData) : User<br>+ bulkProvisionAccounts(excelFile, defaultLopId) : Object<br>+ updateUser(id, userData) : Boolean<br>+ toggleUserActive(id) : Boolean<br>+ resetPassword(id) : Boolean<br>+ changePassword(oldPass, newPass) : Boolean<br>+ forgotPasswordSendOtp(email) : Boolean<br>+ forgotPasswordVerifyOtp(email, otp) : String<br>+ forgotPasswordReset(resetToken, newPass) : Boolean<br>+ registerFcmToken(userId, fcmToken) : Boolean<br>+ deleteUser(id) : Boolean | - id : int(11)<br>- username : varchar(50)<br>- password_hash : varchar(255)<br>- role : enum('admin','faculty_manager','teacher','student')<br>- fcm_token : varchar(500)<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp<br>- updated_at : timestamp<br>- reset_otp : varchar(10)<br>- reset_otp_expires_at : datetime<br>- reset_token : varchar(255)<br>- reset_otp_action : varchar(50) |

*Bảng 3.4. Lớp `tk_khoa_&_giang_vien` — Cán bộ Quản lý Khoa và Giảng viên (tk_khoa_&_giang_vien)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllTeachers(filters) : List<Teacher><br>+ getFacultyManagers(filters) : List<FacultyManager><br>+ createTeacher(data) : Teacher<br>+ createFacultyManager(data) : FacultyManager<br>+ updateTeacher(id, data) : Boolean<br>+ updateFacultyManager(id, data) : Boolean<br>+ deleteTeacher(id) : Boolean<br>+ deleteFacultyManager(id) : Boolean<br>+ registerTeacherFace(id, faceImage) : Object<br>+ deleteTeacherFace(id) : Boolean<br>+ checkDuplicateFace(faceImage) : Object<br>+ getMyProfile(userId) : Object<br>+ getMyCourses(teacherId) : List<LopHocPhan><br>+ getMySchedule(teacherId) : List<BuoiHoc> | - id : int(11)<br>- user_id : int(11)<br>- khoa_id : int(11)<br>- ma_gv : varchar(50)<br>- ma_can_bo : varchar(50)<br>- ho_ten : varchar(100)<br>- email : varchar(100)<br>- so_dien_thoai : varchar(20)<br>- hoc_ham_hoc_vi : varchar(50)<br>- chuc_vu : varchar(100)<br>- chuyen_mon : varchar(150)<br>- avatar_url : varchar(255)<br>- face_embedding : longtext<br>- face_updated_at : timestamp<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp |

*Bảng 3.5. Lớp `sinh_vien` — Hồ sơ Sinh viên và sinh trắc học khuôn mặt (sinh_vien)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllStudents(filters) : List<SinhVien><br>+ createStudent(data) : SinhVien<br>+ updateStudent(id, data) : Boolean<br>+ deleteStudent(id) : Boolean<br>+ registerStudentFace(id, faceImage) : Object<br>+ deleteStudentFace(id) : Boolean<br>+ getMyProfile(userId) : SinhVien<br>+ getFullResume(studentId) : Object<br>+ updatePersonalInfo(studentId, info) : Boolean<br>+ addFamilyMember(studentId, member) : Boolean<br>+ updateFamilyMember(studentId, memberId, data) : Boolean<br>+ deleteFamilyMember(studentId, memberId) : Boolean<br>+ updateAdmissionInfo(studentId, admissionData) : Boolean<br>+ getStudentSchedule(studentId) : List<BuoiHoc> | - id : int(11)<br>- user_id : int(11)<br>- lop_id : int(11)<br>- ma_sv : varchar(20)<br>- ho_ten : varchar(100)<br>- ngay_sinh : date<br>- gioi_tinh : enum('Nam','Nu','Khac')<br>- email : varchar(100)<br>- so_dien_thoai : varchar(20)<br>- so_cmnd_cccd : varchar(20)<br>- avatar_url : varchar(255)<br>- face_embedding : longtext<br>- face_updated_at : timestamp<br>- dia_chi_thuong_tru : text<br>- que_quan : varchar(150)<br>- dan_toc : varchar(30)<br>- ton_giao : varchar(30)<br>- thong_tin_gia_dinh : longtext<br>- thong_tin_tuyen_sinh : longtext<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp |

*Bảng 3.6. Lớp `thong_bao_he_thong` — Thông báo hệ thống đa kênh FCM/SSE (thong_bao_he_thong)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + streamNotifications(userId) : EventStream<br>+ getNotifications(userId, filters) : List<ThongBao><br>+ getUnreadCount(userId) : int<br>+ markAsRead(id, userId) : Boolean<br>+ markAllAsRead(userId) : Boolean<br>+ sendAdminManualNotification(payload) : Object<br>+ sendScopedNotification(senderId, scopePayload) : Object<br>+ getAdminNotifications(filters) : List<ThongBao><br>+ getAdminNotificationStats() : Object<br>+ getScopedNotifications(userId) : List<ThongBao><br>+ deleteNotification(id) : Boolean | - id : bigint(20)<br>- user_id : int(11)<br>- nguoi_gui_id : int(11)<br>- vai_tro_nguoi_nhan : enum('admin','faculty_manager','teacher','student')<br>- tieu_de : varchar(255)<br>- noi_dung : text<br>- loai_thong_bao : varchar(50)<br>- muc_do_uu_tien : enum('LOW','NORMAL','HIGH','URGENT')<br>- duong_dan_dieu_huong : varchar(255)<br>- du_lieu_phu : longtext<br>- da_doc : tinyint(1)<br>- thoi_gian_doc : datetime<br>- created_at : timestamp |

### Nhóm 2: Cấu trúc Tổ chức và Chương trình Đào tạo

*Bảng 3.7. Lớp `khoa` — Khoa đào tạo và định mức học phí (khoa)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getFaculties(filters) : List<Khoa><br>+ getPublicFaculties() : List<Khoa><br>+ createFaculty(data) : Khoa<br>+ updateFaculty(id, data) : Boolean<br>+ deleteFaculty(id) : Boolean<br>+ getFacultyTuitionRates() : List<Object><br>+ updateFacultyTuitionRates(id, rates) : Boolean<br>+ applyFacultyTuitionRate(khoaId, hocKyId) : Object<br>+ getDashboardStats(khoaId) : Object | - id : int(11)<br>- ma_khoa : varchar(20)<br>- ten_khoa : varchar(100)<br>- mo_ta : text<br>- created_at : timestamp<br>- is_deleted : tinyint(1)<br>- so_dien_thoai : varchar(20)<br>- email : varchar(100)<br>- van_phong : varchar(100)<br>- truong_khoa : varchar(100)<br>- is_active : tinyint(1)<br>- hoc_phi_ky_chuan : decimal(12,2)<br>- don_gia_tin_chi : decimal(12,2)<br>- phi_bhyt : decimal(12,2)<br>- cau_hinh_khoan_thu : longtext |

*Bảng 3.8. Lớp `nganh_hoc` — Ngành đào tạo (nganh_hoc)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getMajors(khoaId) : List<NganhHoc><br>+ createMajor(data) : NganhHoc<br>+ updateMajor(id, data) : Boolean<br>+ deleteMajor(id) : Boolean | - id : int(11)<br>- khoa_id : int(11)<br>- ma_nganh : varchar(20)<br>- ten_nganh : varchar(100)<br>- thoi_gian_dao_tao_nam : int(11)<br>- tong_tin_chi_yeu_cau : int(11)<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp |

*Bảng 3.9. Lớp `khoa_hoc` — Khóa học / Niên khóa tuyển sinh (khoa_hoc)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getCohorts(filters) : List<KhoaHoc><br>+ createCohort(data) : KhoaHoc<br>+ updateCohort(id, data) : Boolean<br>+ deleteCohort(id) : Boolean<br>+ getCohortClasses(cohortId) : List<Lop> | - id : int(11)<br>- ma_khoa_hoc : varchar(20)<br>- ten_khoa_hoc : varchar(120)<br>- nam_nhap_hoc : int(11)<br>- nam_tot_nghiep : int(11)<br>- nien_khoa : varchar(20)<br>- trang_thai : enum('DangTuyenSinh','DangDaoTao','DaTotNghiep')<br>- ghi_chu : text<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp<br>- updated_at : timestamp |

*Bảng 3.10. Lớp `lop` — Lớp sinh hoạt / Lớp hành chính (lop)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getClasses(filters) : List<Lop><br>+ createClass(data) : Lop<br>+ updateClass(id, data) : Boolean<br>+ deleteClass(id) : Boolean<br>+ getClassStudents(classId) : List<SinhVien><br>+ getClassCurriculumPlan(classId) : Object<br>+ enrichClassesWithCurriculum(classes) : List<Object> | - id : int(11)<br>- khoa_id : int(11)<br>- ma_lop : varchar(30)<br>- ten_lop : varchar(100)<br>- ma_nganh : varchar(20)<br>- ten_nganh : varchar(100)<br>- khoa_hoc : varchar(20)<br>- khoa_hoc_id : int(11)<br>- he_dao_tao : varchar(50)<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp |

*Bảng 3.11. Lớp `hoc_ky` — Học kỳ và năm học (hoc_ky)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getSemesters(filters) : List<HocKy><br>+ createSemester(data) : HocKy<br>+ generateAcademicYearSemesters(namHoc) : List<HocKy><br>+ updateSemester(id, data) : Boolean<br>+ setActiveSemester(id) : Boolean<br>+ deleteSemester(id) : Boolean | - id : int(11)<br>- ma_hoc_ky : varchar(20)<br>- ten_hoc_ky : varchar(50)<br>- nam_hoc : varchar(20)<br>- ngay_bat_dau : date<br>- ngay_ket_thuc : date<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1) |

*Bảng 3.12. Lớp `mon_hoc` — Danh mục Môn học (mon_hoc)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getSubjects(filters) : List<MonHoc><br>+ createSubject(data) : MonHoc<br>+ updateSubject(id, data) : Boolean<br>+ deleteSubject(id) : Boolean<br>+ getEnrichedSubjects(filters) : List<Object> | - id : int(11)<br>- khoa_id : int(11)<br>- ma_mon : varchar(20)<br>- ten_mon : varchar(150)<br>- so_tin_chi : int(11)<br>- so_buoi_hoc : tinyint(4)<br>- ty_le_chuyen_can : float<br>- ty_le_giua_ky : float<br>- ty_le_cuoi_ky : float<br>- so_tiet : int(11)<br>- loai_mon : enum('LyThuyet','ThucHanh','DoAn')<br>- khong_tinh_tbc : tinyint(1)<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1) |

*Bảng 3.13. Lớp `chuong_trinh_dao_tao` — Khung Chương trình đào tạo (chuong_trinh_dao_tao)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getCurriculums(filters) : List<ChuongTrinhDaoTao><br>+ getCurriculumDetail(id) : Object<br>+ createCurriculum(data) : ChuongTrinhDaoTao<br>+ matchCurriculumForClass(lopId) : ChuongTrinhDaoTao<br>+ downloadCurriculumTemplate() : Buffer<br>+ parseCurriculumImportFile(file) : Object<br>+ commitCurriculumImport(parsedData) : Object<br>+ getStudentCurriculum(studentId) : Object | - id : int(11)<br>- khoa_id : int(11)<br>- nganh_hoc_id : int(11)<br>- nganh_hoc_ten : varchar(100)<br>- ma_ctdt : varchar(50)<br>- ten_ctdt : varchar(255)<br>- khoa_tuyen_sinh : varchar(20)<br>- he_dao_tao : varchar(50)<br>- chuyen_nganh : varchar(100)<br>- tong_tin_chi_yeu_cau : int(11)<br>- nam_ban_hanh : int(11)<br>- quyet_dinh_ban_hanh : varchar(100)<br>- is_deleted : tinyint(1)<br>- is_active : tinyint(1)<br>- created_at : datetime |

*Bảng 3.14. Lớp `ctdt_hoc_phan` — Chi tiết Học phần trong khung CTĐT (ctdt_hoc_phan)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + addCourseToCurriculum(ctdtId, data) : Object<br>+ updateCourseInCurriculum(ctdtId, courseId, data) : Boolean<br>+ bulkAddCoursesToCurriculum(ctdtId, courses) : Object<br>+ removeCourseFromCurriculum(ctdtId, courseId) : Boolean<br>+ getCurriculumCourses(ctdtId) : List<CtdtHocPhan><br>+ batchOpenCoursesFromPlan(planData) : Object | - id : int(11)<br>- chuong_trinh_dao_tao_id : int(11)<br>- mon_hoc_id : int(11)<br>- hoc_ky_goi_y : int(11)<br>- khoi_kien_thuc : enum('DaiCuong','CoSoNganh','ChuyenNganh','TotNghiep')<br>- loai_hoc_phan : enum('BatBuoc','TuChon')<br>- so_tiet : int(11)<br>- dieu_kien_tien_quyet : varchar(200)<br>- nhom_tu_chon : varchar(20)<br>- ghi_chu : varchar(255)<br>- de_cuong_url : varchar(255)<br>- mon_tien_quyet_id : int(11)<br>- mon_song_hanh_id : int(11) |

### Nhóm 3: Lớp học phần, Điểm danh Face AI + GPS và Khảo thí

*Bảng 3.15. Lớp `lop_hoc_phan` — Lớp học phần và quy trình phê duyệt điểm (lop_hoc_phan)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllCourses(filters) : List<LopHocPhan><br>+ createCourse(data) : LopHocPhan<br>+ openCoursesFromPlan(planPayload) : List<LopHocPhan><br>+ updateCourse(id, data) : Boolean<br>+ deleteCourse(id) : Boolean<br>+ getCourseStudents(courseId) : List<SinhVien><br>+ updateCourseWeights(id, weights) : Boolean<br>+ autoCalculateAttendance(courseId) : Object<br>+ submitGrades(courseId, teacherId) : Boolean<br>+ approveGrades(courseId, reviewerId, note) : Boolean<br>+ rejectGrades(courseId, reviewerId, note) : Boolean<br>+ publishGrades(courseId) : Boolean<br>+ lockGrades(courseId) : Boolean | - id : int(11)<br>- mon_hoc_id : int(11)<br>- hoc_ky_id : int(11)<br>- giang_vien_id : int(11)<br>- ma_lhp : varchar(50)<br>- ten_lhp : varchar(150)<br>- hoc_ky : varchar(20)<br>- nam_hoc : varchar(20)<br>- ngay_bat_dau : date<br>- ngay_ket_thuc : date<br>- phong_hoc_mac_dinh : varchar(50)<br>- so_luong_toi_da : int(11)<br>- ty_le_chuyen_can : float<br>- ty_le_giua_ky : float<br>- ty_le_cuoi_ky : float<br>- trang_thai_nhap_diem : enum('ChuaNhap','DangNhap','ChoKhoaDuyet','KhoaDaDuyet','DaCongBo','DaKhoa')<br>- ngay_nop_diem : datetime<br>- ngay_duyet_diem : datetime<br>- nguoi_duyet_id : int(11)<br>- ghi_chu_duyet : text<br>- han_nhap_diem : date<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1)<br>- created_at : timestamp |

*Bảng 3.16. Lớp `dang_ky_hoc_phan` — Đăng ký học phần, Bảng điểm và Check-in Thi (dang_ky_hoc_phan)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + enrollStudent(courseId, studentId) : Boolean<br>+ removeStudentFromCourse(courseId, studentId) : Boolean<br>+ toggleEligibility(courseId, studentId) : Boolean<br>+ saveGrades(courseId, gradeRows) : Boolean<br>+ calculateGpaCpaSummary(hocKyId) : Object<br>+ getStudentGrades(studentId) : Object<br>+ assignCandidate(examId, candidateData) : Boolean<br>+ getExamCandidates(examId) : List<Object><br>+ checkinExam(examId, studentId, faceImage) : Object<br>+ updateCandidateStatus(examId, studentId, status) : Boolean<br>+ syncAssignmentScoresToGradebook(assignmentId) : Object | - id : int(11)<br>- sinh_vien_id : int(11)<br>- lop_hoc_phan_id : int(11)<br>- ngay_dang_ky : timestamp<br>- dieu_kien_du_thi : tinyint(1)<br>- phuong_thuc : varchar(50)<br>- diem_chuyen_can : float<br>- diem_giua_ky : float<br>- diem_cuoi_ky : float<br>- diem_tong_ket_he10 : float<br>- diem_tong_ket_he4 : float<br>- diem_chu : varchar(5)<br>- ket_qua : enum('ChuaXet','Dat','KhongDat')<br>- ngay_thi : date<br>- gio_thi : time<br>- phong_thi : varchar(50)<br>- so_bao_danh : varchar(20)<br>- ghi_chu : varchar(255)<br>- ca_thi_id : int(11)<br>- vi_tri_ngoi : varchar(50)<br>- thoi_gian_checkin_thi : datetime<br>- similarity_score_thi : float<br>- captured_image_url_thi : varchar(255)<br>- trang_thai_thi : enum('not_checkin','checkin','suspicious') |

*Bảng 3.17. Lớp `buoi_hoc` — Buổi học và quản lý phiên điểm danh (buoi_hoc)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllSessions(filters) : List<BuoiHoc><br>+ getSessionsByCourse(courseId) : List<BuoiHoc><br>+ getTodaySessions(studentId) : List<BuoiHoc><br>+ createSession(data) : BuoiHoc<br>+ updateSession(id, data) : Boolean<br>+ toggleSessionActive(id) : Boolean<br>+ deleteSession(id) : Boolean<br>+ teacherCheckin(sessionId, lat, lng, faceImage) : Object<br>+ enrichSessionLifecycle(session) : Object<br>+ syncExpiredSchedulesAndExams() : void | - id : int(11)<br>- lop_hoc_phan_id : int(11)<br>- ngay_hoc : date<br>- ca_hoc : varchar(100)<br>- gio_bat_dau : time<br>- gio_ket_thuc : time<br>- phong_hoc : varchar(50)<br>- chu_de_bai_hoc : varchar(255)<br>- trang_thai_diem_danh : enum('ChuaDiemDanh','DangDiemDanh','DaDong')<br>- is_deleted : tinyint(1)<br>- is_active : tinyint(1)<br>- ghi_chu : text |

*Bảng 3.18. Lớp `lich_su_diem_danh` — Lịch sử điểm danh Face AI và duyệt thủ công (lich_su_diem_danh)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + checkinSession(sessionId, studentId, lat, lng, faceImage) : Object<br>+ studentAssistedCheckin(sessionId, studentId, faceImage) : Object<br>+ getSessionAttendance(sessionId) : List<LichSuDiemDanh><br>+ getAttendanceHistory(studentId, filters) : List<LichSuDiemDanh><br>+ manualOverride(sessionId, studentId, status) : Boolean<br>+ calculateAttendanceScore(courseId, studentId) : float | - id : bigint(20)<br>- buoi_hoc_id : int(11)<br>- sinh_vien_id : int(11)<br>- thoi_gian_checkin : datetime<br>- similarity_score : float<br>- captured_image_url : varchar(255)<br>- trang_thai : enum('Present','Late','Absent')<br>- phuong_thuc : enum('FaceAI','Manual_Override') |

*Bảng 3.19. Lớp `ca_thi` — Ca thi và giám sát phòng thi (ca_thi)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllExams(filters) : List<CaThi><br>+ getExamList(teacherId) : List<CaThi><br>+ getMyExams(studentId) : List<CaThi><br>+ createExam(data) : CaThi<br>+ updateExam(id, data) : Boolean<br>+ toggleExamActive(id) : Boolean<br>+ toggleExamGate(examId) : Boolean<br>+ getExamSupervision(examId) : Object<br>+ deleteExam(id) : Boolean | - id : int(11)<br>- mon_hoc_id : int(11)<br>- hoc_ky_id : int(11)<br>- giang_vien_id : int(11)<br>- ngay_thi : date<br>- gio_bat_dau : time<br>- gio_ket_thuc : time<br>- phong_thi : varchar(50)<br>- is_active : tinyint(1)<br>- is_deleted : tinyint(1) |

*Bảng 3.20. Lớp `dia_diem_gps` — Danh mục địa điểm và hàng rào GPS Geofencing (dia_diem_gps)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + listSavedLocations() : List<DiaDiemGps><br>+ getCampusLocation() : DiaDiemGps<br>+ createSavedLocation(data) : DiaDiemGps<br>+ updateSavedLocation(id, data) : Boolean<br>+ activateSavedLocation(id) : Boolean<br>+ deleteSavedLocation(id) : Boolean<br>+ calculateHaversineDistance(lat1, lng1, lat2, lng2) : float<br>+ verifyGpsLocation(userLat, userLng) : Object | - id : int(11)<br>- ten_dia_diem : varchar(255)<br>- dia_chi : varchar(500)<br>- vi_do : decimal(10,7)<br>- kinh_do : decimal(10,7)<br>- ban_kinh_met : int(11)<br>- ghi_chu : text<br>- is_active : tinyint(1)<br>- created_at : timestamp<br>- updated_at : timestamp |

### Nhóm 4: Học trực tuyến, Đánh giá và Giám sát AI Proctoring

*Bảng 3.21. Lớp `bai_tap_kiem_tra` — Bài tập và Bài kiểm tra trực tuyến AI Proctoring (bai_tap_kiem_tra)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + teacherGetAssignments(teacherId, courseId) : List<BaiTapKiemTra><br>+ teacherGetAssignmentDetail(id) : Object<br>+ teacherCreateAssignment(data, questions) : BaiTapKiemTra<br>+ teacherUpdateAssignment(id, data, questions) : Boolean<br>+ teacherDeleteAssignment(id) : Boolean<br>+ teacherParseQuestions(fileOrText) : List<Question><br>+ teacherDownloadQuestionTemplate() : Buffer<br>+ teacherSyncGrades(assignmentId) : Object<br>+ studentGetAssignments(studentId) : List<BaiTapKiemTra> | - id : int(11)<br>- lop_hoc_phan_id : int(11)<br>- giang_vien_id : int(11)<br>- tieu_de : varchar(255)<br>- mo_ta : text<br>- loai_bai : enum('TracNghiem','TuLuan','HonHop')<br>- hang_muc_diem : enum('ChuyenCan','GiuaKy','Khac')<br>- thoi_luong_phut : int(11)<br>- thoi_gian_mo : datetime<br>- thoi_gian_dong : datetime<br>- so_lan_lam_toi_da : int(11)<br>- che_do_face_ai : enum('Off','VerifyStart','FullProctoring')<br>- che_do_xu_ly_vi_pham : enum('FlagForReview','AutoSubmit')<br>- gioi_han_vi_pham : int(11)<br>- xao_tron_cau_hoi : tinyint(1)<br>- cho_xem_dap_an : tinyint(1)<br>- tong_diem : decimal(5,2)<br>- trang_thai : enum('Nhap','DaMo','DaDong')<br>- is_deleted : tinyint(1)<br>- created_at : datetime<br>- updated_at : datetime |

*Bảng 3.22. Lớp `bai_lam_sinh_vien` — Bài làm sinh viên và điểm trung thực AI Proctoring (bai_lam_sinh_vien)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + studentStartAttempt(assignmentId, studentId, faceImage) : BaiLamSinhVien<br>+ studentSaveDraft(attemptId, answers) : Boolean<br>+ studentLogProctorEvent(attemptId, eventPayload) : Object<br>+ studentVerifyIdentityMidExam(attemptId, faceImage) : Object<br>+ studentSubmitAttempt(attemptId, answers) : Object<br>+ studentGetAttemptResult(attemptId) : Object<br>+ teacherGetSubmissions(assignmentId) : List<BaiLamSinhVien><br>+ teacherReviewAttempt(attemptId) : Object<br>+ teacherGradeAttempt(attemptId, essayScore, comment) : Boolean | - id : int(11)<br>- bai_tap_id : int(11)<br>- sinh_vien_id : int(11)<br>- lan_thu : int(11)<br>- thoi_gian_bat_dau : datetime<br>- thoi_gian_nop : datetime<br>- cau_tra_loi_json : longtext<br>- nhan_xet_giang_vien : text<br>- diem_trac_nghiem : decimal(5,2)<br>- diem_tu_luan : decimal(5,2)<br>- tong_diem : decimal(5,2)<br>- trang_thai : enum('DangLam','DaNop','DaCham','BiDinhChi')<br>- start_face_similarity : decimal(5,4)<br>- integrity_score : int(11)<br>- so_vi_pham : int(11)<br>- da_dong_bo_bang_diem : tinyint(1)<br>- created_at : datetime<br>- updated_at : datetime |

### Nhóm 5: Quản lý Học vụ, Tài chính, Cấu hình và Tuyển sinh

*Bảng 3.23. Lớp `cong_no_hoc_phi` — Công nợ học phí và biên lai thanh toán (cong_no_hoc_phi)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAllTuition(filters) : List<CongNoHocPhi><br>+ getFacultyTuition(khoaId, filters) : List<CongNoHocPhi><br>+ getStudentTuition(studentId) : List<CongNoHocPhi><br>+ createTuition(data) : CongNoHocPhi<br>+ updateTuition(id, data) : Boolean<br>+ confirmTuition(id, confirmerId, receiptData) : Boolean<br>+ deleteTuition(id) : Boolean | - id : bigint(20)<br>- sinh_vien_id : int(11)<br>- hoc_ky_id : int(11)<br>- khoan_thu : varchar(100)<br>- dot : int(11)<br>- hoc_ky_nien_khoa : varchar(20)<br>- nam_hoc_nien_khoa : varchar(30)<br>- tong_tin_chi_dang_ky : int(11)<br>- tong_hoc_phi_phai_nop : decimal(14,2)<br>- so_tien_mien_giam : decimal(14,2)<br>- so_tien_da_dong : decimal(14,2)<br>- so_tien_con_no : decimal(14,2)<br>- han_chot_nop : date<br>- trang_thai : enum('ChuaDong','DongMotPhan','DaHoanThanh','QuaHan','ChoKiemDuyet')<br>- ngay_nop_tien : datetime<br>- nguoi_xac_nhan_id : int(11)<br>- ngay_xac_nhan : datetime<br>- so_bien_lai : varchar(100)<br>- so_hd_dien_tu : varchar(50)<br>- loai_giao_dich : enum('Thu','Chi')<br>- ghi_chu_ke_toan : text<br>- created_at : datetime<br>- updated_at : datetime |

*Bảng 3.24. Lớp `canh_bao_hoc_vu` — Cảnh báo học vụ và theo dõi khắc phục (canh_bao_hoc_vu)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getAcademicWarnings(filters) : List<CanhBaoHocVu><br>+ getStudentAcademicWarnings(studentId) : List<CanhBaoHocVu><br>+ createAcademicWarning(data) : CanhBaoHocVu<br>+ updateAcademicWarning(id, data) : Boolean<br>+ deleteAcademicWarning(id) : Boolean<br>+ evaluateStudentWarningStatus(studentId, hocKyId) : Object | - id : int(11)<br>- sinh_vien_id : int(11)<br>- hoc_ky_id : int(11)<br>- muc_canh_bao : enum('NhacNho','CanhBao_Muc1','CanhBao_Muc2','BuocThoiHoc')<br>- ly_do : text<br>- so_quyet_dinh : varchar(100)<br>- ngay_ra_quyet_dinh : date<br>- nguoi_ky_id : int(11)<br>- trang_thai_khac_phuc : enum('DangTheoDoi','DaKhacPhuc','ThiHanhKyLuat')<br>- created_at : datetime |

*Bảng 3.25. Lớp `cai_dat_he_thong` — Cấu hình tham số toàn hệ thống (cai_dat_he_thong)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getLocationSettings() : Object<br>+ updateLocationSettings(settings) : Boolean<br>+ getSettingByKey(khoaCaiDat) : String<br>+ upsertSetting(khoaCaiDat, giaTri, moTa) : Boolean | - khoa_cai_dat : varchar(100)<br>- gia_tri : text<br>- mo_ta : varchar(255)<br>- updated_at : timestamp |

*Bảng 3.26. Lớp `marketing_leads` — Đăng ký tư vấn tuyển sinh (marketing_leads)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + submitConsultation(leadData) : MarketingLead<br>+ getLeads(filters) : List<MarketingLead><br>+ getFacultyLeads(khoaId, filters) : List<MarketingLead><br>+ createLead(data) : MarketingLead<br>+ updateLead(id, data) : Boolean<br>+ updateFacultyLead(id, khoaId, data) : Boolean<br>+ deleteLead(id) : Boolean<br>+ getMarketingStats() : Object | - id : int(11)<br>- full_name : varchar(255)<br>- phone : varchar(50)<br>- email : varchar(255)<br>- role_type : varchar(50)<br>- khoa_id : int(11)<br>- ten_khoa : varchar(150)<br>- major_interest : varchar(255)<br>- province : varchar(255)<br>- question : text<br>- status : varchar(50)<br>- notes : text<br>- created_at : timestamp<br>- updated_at : timestamp |

*Bảng 3.27. Lớp `marketing_testimonials` — Cảm nhận và Đánh giá trang chủ (marketing_testimonials)*

| *Phương thức* | *Thuộc tính* |
| --- | --- |
| + getPublicTestimonials() : List<Testimonial><br>+ getTestimonials(filters) : List<Testimonial><br>+ createTestimonial(data) : Testimonial<br>+ updateTestimonial(id, data) : Boolean<br>+ toggleTestimonial(id) : Boolean<br>+ deleteTestimonial(id) : Boolean | - id : int(11)<br>- author_name : varchar(255)<br>- author_title : varchar(255)<br>- author_department : varchar(255)<br>- avatar_url : text<br>- quote_content : text<br>- display_order : int(11)<br>- is_active : tinyint(1)<br>- created_at : timestamp<br>- updated_at : timestamp |

---

## 3.4.1 Danh sách bảng cơ sở dữ liệu MySQL (`smart_edu_v2`)

Cơ sở dữ liệu quan hệ `smart_edu_v2` trên hệ quản trị MySQL bao gồm **25 bảng** phục vụ quản lý đào tạo, điểm danh Face AI + GPS, khảo thí, kiểm tra trực tuyến AI Proctoring, học phí và tuyển sinh. Chi tiết cấu trúc từng bảng như sau:

### Nhóm 1: Người dùng, Phân quyền và Thông báo

*Bảng 3.28. Bảng `users` — Tài khoản người dùng và xác thực (users)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh duy nhất tự tăng của tài khoản người dùng (PK; AUTO_INCREMENT) |
| `username` | `varchar(50)` | Tên đăng nhập duy nhất (UNIQUE), thường là mã SV, mã GV hoặc tên quản trị viên (UNIQUE; NOT NULL) |
| `password_hash` | `varchar(255)` | Chuỗi mật khẩu đã được mã hóa băm an toàn bằng thuật toán Bcrypt (NOT NULL) |
| `role` | `enum('admin','faculty_manager','teacher','student')` | Vai trò phân quyền RBAC: admin (Quản trị), faculty_manager (Quản lý Khoa), teacher (Giảng viên), student (Sinh viên) (NOT NULL) |
| `fcm_token` | `varchar(500)` | Mã thiết bị Firebase Cloud Messaging phục vụ gửi thông báo đẩy (Push Notification) |
| `is_active` | `tinyint(1)` | Trạng thái hoạt động tài khoản (1: Đang hoạt động, 0: Đã bị khóa) (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi (0: Đang tồn tại, 1: Đã xóa mềm) (Default: 0) |
| `created_at` | `timestamp` | Thời điểm khởi tạo tài khoản (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `timestamp` | Thời điểm cập nhật thông tin tài khoản gần nhất (NOT NULL; Default: current_timestamp()) |
| `reset_otp` | `varchar(10)` | Mã OTP gồm 6 chữ số gửi qua email khi quên mật khẩu hoặc xác thực đổi mật khẩu |
| `reset_otp_expires_at` | `datetime` | Thời điểm hết hạn hiệu lực của mã OTP (mặc định 15 phút) |
| `reset_token` | `varchar(255)` | Mã phiên xác thực tạm thời sau khi kiểm tra OTP hợp lệ |
| `reset_otp_action` | `varchar(50)` | Loại thao tác OTP đang thực hiện (VD: forgot_password, change_password) |

*Bảng 3.29. Bảng `tk_khoa_&_giang_vien` — Cán bộ Quản lý Khoa và Giảng viên (tk_khoa_&_giang_vien)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh duy nhất tự tăng của hồ sơ cán bộ/giảng viên (PK; AUTO_INCREMENT) |
| `user_id` | `int(11)` | Khóa ngoại (FK → users.id, UNIQUE), liên kết 1-1 với tài khoản đăng nhập (UNIQUE; FK → users.id) |
| `khoa_id` | `int(11)` | Khóa ngoại (FK → khoa.id), xác định khoa chuyên môn trực thuộc (FK → khoa.id; NOT NULL) |
| `ma_gv` | `varchar(50)` | Mã giảng viên / mã cán bộ duy nhất trong toàn trường (UNIQUE) (UNIQUE; NOT NULL) |
| `ma_can_bo` | `varchar(50)` | Cột sinh ảo (VIRTUAL GENERATED) đồng bộ mã cán bộ cho phân hệ Quản lý Khoa (VIRTUAL GENERATED) |
| `ho_ten` | `varchar(100)` | Họ và tên đầy đủ của giảng viên / cán bộ quản lý khoa (NOT NULL) |
| `email` | `varchar(100)` | Địa chỉ email công vụ duy nhất (UNIQUE), dùng nhận OTP và thông báo (UNIQUE; NOT NULL) |
| `so_dien_thoai` | `varchar(20)` | Số điện thoại liên hệ của giảng viên / cán bộ |
| `hoc_ham_hoc_vi` | `varchar(50)` | Học hàm, học vị chuyên môn (mặc định: Thạc sĩ, Tiến sĩ, PGS.TS...) (Default: Thạc sĩ) |
| `chuc_vu` | `varchar(100)` | Chức vụ đảm nhiệm (mặc định: GiangVien, TruongKhoa, PhoKhoa, CanBoKhoa...) (Default: GiangVien) |
| `chuyen_mon` | `varchar(150)` | Lĩnh vực giảng dạy và nghiên cứu chuyên sâu |
| `avatar_url` | `varchar(255)` | Đường dẫn ảnh đại diện chân dung của cán bộ / giảng viên |
| `face_embedding` | `longtext` | Chuỗi JSON lưu vector đặc trưng khuôn mặt chuẩn hóa L2 trích xuất từ SFace |
| `face_updated_at` | `timestamp` | Thời điểm đăng ký hoặc cập nhật mẫu sinh trắc học khuôn mặt gần nhất |
| `is_active` | `tinyint(1)` | Trạng thái công tác (1: Đang công tác, 0: Ngừng hoạt động) (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi (0: Chưa xóa, 1: Đã xóa mềm) (Default: 0) |
| `created_at` | `timestamp` | Thời điểm khởi tạo hồ sơ (NOT NULL; Default: current_timestamp()) |

*Bảng 3.30. Bảng `sinh_vien` — Hồ sơ Sinh viên và sinh trắc học khuôn mặt (sinh_vien)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh duy nhất tự tăng của sinh viên (PK; AUTO_INCREMENT) |
| `user_id` | `int(11)` | Khóa ngoại (FK → users.id, UNIQUE), liên kết 1-1 với tài khoản đăng nhập (UNIQUE; FK → users.id) |
| `lop_id` | `int(11)` | Khóa ngoại (FK → lop.id), xác định lớp sinh hoạt / hành chính của sinh viên (FK → lop.id; NOT NULL) |
| `ma_sv` | `varchar(20)` | Mã số sinh viên duy nhất toàn trường (UNIQUE) (UNIQUE; NOT NULL) |
| `ho_ten` | `varchar(100)` | Họ và tên đầy đủ của sinh viên (NOT NULL) |
| `ngay_sinh` | `date` | Ngày tháng năm sinh của sinh viên |
| `gioi_tinh` | `enum('Nam','Nu','Khac')` | Giới tính (Nam, Nu, Khac) (Default: Nam) |
| `email` | `varchar(100)` | Địa chỉ email duy nhất (UNIQUE), dùng nhận thông báo và mã OTP (UNIQUE; NOT NULL) |
| `so_dien_thoai` | `varchar(20)` | Số điện thoại liên hệ cá nhân của sinh viên |
| `so_cmnd_cccd` | `varchar(20)` | Số căn cước công dân / CMND phục vụ đối chiếu hồ sơ thi |
| `avatar_url` | `varchar(255)` | Đường dẫn lưu trữ ảnh chân dung sinh viên |
| `face_embedding` | `longtext` | Chuỗi JSON lưu vector đặc trưng khuôn mặt trích xuất từ YuNet + SFace phục vụ điểm danh & thi |
| `face_updated_at` | `timestamp` | Thời điểm đăng ký hoặc cập nhật dữ liệu khuôn mặt Face AI gần nhất |
| `dia_chi_thuong_tru` | `text` | Địa chỉ hộ khẩu thường trú trong sơ yếu lý lịch |
| `que_quan` | `varchar(150)` | Thông tin quê quán của sinh viên |
| `dan_toc` | `varchar(30)` | Dân tộc (mặc định: Kinh) (Default: Kinh) |
| `ton_giao` | `varchar(30)` | Tôn giáo (mặc định: Không) (Default: Không) |
| `thong_tin_gia_dinh` | `longtext` | Chuỗi JSON lưu danh sách thông tin thân nhân gia đình (họ tên, quan hệ, SĐT) |
| `thong_tin_tuyen_sinh` | `longtext` | Chuỗi JSON lưu thông tin đầu vào tuyển sinh (khối thi, điểm trúng tuyển, trường THPT) |
| `is_active` | `tinyint(1)` | Trạng thái học tập của sinh viên (1: Đang theo học, 0: Bảo lưu/Ngừng học) (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm hồ sơ sinh viên (Default: 0) |
| `created_at` | `timestamp` | Thời điểm khởi tạo hồ sơ sinh viên (NOT NULL; Default: current_timestamp()) |

*Bảng 3.31. Bảng `thong_bao_he_thong` — Thông báo hệ thống đa kênh FCM/SSE (thong_bao_he_thong)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `bigint(20)` | Khóa chính (PK), mã định danh tự tăng kiểu BIGINT của thông báo (PK; AUTO_INCREMENT) |
| `user_id` | `int(11)` | Khóa ngoại (FK → users.id), mã tài khoản người nhận thông báo (FK → users.id; NOT NULL) |
| `nguoi_gui_id` | `int(11)` | Khóa ngoại (FK → users.id), mã tài khoản người gửi (NULL nếu hệ thống tự động phát) (FK → users.id) |
| `vai_tro_nguoi_nhan` | `enum('admin','faculty_manager','teacher','student')` | Vai trò của người nhận (admin, faculty_manager, teacher, student) (NOT NULL) |
| `tieu_de` | `varchar(255)` | Tiêu đề ngắn gọn hiển thị trên thanh thông báo và Push Notification (NOT NULL) |
| `noi_dung` | `text` | Nội dung chi tiết của thông báo (NOT NULL) |
| `loai_thong_bao` | `varchar(50)` | Phân loại thông báo (DIEM_DANH, LICH_THI, BANG_DIEM, HOC_PHI, CANH_BAO, HE_THONG...) (NOT NULL) |
| `muc_do_uu_tien` | `enum('LOW','NORMAL','HIGH','URGENT')` | Mức độ ưu tiên hiển thị: LOW, NORMAL, HIGH, URGENT (Default: NORMAL) |
| `duong_dan_dieu_huong` | `varchar(255)` | Đường dẫn nội bộ (route Frontend) điều hướng khi người dùng bấm vào thông báo |
| `du_lieu_phu` | `longtext` | Chuỗi JSON chứa metadata đi kèm (mã buổi học, mã lớp học phần, mã ca thi...) |
| `da_doc` | `tinyint(1)` | Trạng thái đã đọc của người nhận (0: Chưa đọc, 1: Đã đọc) (Default: 0) |
| `thoi_gian_doc` | `datetime` | Thời điểm người nhận mở xem thông báo |
| `created_at` | `timestamp` | Thời điểm phát sinh thông báo (NOT NULL; Default: current_timestamp()) |

### Nhóm 2: Cấu trúc Tổ chức và Chương trình Đào tạo

*Bảng 3.32. Bảng `khoa` — Khoa đào tạo và định mức học phí (khoa)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của khoa đào tạo (PK; AUTO_INCREMENT) |
| `ma_khoa` | `varchar(20)` | Mã khoa duy nhất (UNIQUE, VD: CNTT, KT, KTMT) (UNIQUE; NOT NULL) |
| `ten_khoa` | `varchar(100)` | Tên đầy đủ của khoa chuyên môn (NOT NULL) |
| `mo_ta` | `text` | Mô tả giới thiệu chức năng và định hướng đào tạo của khoa |
| `created_at` | `timestamp` | Thời điểm khởi tạo bản ghi khoa (NOT NULL; Default: current_timestamp()) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi khoa (Default: 0) |
| `so_dien_thoai` | `varchar(20)` | Số điện thoại văn phòng khoa |
| `email` | `varchar(100)` | Địa chỉ email liên hệ chính thức của khoa |
| `van_phong` | `varchar(100)` | Địa chỉ phòng làm việc / văn phòng khoa |
| `truong_khoa` | `varchar(100)` | Họ tên Trưởng khoa phụ trách |
| `is_active` | `tinyint(1)` | Trạng thái hoạt động của khoa (1: Hoạt động, 0: Tạm dừng) (NOT NULL; Default: 1) |
| `hoc_phi_ky_chuan` | `decimal(12,2)` | Mức học phí chuẩn trọn gói theo học kỳ của khoa (VNĐ) (Default: 11800000.00) |
| `don_gia_tin_chi` | `decimal(12,2)` | Đơn giá học phí trên mỗi tín chỉ (VNĐ/tín chỉ) (Default: 450000.00) |
| `phi_bhyt` | `decimal(12,2)` | Mức thu bảo hiểm y tế sinh viên mặc định (VNĐ) (Default: 632000.00) |
| `cau_hinh_khoan_thu` | `longtext` | Chuỗi JSON lưu cấu hình chi tiết các khoản thu bổ sung theo khoa |

*Bảng 3.33. Bảng `nganh_hoc` — Ngành đào tạo (nganh_hoc)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của ngành đào tạo (PK; AUTO_INCREMENT) |
| `khoa_id` | `int(11)` | Khóa ngoại (FK → khoa.id), khoa trực tiếp quản lý ngành đào tạo (FK → khoa.id; NOT NULL) |
| `ma_nganh` | `varchar(20)` | Mã ngành tuyển sinh quốc gia duy nhất (UNIQUE, VD: 7480201) (UNIQUE; NOT NULL) |
| `ten_nganh` | `varchar(100)` | Tên đầy đủ của ngành đào tạo (NOT NULL) |
| `thoi_gian_dao_tao_nam` | `int(11)` | Thời gian đào tạo chuẩn theo thiết kế (mặc định: 4 năm) (Default: 4) |
| `tong_tin_chi_yeu_cau` | `int(11)` | Tổng số tín chỉ tích lũy tối thiểu để xét tốt nghiệp (mặc định: 135) (Default: 135) |
| `is_active` | `tinyint(1)` | Trạng thái mở tuyển sinh/đào tạo của ngành (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi ngành học (Default: 0) |
| `created_at` | `timestamp` | Thời điểm khởi tạo bản ghi ngành học (NOT NULL; Default: current_timestamp()) |

*Bảng 3.34. Bảng `khoa_hoc` — Khóa học / Niên khóa tuyển sinh (khoa_hoc)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của khóa học (PK; AUTO_INCREMENT) |
| `ma_khoa_hoc` | `varchar(20)` | Mã khóa tuyển sinh duy nhất (UNIQUE, VD: K23, K24, K25) (UNIQUE; NOT NULL) |
| `ten_khoa_hoc` | `varchar(120)` | Tên hiển thị đầy đủ của khóa học (VD: Khóa 23 - Đại học Chính quy) (NOT NULL) |
| `nam_nhap_hoc` | `int(11)` | Năm bắt đầu nhập học của khóa (VD: 2023) (NOT NULL) |
| `nam_tot_nghiep` | `int(11)` | Năm dự kiến tốt nghiệp của khóa (VD: 2027) (NOT NULL) |
| `nien_khoa` | `varchar(20)` | Chuỗi niên khóa duy nhất (UNIQUE, VD: 2023-2027) (UNIQUE; NOT NULL) |
| `trang_thai` | `enum('DangTuyenSinh','DangDaoTao','DaTotNghiep')` | Trạng thái vòng đời khóa: DangTuyenSinh, DangDaoTao, DaTotNghiep (NOT NULL; Default: DangDaoTao) |
| `ghi_chu` | `text` | Ghi chú nghiệp vụ bổ sung về khóa tuyển sinh |
| `is_active` | `tinyint(1)` | Trạng thái kích hoạt khóa học (1: Hoạt động, 0: Ẩn) (NOT NULL; Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi khóa học (NOT NULL; Default: 0) |
| `created_at` | `timestamp` | Thời điểm tạo bản ghi (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `timestamp` | Thời điểm cập nhật bản ghi gần nhất (NOT NULL; Default: current_timestamp()) |

*Bảng 3.35. Bảng `lop` — Lớp sinh hoạt / Lớp hành chính (lop)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của lớp sinh hoạt (PK; AUTO_INCREMENT) |
| `khoa_id` | `int(11)` | Khóa ngoại (FK → khoa.id), khoa quản lý lớp sinh hoạt (FK → khoa.id; NOT NULL) |
| `ma_lop` | `varchar(30)` | Mã lớp sinh hoạt duy nhất (UNIQUE, VD: K23CNT1) (UNIQUE; NOT NULL) |
| `ten_lop` | `varchar(100)` | Tên đầy đủ của lớp sinh hoạt (NOT NULL) |
| `ma_nganh` | `varchar(20)` | Mã ngành đào tạo tương ứng của lớp (mặc định: 7480201) (Default: 7480201) |
| `ten_nganh` | `varchar(100)` | Tên ngành đào tạo hiển thị của lớp (Default: Công nghệ thông tin) |
| `khoa_hoc` | `varchar(20)` | Chuỗi tên khóa học (VD: K23) (NOT NULL) |
| `khoa_hoc_id` | `int(11)` | Khóa ngoại (FK → khoa_hoc.id), liên kết chuẩn hóa tới bảng khóa học (FK → khoa_hoc.id) |
| `he_dao_tao` | `varchar(50)` | Hệ đào tạo của lớp (mặc định: Đại học chính quy) (Default: Đại học chính quy) |
| `is_active` | `tinyint(1)` | Trạng thái hoạt động của lớp sinh hoạt (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi lớp (Default: 0) |
| `created_at` | `timestamp` | Thời điểm khởi tạo lớp (NOT NULL; Default: current_timestamp()) |

*Bảng 3.36. Bảng `hoc_ky` — Học kỳ và năm học (hoc_ky)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của học kỳ (PK; AUTO_INCREMENT) |
| `ma_hoc_ky` | `varchar(20)` | Mã học kỳ duy nhất (UNIQUE, VD: HK1_2025_2026) (UNIQUE; NOT NULL) |
| `ten_hoc_ky` | `varchar(50)` | Tên hiển thị của học kỳ (VD: Học kỳ 1 năm học 2025-2026) (NOT NULL) |
| `nam_hoc` | `varchar(20)` | Chuỗi năm học tương ứng (VD: 2025-2026) (NOT NULL) |
| `ngay_bat_dau` | `date` | Ngày bắt đầu chính thức của học kỳ |
| `ngay_ket_thuc` | `date` | Ngày kết thúc chính thức của học kỳ |
| `is_active` | `tinyint(1)` | Đánh dấu học kỳ hiện hành đang hoạt động (1: Đang hoạt động, 0: Đã đóng) (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi học kỳ (Default: 0) |

*Bảng 3.37. Bảng `mon_hoc` — Danh mục Môn học (mon_hoc)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của môn học (PK; AUTO_INCREMENT) |
| `khoa_id` | `int(11)` | Khóa ngoại (FK → khoa.id), khoa chuyên môn phụ trách môn học (FK → khoa.id; NOT NULL) |
| `ma_mon` | `varchar(20)` | Mã học phần duy nhất toàn trường (UNIQUE, VD: INT3306) (UNIQUE; NOT NULL) |
| `ten_mon` | `varchar(150)` | Tên đầy đủ của môn học / học phần (NOT NULL) |
| `so_tin_chi` | `int(11)` | Số tín chỉ của môn học (mặc định: 3) (NOT NULL; Default: 3) |
| `so_buoi_hoc` | `tinyint(4)` | Tổng số buổi học theo kế hoạch chuẩn (mặc định: 15 buổi) (NOT NULL; Default: 15) |
| `ty_le_chuyen_can` | `float` | Trọng số điểm chuyên cần mặc định (mặc định: 0.1 tức 10%) (NOT NULL; Default: 0.1) |
| `ty_le_giua_ky` | `float` | Trọng số điểm giữa kỳ mặc định (mặc định: 0.3 tức 30%) (NOT NULL; Default: 0.3) |
| `ty_le_cuoi_ky` | `float` | Trọng số điểm cuối kỳ mặc định (mặc định: 0.6 tức 60%) (NOT NULL; Default: 0.6) |
| `so_tiet` | `int(11)` | Tổng số tiết học của môn học (mặc định: 45 tiết) (Default: 45) |
| `loai_mon` | `enum('LyThuyet','ThucHanh','DoAn')` | Phân loại môn học: LyThuyet (Lý thuyết), ThucHanh (Thực hành), DoAn (Đồ án) (Default: LyThuyet) |
| `khong_tinh_tbc` | `tinyint(1)` | Cờ đánh dấu môn điều kiện không tính vào điểm trung bình chung GPA/CPA (GDTC, GDQP...) (NOT NULL; Default: 0) |
| `is_active` | `tinyint(1)` | Trạng thái lưu hành của môn học trong danh mục (NOT NULL; Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi môn học (Default: 0) |

*Bảng 3.38. Bảng `chuong_trinh_dao_tao` — Khung Chương trình đào tạo (chuong_trinh_dao_tao)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của khung chương trình đào tạo (PK; AUTO_INCREMENT) |
| `khoa_id` | `int(11)` | Khóa ngoại (FK → khoa.id), khoa ban hành khung chương trình đào tạo (FK → khoa.id; NOT NULL) |
| `nganh_hoc_id` | `int(11)` | Khóa ngoại (FK → nganh_hoc.id), ngành đào tạo áp dụng khung CTĐT (FK → nganh_hoc.id; Default: 1) |
| `nganh_hoc_ten` | `varchar(100)` | Tên ngành đào tạo lưu kèm để tối ưu hiển thị tra cứu (NOT NULL; Default: Công nghệ thông tin) |
| `ma_ctdt` | `varchar(50)` | Mã định danh duy nhất của chương trình đào tạo (UNIQUE) (UNIQUE; NOT NULL) |
| `ten_ctdt` | `varchar(255)` | Tên đầy đủ của khung chương trình đào tạo (NOT NULL) |
| `khoa_tuyen_sinh` | `varchar(20)` | Khóa tuyển sinh áp dụng khung CTĐT (VD: K23, K24) (NOT NULL) |
| `he_dao_tao` | `varchar(50)` | Hệ đào tạo áp dụng (mặc định: Đại học chính quy) (Default: Đại học chính quy 25) |
| `chuyen_nganh` | `varchar(100)` | Tên chuyên ngành hẹp (nếu có) (Default: Chuyên Ngành Chính) |
| `tong_tin_chi_yeu_cau` | `int(11)` | Tổng số tín chỉ bắt buộc tích lũy để tốt nghiệp (mặc định: 135) (Default: 135) |
| `nam_ban_hanh` | `int(11)` | Năm ban hành khung chương trình đào tạo (Default: 2023) |
| `quyet_dinh_ban_hanh` | `varchar(100)` | Số quyết định phê duyệt ban hành của Hiệu trưởng |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi CTĐT (Default: 0) |
| `is_active` | `tinyint(1)` | Trạng thái hiệu lực của khung CTĐT (NOT NULL; Default: 1) |
| `created_at` | `datetime` | Thời điểm khởi tạo khung CTĐT (NOT NULL; Default: current_timestamp()) |

*Bảng 3.39. Bảng `ctdt_hoc_phan` — Chi tiết Học phần trong khung CTĐT (ctdt_hoc_phan)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của mục học phần trong CTĐT (PK; AUTO_INCREMENT) |
| `chuong_trinh_dao_tao_id` | `int(11)` | Khóa ngoại (FK → chuong_trinh_dao_tao.id), khung CTĐT sở hữu học phần này (FK → chuong_trinh_dao_tao.id; NOT NULL) |
| `mon_hoc_id` | `int(11)` | Khóa ngoại (FK → mon_hoc.id), môn học được đưa vào khung CTĐT (FK → mon_hoc.id; NOT NULL) |
| `hoc_ky_goi_y` | `int(11)` | Học kỳ dự kiến theo tiến độ đào tạo chuẩn (từ học kỳ 1 đến 8) (NOT NULL; Default: 1) |
| `khoi_kien_thuc` | `enum('DaiCuong','CoSoNganh','ChuyenNganh','TotNghiep')` | Khối kiến thức: DaiCuong, CoSoNganh, ChuyenNganh, TotNghiep (Default: CoSoNganh) |
| `loai_hoc_phan` | `enum('BatBuoc','TuChon')` | Tính chất học phần: BatBuoc (Bắt buộc) hoặc TuChon (Tự chọn) (Default: BatBuoc) |
| `so_tiet` | `int(11)` | Số tiết phân bổ cho học phần trong khung CTĐT (mặc định: 45) (Default: 45) |
| `dieu_kien_tien_quyet` | `varchar(200)` | Mô tả văn bản điều kiện học trước / tiên quyết |
| `nhom_tu_chon` | `varchar(20)` | Mã nhóm học phần tự chọn (VD: TC1, TC2) |
| `ghi_chu` | `varchar(255)` | Ghi chú triển khai giảng dạy học phần |
| `de_cuong_url` | `varchar(255)` | Đường dẫn tệp đề cương chi tiết học phần |
| `mon_tien_quyet_id` | `int(11)` | Khóa ngoại (FK → mon_hoc.id), mã môn học tiên quyết bắt buộc phải qua trước (FK → mon_hoc.id) |
| `mon_song_hanh_id` | `int(11)` | Khóa ngoại (FK → mon_hoc.id), mã môn học song hành đăng ký cùng kỳ (FK → mon_hoc.id) |

### Nhóm 3: Lớp học phần, Điểm danh Face AI + GPS và Khảo thí

*Bảng 3.40. Bảng `lop_hoc_phan` — Lớp học phần và quy trình phê duyệt điểm (lop_hoc_phan)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của lớp học phần (PK; AUTO_INCREMENT) |
| `mon_hoc_id` | `int(11)` | Khóa ngoại (FK → mon_hoc.id), môn học được mở giảng dạy (FK → mon_hoc.id; NOT NULL) |
| `hoc_ky_id` | `int(11)` | Khóa ngoại (FK → hoc_ky.id), học kỳ tổ chức giảng dạy (FK → hoc_ky.id; NOT NULL; Default: 1) |
| `giang_vien_id` | `int(11)` | Khóa ngoại (FK → tk_khoa_&_giang_vien.id), giảng viên phụ trách giảng dạy (FK → tk_khoa_&_giang_vien.id; NOT NULL) |
| `ma_lhp` | `varchar(50)` | Mã lớp học phần duy nhất (UNIQUE, VD: LHP_INT3306_01) (UNIQUE; NOT NULL) |
| `ten_lhp` | `varchar(150)` | Tên hiển thị của lớp học phần (NOT NULL) |
| `hoc_ky` | `varchar(20)` | Mã ngắn học kỳ (VD: HK1, HK2) (NOT NULL; Default: HK1) |
| `nam_hoc` | `varchar(20)` | Năm học triển khai (VD: 2025-2026) (NOT NULL; Default: 2024-2025) |
| `ngay_bat_dau` | `date` | Ngày bắt đầu giảng dạy của lớp học phần |
| `ngay_ket_thuc` | `date` | Ngày kết thúc giảng dạy của lớp học phần |
| `phong_hoc_mac_dinh` | `varchar(50)` | Phòng học mặc định của lớp (VD: P.302) (Default: P.302) |
| `so_luong_toi_da` | `int(11)` | Sĩ số sinh viên đăng ký tối đa cho phép (mặc định: 60) (Default: 60) |
| `ty_le_chuyen_can` | `float` | Trọng số điểm chuyên cần tùy chỉnh riêng cho lớp (nếu khác môn học) |
| `ty_le_giua_ky` | `float` | Trọng số điểm giữa kỳ tùy chỉnh riêng cho lớp |
| `ty_le_cuoi_ky` | `float` | Trọng số điểm cuối kỳ tùy chỉnh riêng cho lớp |
| `trang_thai_nhap_diem` | `enum('ChuaNhap','DangNhap','ChoKhoaDuyet','KhoaDaDuyet','DaCongBo','DaKhoa')` | Trạng thái luồng duyệt điểm: ChuaNhap, DangNhap, ChoKhoaDuyet, KhoaDaDuyet, DaCongBo, DaKhoa (NOT NULL; Default: ChuaNhap) |
| `ngay_nop_diem` | `datetime` | Thời điểm giảng viên nộp bảng điểm lên Khoa |
| `ngay_duyet_diem` | `datetime` | Thời điểm Quản lý Khoa phê duyệt bảng điểm |
| `nguoi_duyet_id` | `int(11)` | Mã tài khoản cán bộ phê duyệt / công bố bảng điểm |
| `ghi_chu_duyet` | `text` | Nhận xét hoặc lý do từ chối khi duyệt bảng điểm |
| `han_nhap_diem` | `date` | Hạn chót giảng viên phải hoàn tất nhập điểm học phần |
| `is_active` | `tinyint(1)` | Trạng thái hoạt động của lớp học phần (Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi lớp học phần (Default: 0) |
| `created_at` | `timestamp` | Thời điểm mở lớp học phần (NOT NULL; Default: current_timestamp()) |

*Bảng 3.41. Bảng `dang_ky_hoc_phan` — Đăng ký học phần, Bảng điểm và Check-in Thi (dang_ky_hoc_phan)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của bản ghi đăng ký học phần (PK; AUTO_INCREMENT) |
| `sinh_vien_id` | `int(11)` | Khóa ngoại (FK → sinh_vien.id), sinh viên đăng ký theo học (FK → sinh_vien.id; NOT NULL) |
| `lop_hoc_phan_id` | `int(11)` | Khóa ngoại (FK → lop_hoc_phan.id), lớp học phần sinh viên tham gia (FK → lop_hoc_phan.id; NOT NULL) |
| `ngay_dang_ky` | `timestamp` | Thời điểm sinh viên được ghi danh vào lớp học phần (NOT NULL; Default: current_timestamp()) |
| `dieu_kien_du_thi` | `tinyint(1)` | Trạng thái đủ điều kiện dự thi cuối kỳ (1: Đủ điều kiện, 0: Cấm thi) (Default: 1) |
| `phuong_thuc` | `varchar(50)` | Hình thức ghi danh (Online, AdminAssign, Import...) (Default: Online) |
| `diem_chuyen_can` | `float` | Điểm chuyên cần thang 10 (tự động tính từ lịch sử điểm danh hoặc bài kiểm tra) |
| `diem_giua_ky` | `float` | Điểm kiểm tra giữa kỳ thang 10 (có thể đồng bộ từ bài kiểm tra trực tuyến) |
| `diem_cuoi_ky` | `float` | Điểm thi kết thúc học phần thang 10 |
| `diem_tong_ket_he10` | `float` | Điểm tổng kết học phần quy đổi thang điểm 10 |
| `diem_tong_ket_he4` | `float` | Điểm tổng kết quy đổi thang điểm 4 phục vụ tính GPA/CPA |
| `diem_chu` | `varchar(5)` | Điểm chữ tương ứng (A, B+, B, C+, C, D+, D, F) |
| `ket_qua` | `enum('ChuaXet','Dat','KhongDat')` | Kết quả xét đạt học phần: ChuaXet, Dat, KhongDat (Default: ChuaXet) |
| `ngay_thi` | `date` | Ngày thi dự kiến của sinh viên (đồng bộ theo ca thi) |
| `gio_thi` | `time` | Giờ bắt đầu thi của sinh viên |
| `phong_thi` | `varchar(50)` | Tên phòng thi được phân bổ |
| `so_bao_danh` | `varchar(20)` | Số báo danh của thí sinh trong ca thi |
| `ghi_chu` | `varchar(255)` | Ghi chú học vụ hoặc ghi chú xử lý ngoại lệ phòng thi |
| `ca_thi_id` | `int(11)` | Khóa ngoại (FK → ca_thi.id), ca thi cuối kỳ được phân công cho sinh viên (FK → ca_thi.id) |
| `vi_tri_ngoi` | `varchar(50)` | Vị trí chỗ ngồi / số bàn trên sơ đồ phòng thi |
| `thoi_gian_checkin_thi` | `datetime` | Thời điểm thí sinh check-in xác thực khuôn mặt vào phòng thi |
| `similarity_score_thi` | `float` | Điểm tương đồng Cosine Similarity từ Face AI khi vào phòng thi |
| `captured_image_url_thi` | `varchar(255)` | Đường dẫn ảnh chụp đối chứng từ camera phòng thi |
| `trang_thai_thi` | `enum('not_checkin','checkin','suspicious')` | Trạng thái kiểm soát thí sinh: not_checkin (Chưa vào), checkin (Hợp lệ), suspicious (Khả nghi) (Default: not_checkin) |

*Bảng 3.42. Bảng `buoi_hoc` — Buổi học và quản lý phiên điểm danh (buoi_hoc)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của buổi học (PK; AUTO_INCREMENT) |
| `lop_hoc_phan_id` | `int(11)` | Khóa ngoại (FK → lop_hoc_phan.id), lớp học phần có buổi học này (FK → lop_hoc_phan.id; NOT NULL) |
| `ngay_hoc` | `date` | Ngày diễn ra buổi học (NOT NULL) |
| `ca_hoc` | `varchar(100)` | Tên ca học và khung giờ hiển thị (mặc định: Ca 1 (07:00 - 09:15)) (NOT NULL; Default: Ca 1 (07:00 - 09:15)) |
| `gio_bat_dau` | `time` | Giờ bắt đầu buổi học (NOT NULL; Default: 07:30:00) |
| `gio_ket_thuc` | `time` | Giờ kết thúc buổi học (NOT NULL; Default: 11:30:00) |
| `phong_hoc` | `varchar(50)` | Phòng học tổ chức buổi học (mặc định: P.302) (Default: P.302) |
| `chu_de_bai_hoc` | `varchar(255)` | Nội dung, chủ đề giảng dạy của buổi học |
| `trang_thai_diem_danh` | `enum('ChuaDiemDanh','DangDiemDanh','DaDong')` | Trạng thái phiên điểm danh: ChuaDiemDanh, DangDiemDanh, DaDong (Default: ChuaDiemDanh) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi buổi học (NOT NULL; Default: 0) |
| `is_active` | `tinyint(1)` | Cờ kích hoạt cho phép thực hiện điểm danh buổi học (NOT NULL; Default: 1) |
| `ghi_chu` | `text` | Ghi chú của giảng viên về buổi học |

*Bảng 3.43. Bảng `lich_su_diem_danh` — Lịch sử điểm danh Face AI và duyệt thủ công (lich_su_diem_danh)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `bigint(20)` | Khóa chính (PK), mã định danh tự tăng kiểu BIGINT của lượt điểm danh (PK; AUTO_INCREMENT) |
| `buoi_hoc_id` | `int(11)` | Khóa ngoại (FK → buoi_hoc.id), buổi học thực hiện điểm danh (FK → buoi_hoc.id; NOT NULL) |
| `sinh_vien_id` | `int(11)` | Khóa ngoại (FK → sinh_vien.id), sinh viên được ghi nhận điểm danh (FK → sinh_vien.id; NOT NULL) |
| `thoi_gian_checkin` | `datetime` | Thời điểm chính xác sinh viên hoàn tất check-in |
| `similarity_score` | `float` | Độ tương đồng Cosine Similarity giữa ảnh check-in và vector khuôn mặt mẫu |
| `captured_image_url` | `varchar(255)` | Đường dẫn lưu trữ ảnh chụp minh chứng tại thời điểm điểm danh |
| `trang_thai` | `enum('Present','Late','Absent')` | Trạng thái chuyên cần: Present (Có mặt), Late (Đi muộn), Absent (Vắng mặt) (NOT NULL; Default: Absent) |
| `phuong_thuc` | `enum('FaceAI','Manual_Override')` | Phương thức ghi nhận: FaceAI (Tự động AI + GPS) hoặc Manual_Override (Giảng viên duyệt tay) (NOT NULL; Default: FaceAI) |

*Bảng 3.44. Bảng `ca_thi` — Ca thi và giám sát phòng thi (ca_thi)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của ca thi (PK; AUTO_INCREMENT) |
| `mon_hoc_id` | `int(11)` | Khóa ngoại (FK → mon_hoc.id), môn học tổ chức thi (FK → mon_hoc.id; NOT NULL) |
| `hoc_ky_id` | `int(11)` | Khóa ngoại (FK → hoc_ky.id), học kỳ tổ chức kỳ thi (FK → hoc_ky.id; NOT NULL) |
| `giang_vien_id` | `int(11)` | Khóa ngoại (FK → tk_khoa_&_giang_vien.id), giảng viên / cán bộ coi thi được phân công (FK → tk_khoa_&_giang_vien.id) |
| `ngay_thi` | `date` | Ngày diễn ra ca thi (NOT NULL) |
| `gio_bat_dau` | `time` | Giờ bắt đầu làm bài thi (NOT NULL) |
| `gio_ket_thuc` | `time` | Giờ kết thúc ca thi (NOT NULL) |
| `phong_thi` | `varchar(50)` | Tên phòng thi cụ thể (VD: P.401, Hội trường A) (NOT NULL) |
| `is_active` | `tinyint(1)` | Trạng thái mở cổng check-in Face AI phòng thi (1: Đang mở, 0: Đã đóng) (NOT NULL; Default: 1) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bản ghi ca thi (NOT NULL; Default: 0) |

*Bảng 3.45. Bảng `dia_diem_gps` — Danh mục địa điểm và hàng rào GPS Geofencing (dia_diem_gps)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của địa điểm GPS (PK; AUTO_INCREMENT) |
| `ten_dia_diem` | `varchar(255)` | Tên cơ sở đào tạo / tòa nhà giảng đường (VD: Cơ sở chính ĐH Nguyễn Trãi) (NOT NULL) |
| `dia_chi` | `varchar(500)` | Địa chỉ hành chính chi tiết của địa điểm (NOT NULL) |
| `vi_do` | `decimal(10,7)` | Tọa độ vĩ độ mốc (Latitude) với độ chính xác 7 chữ số thập phân (NOT NULL) |
| `kinh_do` | `decimal(10,7)` | Tọa độ kinh độ mốc (Longitude) với độ chính xác 7 chữ số thập phân (NOT NULL) |
| `ban_kinh_met` | `int(11)` | Bán kính hàng rào địa lý Geofencing hợp lệ tính bằng mét (mặc định: 150m) (NOT NULL; Default: 150) |
| `ghi_chu` | `text` | Ghi chú mô tả phạm vi áp dụng của địa điểm |
| `is_active` | `tinyint(1)` | Đánh dấu địa điểm đang được kích hoạt áp dụng cho công thức Haversine (1: Đang dùng) (NOT NULL; Default: 0) |
| `created_at` | `timestamp` | Thời điểm thêm địa điểm GPS (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `timestamp` | Thời điểm cập nhật tọa độ/bán kính gần nhất (NOT NULL; Default: current_timestamp()) |

### Nhóm 4: Học trực tuyến, Đánh giá và Giám sát AI Proctoring

*Bảng 3.46. Bảng `bai_tap_kiem_tra` — Bài tập và Bài kiểm tra trực tuyến AI Proctoring (bai_tap_kiem_tra)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của bài tập / bài kiểm tra trực tuyến (PK; AUTO_INCREMENT) |
| `lop_hoc_phan_id` | `int(11)` | Khóa ngoại (FK → lop_hoc_phan.id), lớp học phần giao bài kiểm tra (FK → lop_hoc_phan.id; NOT NULL) |
| `giang_vien_id` | `int(11)` | Khóa ngoại (FK → tk_khoa_&_giang_vien.id), giảng viên tạo và quản lý bài kiểm tra (FK → tk_khoa_&_giang_vien.id; NOT NULL) |
| `tieu_de` | `varchar(255)` | Tiêu đề bài tập hoặc bài kiểm tra trực tuyến (NOT NULL) |
| `mo_ta` | `text` | Hướng dẫn làm bài, yêu cầu và quy định bài kiểm tra |
| `loai_bai` | `enum('TracNghiem','TuLuan','HonHop')` | Hình thức câu hỏi: TracNghiem (Trắc nghiệm), TuLuan (Tự luận), HonHop (Hỗn hợp) (NOT NULL; Default: TracNghiem) |
| `hang_muc_diem` | `enum('ChuyenCan','GiuaKy','Khac')` | Cột điểm liên kết đồng bộ vào bảng điểm: ChuyenCan, GiuaKy, Khac (NOT NULL; Default: GiuaKy) |
| `thoi_luong_phut` | `int(11)` | Thời gian làm bài giới hạn tính bằng phút (mặc định: 30 phút) (NOT NULL; Default: 30) |
| `thoi_gian_mo` | `datetime` | Thời điểm bắt đầu cho phép sinh viên truy cập làm bài |
| `thoi_gian_dong` | `datetime` | Thời điểm đóng bài kiểm tra, ngừng nhận lượt làm bài mới |
| `so_lan_lam_toi_da` | `int(11)` | Số lượt làm bài tối đa cho mỗi sinh viên (mặc định: 1 lần) (NOT NULL; Default: 1) |
| `che_do_face_ai` | `enum('Off','VerifyStart','FullProctoring')` | Chế độ giám sát Face AI: Off (Tắt), VerifyStart (Xác thực đầu giờ), FullProctoring (Giám sát liên tục) (NOT NULL; Default: FullProctoring) |
| `che_do_xu_ly_vi_pham` | `enum('FlagForReview','AutoSubmit')` | Cơ chế xử lý khi vượt ngưỡng vi phạm: FlagForReview (Gắn cờ duyệt) hoặc AutoSubmit (Tự động thu bài) (NOT NULL; Default: FlagForReview) |
| `gioi_han_vi_pham` | `int(11)` | Số lần vi phạm tối đa trước khi kích hoạt xử lý (mặc định: 5 lần) (NOT NULL; Default: 5) |
| `xao_tron_cau_hoi` | `tinyint(1)` | Bật/tắt chế độ trộn ngẫu nhiên thứ tự câu hỏi và đáp án (1: Bật, 0: Tắt) (NOT NULL; Default: 1) |
| `cho_xem_dap_an` | `tinyint(1)` | Cho phép sinh viên xem đáp án chi tiết sau khi nộp bài (1: Cho phép, 0: Ẩn) (NOT NULL; Default: 1) |
| `tong_diem` | `decimal(5,2)` | Thang tổng điểm tối đa của bài kiểm tra (mặc định: 10.00) (NOT NULL; Default: 10.00) |
| `trang_thai` | `enum('Nhap','DaMo','DaDong')` | Trạng thái phát hành bài kiểm tra: Nhap (Nháp), DaMo (Đang mở), DaDong (Đã đóng) (NOT NULL; Default: DaMo) |
| `is_deleted` | `tinyint(1)` | Cờ xóa mềm bài kiểm tra (NOT NULL; Default: 0) |
| `created_at` | `datetime` | Thời điểm tạo bài kiểm tra (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `datetime` | Thời điểm chỉnh sửa bài kiểm tra gần nhất (NOT NULL; Default: current_timestamp()) |

*Bảng 3.47. Bảng `bai_lam_sinh_vien` — Bài làm sinh viên và điểm trung thực AI Proctoring (bai_lam_sinh_vien)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của lượt làm bài (PK; AUTO_INCREMENT) |
| `bai_tap_id` | `int(11)` | Khóa ngoại (FK → bai_tap_kiem_tra.id), bài kiểm tra sinh viên đang thực hiện (FK → bai_tap_kiem_tra.id; NOT NULL) |
| `sinh_vien_id` | `int(11)` | Khóa ngoại (FK → sinh_vien.id), sinh viên thực hiện lượt làm bài (FK → sinh_vien.id; NOT NULL) |
| `lan_thu` | `int(11)` | Số thứ tự lần làm bài của sinh viên đối với bài kiểm tra đó (mặc định: 1) (NOT NULL; Default: 1) |
| `thoi_gian_bat_dau` | `datetime` | Thời điểm sinh viên bắt đầu bấm làm bài (NOT NULL; Default: current_timestamp()) |
| `thoi_gian_nop` | `datetime` | Thời điểm sinh viên nộp bài hoặc hệ thống tự động thu bài |
| `cau_tra_loi_json` | `longtext` | Chuỗi JSON lưu toàn bộ phương án lựa chọn và bài tự luận đã nộp |
| `nhan_xet_giang_vien` | `text` | Nhận xét, phản hồi chấm bài của giảng viên |
| `diem_trac_nghiem` | `decimal(5,2)` | Điểm phần trắc nghiệm do hệ thống chấm tự động |
| `diem_tu_luan` | `decimal(5,2)` | Điểm phần tự luận do giảng viên chấm thủ công |
| `tong_diem` | `decimal(5,2)` | Tổng điểm cuối cùng của lượt làm bài |
| `trang_thai` | `enum('DangLam','DaNop','DaCham','BiDinhChi')` | Trạng thái lượt làm bài: DangLam, DaNop, DaCham, BiDinhChi (NOT NULL; Default: DangLam) |
| `start_face_similarity` | `decimal(5,4)` | Điểm tương đồng Cosine Face AI xác thực danh tính lúc bắt đầu làm bài |
| `integrity_score` | `int(11)` | Điểm trung thực bài thi (khởi tạo 100, bị trừ dần theo nhật ký vi phạm AI Proctoring) (NOT NULL; Default: 100) |
| `so_vi_pham` | `int(11)` | Tổng số sự kiện vi phạm phát hiện được (rời màn hình, nhiều mặt, sai người, chuyển tab...) (NOT NULL; Default: 0) |
| `da_dong_bo_bang_diem` | `tinyint(1)` | Cờ đánh dấu điểm đã được đồng bộ sang bảng dang_ky_hoc_phan (1: Đã đồng bộ, 0: Chưa) (NOT NULL; Default: 0) |
| `created_at` | `datetime` | Thời điểm khởi tạo bản ghi bài làm (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `datetime` | Thời điểm cập nhật bài làm / kết quả chấm gần nhất (NOT NULL; Default: current_timestamp()) |

### Nhóm 5: Quản lý Học vụ, Tài chính, Cấu hình và Tuyển sinh

*Bảng 3.48. Bảng `cong_no_hoc_phi` — Công nợ học phí và biên lai thanh toán (cong_no_hoc_phi)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `bigint(20)` | Khóa chính (PK), mã định danh tự tăng kiểu BIGINT của khoản công nợ học phí (PK; AUTO_INCREMENT) |
| `sinh_vien_id` | `int(11)` | Khóa ngoại (FK → sinh_vien.id), sinh viên phát sinh nghĩa vụ học phí (FK → sinh_vien.id; NOT NULL) |
| `hoc_ky_id` | `int(11)` | Khóa ngoại (FK → hoc_ky.id), học kỳ áp dụng khoản thu học phí (FK → hoc_ky.id; NOT NULL) |
| `khoan_thu` | `varchar(100)` | Tên khoản thu (mặc định: Học phí học kỳ, Phí BHYT, Học phí học lại...) (Default: Học phí học kỳ) |
| `dot` | `int(11)` | Đợt thu học phí trong học kỳ (mặc định: 1) (Default: 1) |
| `hoc_ky_nien_khoa` | `varchar(20)` | Ký hiệu học kỳ niên khóa hiển thị trên biên lai |
| `nam_hoc_nien_khoa` | `varchar(30)` | Ký hiệu năm học niên khóa hiển thị trên biên lai |
| `tong_tin_chi_dang_ky` | `int(11)` | Tổng số tín chỉ sinh viên đăng ký tính phí trong kỳ (NOT NULL; Default: 0) |
| `tong_hoc_phi_phai_nop` | `decimal(14,2)` | Tổng số tiền học phí phải nộp ban đầu (VNĐ) (NOT NULL; Default: 0.00) |
| `so_tien_mien_giam` | `decimal(14,2)` | Số tiền được xét miễn giảm / học bổng khấu trừ (VNĐ) (NOT NULL; Default: 0.00) |
| `so_tien_da_dong` | `decimal(14,2)` | Số tiền sinh viên đã thanh toán thực tế (VNĐ) (NOT NULL; Default: 0.00) |
| `so_tien_con_no` | `decimal(14,2)` | Số tiền còn phải nộp lại sau khấu trừ (VNĐ) (NOT NULL; Default: 0.00) |
| `han_chot_nop` | `date` | Ngày hạn chót hoàn thành nghĩa vụ nộp học phí |
| `trang_thai` | `enum('ChuaDong','DongMotPhan','DaHoanThanh','QuaHan','ChoKiemDuyet')` | Trạng thái thanh toán: ChuaDong, DongMotPhan, DaHoanThanh, QuaHan, ChoKiemDuyet (NOT NULL; Default: ChuaDong) |
| `ngay_nop_tien` | `datetime` | Thời điểm sinh viên thực hiện nộp tiền |
| `nguoi_xac_nhan_id` | `int(11)` | Khóa ngoại (FK → users.id), tài khoản cán bộ kế toán/quản trị xác nhận thu tiền (FK → users.id) |
| `ngay_xac_nhan` | `datetime` | Thời điểm cán bộ xác nhận hoàn tất giao dịch thu học phí |
| `so_bien_lai` | `varchar(100)` | Số biên lai thu tiền học phí |
| `so_hd_dien_tu` | `varchar(50)` | Số hóa đơn điện tử xuất cho sinh viên |
| `loai_giao_dich` | `enum('Thu','Chi')` | Loại phiếu giao dịch: Thu (Thu học phí) hoặc Chi (Hoàn trả học phí) (Default: Thu) |
| `ghi_chu_ke_toan` | `text` | Ghi chú nghiệp vụ của bộ phận kế toán |
| `created_at` | `datetime` | Thời điểm tạo khoản công nợ (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `datetime` | Thời điểm cập nhật công nợ gần nhất (NOT NULL; Default: current_timestamp()) |

*Bảng 3.49. Bảng `canh_bao_hoc_vu` — Cảnh báo học vụ và theo dõi khắc phục (canh_bao_hoc_vu)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của bản ghi cảnh báo học vụ (PK; AUTO_INCREMENT) |
| `sinh_vien_id` | `int(11)` | Khóa ngoại (FK → sinh_vien.id), sinh viên bị áp dụng cảnh báo học vụ (FK → sinh_vien.id; NOT NULL) |
| `hoc_ky_id` | `int(11)` | Khóa ngoại (FK → hoc_ky.id), học kỳ xét cảnh báo học vụ (FK → hoc_ky.id; NOT NULL) |
| `muc_canh_bao` | `enum('NhacNho','CanhBao_Muc1','CanhBao_Muc2','BuocThoiHoc')` | Mức độ xử lý: NhacNho, CanhBao_Muc1, CanhBao_Muc2, BuocThoiHoc (NOT NULL) |
| `ly_do` | `text` | Lý do chi tiết (GPA thấp dưới ngưỡng, nghỉ quá số buổi quy định, nợ tín chỉ...) (NOT NULL) |
| `so_quyet_dinh` | `varchar(100)` | Số hiệu quyết định hành chính ban hành cảnh báo |
| `ngay_ra_quyet_dinh` | `date` | Ngày ban hành quyết định cảnh báo học vụ |
| `nguoi_ky_id` | `int(11)` | Khóa ngoại (FK → users.id), tài khoản lãnh đạo/quản lý khoa lập hoặc ký duyệt cảnh báo (FK → users.id) |
| `trang_thai_khac_phuc` | `enum('DangTheoDoi','DaKhacPhuc','ThiHanhKyLuat')` | Tình trạng theo dõi: DangTheoDoi, DaKhacPhuc, ThiHanhKyLuat (NOT NULL; Default: DangTheoDoi) |
| `created_at` | `datetime` | Thời điểm ghi nhận cảnh báo vào hệ thống (NOT NULL; Default: current_timestamp()) |

*Bảng 3.50. Bảng `cai_dat_he_thong` — Cấu hình tham số toàn hệ thống (cai_dat_he_thong)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `khoa_cai_dat` | `varchar(100)` | Khóa chính (PK), tên khóa cấu hình duy nhất (VD: campus_lat, campus_lng, allowed_radius) (PK) |
| `gia_tri` | `text` | Giá trị cấu hình tương ứng (lưu dạng chuỗi hoặc JSON) (NOT NULL) |
| `mo_ta` | `varchar(255)` | Mô tả ý nghĩa và phạm vi tác động của tham số cấu hình |
| `updated_at` | `timestamp` | Thời điểm quản trị viên thay đổi tham số cấu hình gần nhất (NOT NULL; Default: current_timestamp()) |

*Bảng 3.51. Bảng `marketing_leads` — Đăng ký tư vấn tuyển sinh (marketing_leads)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của yêu cầu tư vấn tuyển sinh (PK; AUTO_INCREMENT) |
| `full_name` | `varchar(255)` | Họ và tên người đăng ký nhận tư vấn (thí sinh / phụ huynh) (NOT NULL) |
| `phone` | `varchar(50)` | Số điện thoại liên hệ tư vấn (NOT NULL) |
| `email` | `varchar(255)` | Địa chỉ email của người đăng ký tư vấn |
| `role_type` | `varchar(50)` | Đối tượng đăng ký tư vấn (mặc định: student, parent...) (Default: student) |
| `khoa_id` | `int(11)` | Mã khoa đào tạo được quan tâm để phân tuyến về Quản lý Khoa chăm sóc |
| `ten_khoa` | `varchar(150)` | Tên khoa đào tạo quan tâm lưu kèm |
| `major_interest` | `varchar(255)` | Ngành học cụ thể mà thí sinh quan tâm |
| `province` | `varchar(255)` | Tỉnh / Thành phố cư trú của thí sinh |
| `question` | `text` | Nội dung câu hỏi hoặc nhu cầu tư vấn tuyển sinh |
| `status` | `varchar(50)` | Trạng thái chăm sóc hồ sơ tư vấn (mặc định: new, contacted, enrolled, closed) (Default: new) |
| `notes` | `text` | Ghi chú quá trình liên hệ chăm sóc của cán bộ tuyển sinh |
| `created_at` | `timestamp` | Thời điểm tiếp nhận yêu cầu tư vấn từ trang chủ (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `timestamp` | Thời điểm cập nhật trạng thái chăm sóc gần nhất (NOT NULL; Default: current_timestamp()) |

*Bảng 3.52. Bảng `marketing_testimonials` — Cảm nhận và Đánh giá trang chủ (marketing_testimonials)*

| Trường | Kiểu dữ liệu | Mô tả |
| --- | --- | --- |
| `id` | `int(11)` | Khóa chính (PK), mã định danh tự tăng của nhận xét / đánh giá (PK; AUTO_INCREMENT) |
| `author_name` | `varchar(255)` | Họ tên tác giả bài chia sẻ cảm nhận (sinh viên, cựu sinh viên, giảng viên) (NOT NULL) |
| `author_title` | `varchar(255)` | Chức danh / khóa học của tác giả (VD: Cựu sinh viên K20 CNTT) (NOT NULL) |
| `author_department` | `varchar(255)` | Khoa / đơn vị trực thuộc của tác giả |
| `avatar_url` | `text` | Đường dẫn ảnh chân dung tác giả hiển thị trên trang chủ |
| `quote_content` | `text` | Nội dung trích dẫn cảm nhận về môi trường học tập SmartEdu - ĐH Nguyễn Trãi (NOT NULL) |
| `display_order` | `int(11)` | Thứ tự ưu tiên sắp xếp hiển thị trên giao diện Landing Page (Default: 0) |
| `is_active` | `tinyint(1)` | Trạng thái hiển thị công khai (1: Hiển thị, 0: Ẩn) (Default: 1) |
| `created_at` | `timestamp` | Thời điểm tạo bài cảm nhận (NOT NULL; Default: current_timestamp()) |
| `updated_at` | `timestamp` | Thời điểm chỉnh sửa nội dung gần nhất (NOT NULL; Default: current_timestamp()) |

### Ghi chú mở rộng: Các Collection bổ trợ trên MongoDB (`smart_edu_rag`)

Nhằm tối ưu hiệu năng ghi tần suất cao (Write I/O) và lưu trữ dữ liệu phi cấu trúc cho phân hệ Trợ lý AI RAG và Học trực tuyến / Giám sát thi AI Proctoring, phiên bản mới nhất của SmartEdu triển khai song song 10 collection trên MongoDB:

| STT | Tên Collection (MongoDB) | Vai trò nghiệp vụ |
| --- | --- | --- |
| 1 | `rag_documents` | Quản lý kho tài liệu tri thức (quy chế đào tạo, sổ tay sinh viên, tuyển sinh) phục vụ Trợ lý AI NTU. |
| 2 | `rag_document_chunks` | Lưu trữ các phân đoạn văn bản (chunks) gắn kết vector_id đồng bộ với ChromaDB. |
| 3 | `rag_chat_sessions` | Quản lý phiên hội thoại hỏi đáp của từng người dùng theo vai trò phân quyền. |
| 4 | `rag_chat_messages` | Lưu lịch sử tin nhắn, nguồn trích dẫn (citations), độ trễ và phản hồi đánh giá chất lượng câu trả lời. |
| 5 | `chatbot_configs` | Lưu cấu hình định tuyến mô hình LLM (Gemini / Groq / OpenAI), giới hạn token và hạn mức Cohere Rerank. |
| 6 | `online_quiz_question_sets` | Ngân hàng câu hỏi linh hoạt (SingleChoice, MultipleChoice, Essay) liên kết theo `mysql_assignment_id`. |
| 7 | `online_attempt_drafts` | Tự động lưu nháp câu trả lời bài làm mỗi 15 giây giúp sinh viên không mất dữ liệu khi gián đoạn mạng. |
| 8 | `online_proctor_event_logs` | Nhật ký chuỗi thời gian ghi nhận sự kiện giám sát AI Proctoring (NO_FACE, MULTI_FACE, FACE_MISMATCH, TAB_SWITCH...) kèm ảnh bằng chứng. |
| 9 | `online_lessons` | Lưu trữ nội dung bài giảng E-Learning đa phương tiện (video, tài liệu, chu kỳ xác thực Face AI định kỳ). |
| 10 | `online_lesson_progress` | Theo dõi tiến độ học tập, thời lượng thực học và lịch sử xác thực hiện diện Face AI của sinh viên. |

---

## 4.3 Kiểm thử ứng dụng

### Kỹ thuật kiểm thử áp dụng

Quá trình kiểm thử hệ thống SmartEdu được thực hiện chủ yếu bằng phương pháp **Kiểm thử hộp đen (Black-box Testing)** kết hợp **Phân vùng tương đương (Equivalence Partitioning)**, **Phân tích giá trị biên (Boundary Value Analysis)** (áp dụng cho ngưỡng tương đồng Cosine Similarity, bán kính hàng rào địa lý GPS 150m, giới hạn số lần vi phạm AI Proctoring) và **Kiểm thử luồng nghiệp vụ đầu-cuối (End-to-End Integration Testing)** giữa Frontend React, Backend Node.js/Express, Face AI FastAPI (YuNet + SFace), MySQL và MongoDB.

*Bảng 4.1. Kiểm thử chức năng Đăng nhập & Xác thực khuôn mặt Face AI (YuNet + SFace)*

| ID | Mô tả | Dữ liệu đầu vào | Kết quả mong đợi | Status |
| --- | --- | --- | --- | --- |
| TC_AUTH_01 | Đăng nhập bằng tài khoản và mật khẩu hợp lệ (Admin / Quản lý Khoa / Giảng viên / Sinh viên) | username = '2310900005', password hợp lệ | Xác thực mật khẩu Bcrypt thành công, cấp phát JWT Token hợp lệ và điều hướng đúng Dashboard theo vai trò. | Pass |
| TC_AUTH_02 | Đăng nhập sai mật khẩu hoặc tài khoản không tồn tại | username = '2310900005', password = 'sai_mat_khau' | Hệ thống từ chối đăng nhập (HTTP 401), hiển thị thông báo 'Tên đăng nhập hoặc mật khẩu không chính xác!'. | Pass |
| TC_AUTH_03 | Đăng nhập bằng tài khoản đã bị Quản trị viên khóa (is_active = 0) | Tài khoản có is_active = 0, mật khẩu đúng | Hệ thống chặn đăng nhập (HTTP 403), hiển thị cảnh báo tài khoản đã bị khóa. | Pass |
| TC_AUTH_04 | Đăng nhập sinh trắc học bằng Khuôn mặt Face AI hợp lệ | Ảnh chân dung chính diện từ Webcam của sinh viên đã đăng ký Face ID (Cosine ≥ ngưỡng cấu hình) | Face AI (YuNet + SFace) trích xuất vector, so khớp đạt ngưỡng, cấp phát JWT Token và điều hướng Dashboard thành công. | Pass |
| TC_AUTH_05 | Đăng nhập bằng khuôn mặt chưa đăng ký hoặc khuôn mặt người khác | Ảnh khuôn mặt lạ chưa có trong trường face_embedding (Cosine < ngưỡng) | Hệ thống từ chối truy cập, thông báo 'Khuôn mặt không trùng khớp với tài khoản nào trong hệ thống!'. | Pass |
| TC_AUTH_06 | Quên mật khẩu và đặt lại mật khẩu qua mã OTP Email | Email hợp lệ → nhận OTP 6 số (hiệu lực 15 phút) → nhập mật khẩu mới | Hệ thống lưu reset_otp, xác thực đúng OTP, băm Bcrypt mật khẩu mới và cho phép đăng nhập lại thành công. | Pass |

*Bảng 4.2. Kiểm thử chức năng Điểm danh ca học kết hợp Face AI + Định vị GPS (Haversine)*

| ID | Mô tả | Dữ liệu đầu vào | Kết quả mong đợi | Status |
| --- | --- | --- | --- | --- |
| TC_ATT_01 | Giảng viên quét mặt + kiểm tra GPS để mở phiên điểm danh buổi học | Buổi học hợp lệ, tọa độ GPS trong bán kính dia_diem_gps (≤ 150m), ảnh mặt Giảng viên hợp lệ | Haversine trả về hợp lệ, Face AI khớp Giảng viên, buoi_hoc chuyển trạng thái 'DangDiemDanh'. | Pass |
| TC_ATT_02 | Sinh viên check-in điểm danh thành công trong bán kính GPS và đúng khuôn mặt | sessionId đang mở, tọa độ GPS cách địa điểm active ≤ 150m, ảnh mặt sinh viên khớp vector mẫu | Ghi nhận bản ghi mới vào lich_su_diem_danh (trang_thai = 'Present' hoặc 'Late', phuong_thuc = 'FaceAI', lưu similarity_score và ảnh minh chứng). | Pass |
| TC_ATT_03 | Sinh viên cố tình điểm danh từ xa ngoài bán kính giảng đường | sessionId đang mở, tọa độ GPS cách điểm mốc > 150m (VD: 500m) | Thuật toán Haversine phát hiện ngoài bán kính, từ chối check-in và cảnh báo khoảng cách thực tế vượt giới hạn cho phép. | Pass |
| TC_ATT_04 | Gian lận điểm danh hộ bằng khuôn mặt sinh viên khác | Tài khoản SV A nhưng đưa khuôn mặt SV B trước camera (Cosine < ngưỡng) | Face AI trả về không khớp, hệ thống từ chối ghi nhận điểm danh và cảnh báo sai lệch danh tính. | Pass |
| TC_ATT_05 | Chống giả mạo hoặc ảnh không có khuôn mặt / nhiều khuôn mặt trong khung hình | Ảnh che mặt, quá tối hoặc xuất hiện đồng thời 2 khuôn mặt trước camera | YuNet trả về lỗi chất lượng ảnh / số lượng khuôn mặt không hợp lệ, yêu cầu căn chỉnh lại chính diện. | Pass |
| TC_ATT_06 | Giảng viên điểm danh hỗ trợ (Assisted Face Check-in) hoặc duyệt thủ công (Manual Override) | Giảng viên chọn SV gặp sự cố thiết bị, quét mặt trên máy GV hoặc đổi trạng thái thủ công | Cập nhật lich_su_diem_danh thành công với phuong_thuc = 'Manual_Override' (hoặc 'FaceAI') và đồng bộ sĩ số real-time. | Pass |

*Bảng 4.3. Kiểm thử chức năng Giám sát Ca thi & Bài kiểm tra trực tuyến AI Proctoring*

| ID | Mô tả | Dữ liệu đầu vào | Kết quả mong đợi | Status |
| --- | --- | --- | --- | --- |
| TC_EXM_01 | Phân bổ danh sách thí sinh, số báo danh và mở cổng check-in ca thi | Ca thi hợp lệ trong bảng ca_thi, gán SV đủ điều kiện dự thi (dieu_kien_du_thi = 1) | Cập nhật ca_thi_id, so_bao_danh, vi_tri_ngoi vào dang_ky_hoc_phan; mở cổng is_active = 1. | Pass |
| TC_EXM_02 | Thí sinh check-in phòng thi bằng Face AI hợp lệ | Ảnh mặt thí sinh trước camera giám thị khớp vector mẫu trong sinh_vien | Cập nhật dang_ky_hoc_phan.trang_thai_thi = 'checkin', lưu similarity_score_thi, ảnh đối chứng và đổi màu xanh vị trí bàn thi. | Pass |
| TC_EXM_03 | Phát hiện nghi vấn thi hộ tại phòng thi | Người dự thi khác với chủ tài khoản (Cosine < ngưỡng xác thực) | Đánh dấu trang_thai_thi = 'suspicious', bật cảnh báo đỏ trên sơ đồ phòng thi để giám thị kiểm tra CCCD. | Pass |
| TC_ONL_01 | Sinh viên bắt đầu bài kiểm tra trực tuyến chế độ FullProctoring | bai_tap_kiem_tra.che_do_face_ai = 'FullProctoring', ảnh xác thực mặt đầu giờ hợp lệ | Khởi tạo bản ghi bai_lam_sinh_vien (trang_thai = 'DangLam', integrity_score = 100), lưu start_face_similarity và ghi log vào MongoDB. | Pass |
| TC_ONL_02 | Ghi nhận vi phạm AI Proctoring trong lúc làm bài trực tuyến (rời khung hình / nhiều mặt / chuyển tab) | Sinh viên chuyển tab trình duyệt hoặc có 2 người xuất hiện trước webcam | Tăng so_vi_pham, trừ integrity_score trong bai_lam_sinh_vien, lưu ảnh bằng chứng vào online_proctor_event_logs (MongoDB); tự động thu bài nếu vượt gioi_han_vi_pham ở chế độ AutoSubmit. | Pass |
| TC_ONL_03 | Nộp bài kiểm tra, chấm điểm tự động và đồng bộ về bảng điểm học phần | Sinh viên hoàn thành câu hỏi trắc nghiệm và bấm nộp bài; Giảng viên bấm đồng bộ điểm | Hệ thống tự chấm diem_trac_nghiem, tính tong_diem, cập nhật da_dong_bo_bang_diem = 1 và đồng bộ sang cột điểm tương ứng trong dang_ky_hoc_phan. | Pass |

*Bảng 4.4. Kiểm thử chức năng Quản trị Người dùng, Khung CTĐT & Quy trình Phê duyệt Bảng điểm*

| ID | Mô tả | Dữ liệu đầu vào | Kết quả mong đợi | Status |
| --- | --- | --- | --- | --- |
| TC_USR_01 | Cấp tài khoản đơn lẻ và hàng loạt từ tệp Excel | File Excel danh sách SV gồm MSSV, họ tên, email, lớp hợp lệ | Tạo đồng bộ bản ghi trong users (băm Bcrypt) và sinh_vien; các dòng lỗi/trùng mã được thống kê báo cáo riêng. | Pass |
| TC_USR_02 | Kiểm tra chống đăng ký trùng khuôn mặt giữa hai người dùng khác nhau | Tải ảnh khuôn mặt của SV A để đăng ký cho hồ sơ SV B | API checkDuplicateFace phát hiện Cosine ≥ DUPLICATE_FACE_THRESHOLD (0.48) và chặn đăng ký trùng sinh trắc học. | Pass |
| TC_CUR_01 | Import khung Chương trình đào tạo và mở lớp học phần theo kế hoạch | Tệp khung CTĐT chuẩn NTU, chọn lớp sinh hoạt và học kỳ cần mở | Lưu khung vào chuong_trinh_dao_tao & ctdt_hoc_phan; sinh tự động các lop_hoc_phan theo đúng môn học kỳ gợi ý. | Pass |
| TC_GRD_01 | Luồng nhập điểm, Khoa phê duyệt, công bố và khóa bảng điểm | GV tính tự động điểm chuyên cần, nhập GK/CK → nộp Khoa duyệt → Admin công bố & khóa sổ | lop_hoc_phan chuyển tuần tự DangNhap → ChoKhoaDuyet → KhoaDaDuyet → DaCongBo → DaKhoa; tính đúng điểm hệ 10, hệ 4, điểm chữ trong dang_ky_hoc_phan. | Pass |
| TC_NOT_01 | Phát thông báo thời gian thực qua SSE và Firebase Cloud Messaging (FCM) | Admin/GV gửi thông báo cảnh báo học vụ hoặc mở ca điểm danh | Lưu bản ghi vào thong_bao_he_thong, đẩy sự kiện tức thời qua SSE stream và gửi Push Notification tới thiết bị có fcm_token. | Pass |

**Tổng kết kết quả kiểm thử:** Thực hiện tổng cộng **23 trường hợp kiểm thử (Test Cases)** bao phủ 4 nhóm phân hệ cốt lõi nhất của phiên bản mới nhất; kết quả đạt **23/23 (100% Pass)**, các luồng xác thực kép Face AI + GPS, giám sát phòng thi/bài kiểm tra trực tuyến, phê duyệt bảng điểm và thông báo thời gian thực đều vận hành ổn định, đáp ứng các chỉ tiêu phi chức năng đề ra.

---

## KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

### Kết luận

Trong quá trình thực hiện đồ án tốt nghiệp với đề tài *"Ứng dụng YuNet Convolutional Neural Network xây dựng hệ thống nhận diện khuôn mặt SmartEdu"*, em đã hoàn thành việc nghiên cứu lý thuyết, khảo sát nghiệp vụ, phân tích thiết kế hướng đối tượng theo chuẩn UML và xây dựng hoàn chỉnh sản phẩm phần mềm vận hành thực tế theo kiến trúc vi dịch vụ (Microservices).

Các kết quả trọng tâm đạt được bao gồm:

- **Hoàn thiện kiến trúc đa dịch vụ và lưu trữ đa mô hình:** Xây dựng đồng bộ tầng giao diện React/Vite thân thiện đa nền tảng, máy chủ nghiệp vụ Node.js/Express bảo mật bằng JWT + Bcrypt + OTP, dịch vụ thị giác máy tính Python FastAPI (cổng 8000) ứng dụng YuNet phát hiện khuôn mặt kết hợp SFace trích xuất đặc trưng so khớp Cosine, cùng dịch vụ Trợ lý AI RAG (cổng 8001). Hệ thống sử dụng 25 bảng MySQL (`smart_edu_v2`) kết hợp 10 collection MongoDB (`smart_edu_rag`) tối ưu hiệu năng.

- **Thiết lập cơ chế xác thực kép chống gian lận:** Tích hợp nhận diện sinh trắc học khuôn mặt với hàng rào địa lý GPS (công thức Haversine) cho phép điểm danh lớp học phần và kiểm soát phòng thi minh bạch, loại bỏ tình trạng điểm danh hộ và thi hộ mà không phát sinh chi phí đầu tư thiết bị phần cứng chuyên dụng.

- **Số hóa khép kín quy trình quản lý đào tạo 4 vai trò:** Đáp ứng đầy đủ nghiệp vụ cho Admin, Quản lý Khoa, Giảng viên và Sinh viên từ quản lý cơ cấu tổ chức, khóa học, khung chương trình đào tạo, mở lớp học phần, nhập và phê duyệt bảng điểm đa cấp, quản lý công nợ học phí, cảnh báo học vụ, cho đến học trực tuyến và kiểm tra trực tuyến tích hợp giám sát AI Proctoring.

- **Hệ thống thông báo thời gian thực:** Tích hợp kết hợp Server-Sent Events (SSE) và Firebase Cloud Messaging (FCM) giúp truyền tải tức thời các thông báo học vụ, lịch thi, điểm danh và cảnh báo tới người dùng.

### Hướng phát triển

- **Nâng cao thuật toán chống giả mạo sinh trắc học chủ động (Active Liveness Detection):** Tích hợp thêm mô hình phân tích chiều sâu 3D và kiểm tra hành vi chớp mắt/quay đầu ngẫu nhiên (challenge-response) ngay trên luồng video thời gian thực để tăng cường khả năng chống giả mạo bằng video độ phân giải cao.

- **Mở rộng sang ứng dụng di động gốc (React Native / Flutter) và hỗ trợ đồng bộ ngoại tuyến (Offline-first):** Cho phép ghi nhận mã hóa cục bộ và tự động đồng bộ kết quả điểm danh khi phòng học bị gián đoạn kết nối Internet.

- **Tích hợp camera góc rộng nhận diện đa khuôn mặt thụ động:** Nghiên cứu kết nối luồng RTSP từ camera cố định tại giảng đường lớn để điểm danh đồng thời nhiều sinh viên khi bước vào lớp mà không cần thao tác từng cá nhân.

- **Phân tích dữ liệu học tập thông minh (Learning Analytics):** Ứng dụng học máy trên dữ liệu chuyên cần, điểm quá trình và nhật ký học trực tuyến để dự báo sớm nguy cơ bỏ học hoặc trượt môn, hỗ trợ cố vấn học tập can thiệp kịp thời.
