# KẾ HOẠCH TRIỂN KHAI TRUNG TÂM THÔNG BÁO HỢP NHẤT TOÀN HỆ THỐNG (FIREBASE FCM)
## KIẾN TRÚC PHÂN LUỒNG THEO VAI TRÒ (ROLE-BASED NOTIFICATION) TRÊN 1 BẢNG DUY NHẤT

> **Dự án:** SmartEdu - Hệ thống Quản trị & Điểm danh Sinh trắc học Sinh viên  
> **Sinh viên thực hiện:** Trần Tiến Anh - K23CNT1 - 2310900005  
> **Định hướng kiến trúc:**  
> - **Hợp nhất dữ liệu:** Sử dụng **đúng 1 bảng `thong_bao_he_thong` duy nhất** gắn với `user_id` của bảng `users` cho toàn bộ 4 tác nhân: **Admin**, **Quản lý Khoa**, **Giảng viên**, **Sinh viên**.  
> - **Phân luồng theo Role:** Phân định rõ ràng nội dung, quy trình gửi/nhận và link điều hướng phù hợp với từng vai trò.  
> - **Đa kênh:** In-App Notification (Navbar chuông + popup) + Web Push Notification (FCM Background Service Worker).

---

## 1. MA TRẬN QUY TRÌNH THÔNG BÁO THEO TỪNG VAI TRÒ (ROLE MATRIX)

| Tác nhân nhận | Nghiệp vụ kích hoạt (Event Trigger) | Nguồn gửi (Sender) | Mã loại (`loai_thong_bao`) | Độ ưu tiên | Link điều hướng (`duong_dan_dieu_huong`) |
|:---:|---|:---:|:---:|:---:|---|
| <br>**SINH VIÊN**<br>`(student)` | **1. Có lịch thi mới** được công bố | Khảo thí / Admin | `EXAM_SCHEDULE` | Cao | `/student/exams` hoặc `/student/exam-checkin` |
| | **2. Kết quả duyệt Face AI / CCCD** | Admin | `FACE_VERIFICATION` | Khẩn | `/student/face-registration` |
| | **3. Yêu cầu bổ sung hồ sơ học vụ / cảnh báo** | Cố vấn / Khoa | `ACADEMIC_PROFILE` | Thường | `/student/academic-warnings` hoặc `/student/profile` |
| | **4. Giảng viên báo nghỉ / Đổi phòng / Dời lịch** | Giảng viên | `SCHEDULE_CHANGE` | Rất khẩn | `/student/schedule` |
| | **5. Nhắc nhở học phí đến hạn** | Phòng Tài chính | `TUITION_REMINDER` | Cao | `/student/tuition` |
| <br>**GIẢNG VIÊN**<br>`(teacher)` | **1. Phân công giảng dạy lớp học phần mới** | Quản lý Khoa | `TEACHING_ASSIGNMENT` | Cao | `/teacher/schedule` |
| | **2. Nhắc nhở ca dạy hôm nay** (trước 30 phút) | Hệ thống Auto | `TEACHING_REMINDER` | Thường | `/teacher/schedule` |
| | **3. Phân công nhiệm vụ coi thi** | Khảo thí / Khoa | `EXAM_PROCTOR` | Cao | `/teacher/exams` |
| | **4. Cảnh báo sinh viên vắng quá 20%** (Cấm thi) | Hệ thống Auto | `STUDENT_ABSENCE_ALERT` | Khẩn | `/teacher/attendance` |
| <br>**QUẢN LÝ KHOA**<br>`(faculty_manager)` | **1. Giảng viên báo nghỉ dạy / Đề xuất dạy bù** | Giảng viên | `TEACHER_LEAVE_REQUEST` | Khẩn | `/faculty/schedules` |
| | **2. Báo cáo tỷ lệ điểm danh Face AI bất thường** | Hệ thống Auto | `ATTENDANCE_ANOMALY` | Thường | `/faculty/dashboard` |
| | **3. Sinh viên khiếu nại điểm / xin phúc khảo** | Sinh viên | `GRADE_APPEAL` | Cao | `/faculty/grades` |
| | **4. Danh sách SV bị cảnh báo học vụ theo kỳ** | Hệ thống Auto | `FACULTY_ACADEMIC_WARNING`| Cao | `/faculty/academic-warnings` |
| <br>**QUẢN TRỊ VIÊN**<br>`(admin)` | **1. Có hồ sơ Face AI mới cần đối soát/duyệt** | SV / GV đăng ký | `FACE_REGISTRATION_AUDIT`| Thường | `/admin/face-registration` |
| | **2. Cảnh báo giả mạo GPS hoặc Face Spoofing** | Hệ thống AI | `SECURITY_ALERT` | Rất khẩn | `/admin/location-settings` |
| | **3. Cảnh báo tài nguyên / Microservices ngoại tuyến**| Monitor Auto | `SYSTEM_HEALTH` | Rất khẩn | `/admin/dashboard` |

---

## 2. THIẾT KẾ CƠ SỞ DỮ LIỆU TỐI ƯU TOÀN HỆ THỐNG

### 2.1. Cập nhật bảng `users` (Đã có sẵn trong hệ thống)
Vì mọi tác nhân (Admin, Quản lý Khoa, Giảng viên, Sinh viên) đều có một tài khoản tương ứng trong bảng `users`, ta lưu trực tiếp `fcm_token` vào bảng `users`:

```sql
-- Bổ sung trường fcm_token vào bảng users (nếu chưa có)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS fcm_token VARCHAR(500) NULL COMMENT 'FCM Device Token cho Web Push' AFTER role;
```

### 2.2. Bảng thông báo duy nhất của toàn hệ thống (`thong_bao_he_thong`)
Thay thế toàn bộ các bảng thông báo riêng lẻ bằng 1 bảng chuẩn hóa:

```sql
-- BẢNG THÔNG BÁO TOÀN HỆ THỐNG DUY NHẤT (DÙNG CHUNG CHO CẢ 4 ROLES)
CREATE TABLE IF NOT EXISTS thong_bao_he_thong (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL COMMENT 'ID tài khoản người nhận (liên kết bảng users)',
  nguoi_gui_id INT NULL COMMENT 'ID tài khoản người gửi (NULL nếu là thông báo tự động từ hệ thống)',
  vai_tro_nguoi_nhan ENUM('admin', 'faculty_manager', 'teacher', 'student') NOT NULL,
  
  tieu_de VARCHAR(255) NOT NULL,
  noi_dung TEXT NOT NULL,
  loai_thong_bao VARCHAR(50) NOT NULL COMMENT 'EXAM_SCHEDULE, FACE_VERIFICATION, SCHEDULE_CHANGE, TEACHING_ASSIGNMENT, v.v.',
  muc_do_uu_tien ENUM('LOW', 'NORMAL', 'HIGH', 'URGENT') DEFAULT 'NORMAL',
  duong_dan_dieu_huong VARCHAR(255) NULL COMMENT 'URL chuyển hướng khi người dùng click xem',
  du_lieu_phu JSON NULL COMMENT 'Dữ liệu ngữ cảnh: { examId, sessionId, studentId, courseId }',
  
  da_doc BOOLEAN DEFAULT FALSE,
  thoi_gian_doc DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (nguoi_gui_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user_unread (user_id, da_doc),
  INDEX idx_role_created (vai_tro_nguoi_nhan, created_at DESC),
  INDEX idx_user_created (user_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 3. SƠ ĐỒ KIẾN TRÚC PHÂN LUỒNG ROLE-BASED (MERMAID)

```mermaid
flowchart TD
    subgraph Senders["CÁC TÁC NHÂN PHÁT SINH SỰ KIỆN (SENDERS)"]
        S_SYS["Hệ thống Auto (Cronjob, AI Monitor)"]
        S_ADM["Admin (Quản trị viên)"]
        S_FAC["Quản lý Khoa"]
        S_TEA["Giảng viên"]
        S_STU["Sinh viên"]
    end

    subgraph Service["DỊCH VỤ THÔNG BÁO TẬP TRUNG (BACKEND)"]
        FCM_SVC["fcmNotificationService.js\n- saveAndDispatch(payload)"]
        FCM_ADMIN["Firebase Admin SDK\n- sendEachForMulticast()"]
    end

    subgraph Storage["DATABASE CHUẨN HÓA (1 BẢNG DUY NHẤT)"]
        T_USERS["users (fcm_token)"]
        T_NOTI["thong_bao_he_thong\n(user_id, vai_tro, tieu_de, da_doc...)"]
    end

    subgraph Receivers["NGƯỜI NHẬN THEO ROLE (RECEIVERS)"]
        R_STU["Sinh viên: Lịch thi, Duyệt Face AI, Lịch học, Học vụ"]
        R_TEA["Giảng viên: Lịch dạy, Coi thi, Báo vắng quá 20%"]
        R_FAC["Quản lý Khoa: Giảng viên báo nghỉ, Cảnh báo học vụ"]
        R_ADM["Admin: Duyệt mẫu Face AI, Cảnh báo an ninh GPS"]
    end

    S_SYS --> FCM_SVC
    S_ADM --> FCM_SVC
    S_FAC --> FCM_SVC
    S_TEA --> FCM_SVC
    S_STU --> FCM_SVC

    FCM_SVC -->|1. Lưu bản ghi| T_NOTI
    FCM_SVC -->|2. Lấy FCM Token| T_USERS
    FCM_SVC -->|3. Gửi Web Push| FCM_ADMIN

    FCM_ADMIN -.->|Web Push (SW)| R_STU
    FCM_ADMIN -.->|Web Push (SW)| R_TEA
    FCM_ADMIN -.->|Web Push (SW)| R_FAC
    FCM_ADMIN -.->|Web Push (SW)| R_ADM

    T_NOTI ==>|In-App Dropdown & Badge| R_STU
    T_NOTI ==>|In-App Dropdown & Badge| R_TEA
    T_NOTI ==>|In-App Dropdown & Badge| R_FAC
    T_NOTI ==>|In-App Dropdown & Badge| R_ADM
```

---

## 4. CHI TIẾT MÃ NGUỒN BACKEND TẬP TRUNG (`fcmService.js`)

```javascript
const { pool } = require('../config/db');
const { admin } = require('../config/firebaseAdmin');

const fcmService = {
  /**
   * Gửi thông báo đến danh sách người dùng (bất kể vai trò nào)
   * @param {Object} params
   * @param {number[]} params.userIds - Danh sách user_id nhận thông báo
   * @param {string} params.vaiTroNguoiNhan - 'admin' | 'faculty_manager' | 'teacher' | 'student'
   * @param {string} params.tieuDe - Tiêu đề thông báo
   * @param {string} params.noiDung - Nội dung chi tiết
   * @param {string} params.loaiThongBao - Mã loại nghiệp vụ
   * @param {string} [params.mucDoUuTien='NORMAL'] - 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
   * @param {string} [params.duongDanDieuHuong] - Link trang chuyển hướng khi click
   * @param {Object} [params.duLieuPhu] - Context data đính kèm
   * @param {number} [params.nguoiGuiId=null] - user_id của người gửi (hoặc null nếu là system)
   */
  async sendNotification({
    userIds = [],
    vaiTroNguoiNhan,
    tieuDe,
    noiDung,
    loaiThongBao,
    mucDoUuTien = 'NORMAL',
    duongDanDieuHuong = '/',
    duLieuPhu = null,
    nguoiGuiId = null
  }) {
    if (!userIds || userIds.length === 0) return { success: false, message: 'Danh sách userIds rỗng' };

    try {
      // 1. Lưu bản ghi vào bảng thong_bao_he_thong
      const insertValues = userIds.map(uId => [
        uId,
        nguoiGuiId,
        vaiTroNguoiNhan,
        tieuDe,
        noiDung,
        loaiThongBao,
        mucDoUuTien,
        duongDanDieuHuong,
        duLieuPhu ? JSON.stringify(duLieuPhu) : null,
        false
      ]);

      await pool.query(`
        INSERT INTO thong_bao_he_thong 
        (user_id, nguoi_gui_id, vai_tro_nguoi_nhan, tieu_de, noi_dung, loai_thong_bao, muc_do_uu_tien, duong_dan_dieu_huong, du_lieu_phu, da_doc)
        VALUES ?
      `, [insertValues]);

      // 2. Lấy FCM Token từ bảng users
      const [userRows] = await pool.query(`
        SELECT id, fcm_token 
        FROM users 
        WHERE id IN (?) AND fcm_token IS NOT NULL AND fcm_token != ''
      `, [userIds]);

      const tokens = userRows.map(r => r.fcm_token).filter(Boolean);

      // 3. Đẩy Web Push Notification qua Firebase Admin Multicast
      if (tokens.length > 0 && admin) {
        const messagePayload = {
          tokens,
          notification: {
            title: tieuDe,
            body: noiDung
          },
          data: {
            url: duongDanDieuHuong,
            loaiThongBao,
            vaiTro: vaiTroNguoiNhan,
            click_action: duongDanDieuHuong
          }
        };

        const response = await admin.messaging().sendEachForMulticast(messagePayload);
        console.log(`[FCM Push - ${vaiTroNguoiNhan}] Gửi thành công ${response.successCount}/${tokens.length} thiết bị.`);
      }

      return { success: true, count: userIds.length };
    } catch (error) {
      console.error('[fcmService Error]:', error.message);
      return { success: false, error: error.message };
    }
  },

  /**
   * Tiện ích gửi thông báo nhanh cho sinh viên thông qua sinh_vien.id
   */
  async sendToStudents(studentIds, data) {
    if (!studentIds || studentIds.length === 0) return;
    const [rows] = await pool.query('SELECT user_id FROM sinh_vien WHERE id IN (?) AND user_id IS NOT NULL', [studentIds]);
    const userIds = rows.map(r => r.user_id);
    return this.sendNotification({ ...data, userIds, vaiTroNguoiNhan: 'student' });
  },

  /**
   * Tiện ích gửi thông báo nhanh cho giảng viên thông qua giang_vien.id
   */
  async sendToTeachers(teacherIds, data) {
    if (!teacherIds || teacherIds.length === 0) return;
    const [rows] = await pool.query('SELECT user_id FROM giang_vien WHERE id IN (?) AND user_id IS NOT NULL', [teacherIds]);
    const userIds = rows.map(r => r.user_id);
    return this.sendNotification({ ...data, userIds, vaiTroNguoiNhan: 'teacher' });
  },

  /**
   * Tiện ích gửi thông báo cho Ban Quản lý Khoa theo khoa_id
   */
  async sendToFacultyManagers(khoaId, data) {
    const [rows] = await pool.query(`
      SELECT user_id FROM giang_vien 
      WHERE khoa_id = ? AND chuc_vu IN ('TruongKhoa', 'PhoKhoa', 'GiaoVu') AND user_id IS NOT NULL
    `, [khoaId]);
    const userIds = rows.map(r => r.user_id);
    return this.sendNotification({ ...data, userIds, vaiTroNguoiNhan: 'faculty_manager' });
  },

  /**
   * Tiện ích gửi thông báo cho toàn bộ Quản trị viên (Admin)
   */
  async sendToAdmins(data) {
    const [rows] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE");
    const userIds = rows.map(r => r.id);
    return this.sendNotification({ ...data, userIds, vaiTroNguoiNhan: 'admin' });
  }
};

module.exports = fcmService;
```

---

## 5. BỘ REST API DÙNG CHUNG CHO TẤT CẢ VAI TRÒ (`notificationController.js`)

Thay vì viết API riêng cho từng role, dùng chung 1 router `/api/notifications` và xác thực qua token JWT:

- `GET /api/notifications`: Lấy danh sách thông báo của `req.user.id` (hỗ trợ phân trang, lọc theo `da_doc` và `loai_thong_bao`).
- `GET /api/notifications/unread-count`: Đếm số lượng chưa đọc của `req.user.id` để render badge số lượng trên thanh Header.
- `PUT /api/notifications/:id/read`: Đánh dấu 1 thông báo là đã đọc.
- `PUT /api/notifications/read-all`: Đánh dấu tất cả thông báo của người dùng là đã đọc.
- `POST /api/notifications/register-token`: Lưu FCM Token vào trường `users.fcm_token` của người dùng đang đăng nhập.

---

## 6. TÍCH HỢP FRONTEND (DÙNG CHUNG CHO CẢ 4 LAYOUTS)

Vì thanh `Navbar.jsx` hiện tại được dùng chung cho cả Admin, Quản lý Khoa, Giảng viên và Sinh viên:
1. **Component `NotificationBell` & `NotificationDropdown`:** Đặt trực tiếp vào `Navbar.jsx`.
2. **Hook `useNotificationCenter`:**
   - Tự động nhận diện `user.role` từ `useAuth()`.
   - Hiển thị các nhóm thông báo tương ứng với vai trò của người dùng.
   - Khi click vào thông báo, tự động điều hướng đúng theo URL của vai trò đó (Ví dụ Sinh viên vào `/student/exams`, Giảng viên vào `/teacher/schedule`, Admin vào `/admin/face-registration`).

---

## 7. KẾ HOẠCH BẮT TAY VÀO THỰC THI (IMPLEMENTATION STEPS)

1. **Bước 1 (DB Migration):**
   - Chạy script cập nhật `users` thêm `fcm_token`.
   - Tạo bảng duy nhất `thong_bao_he_thong`.
2. **Bước 2 (Backend Services & APIs):**
   - Cài `firebase-admin` vào `Backend_nodejs`.
   - Tạo file `src/config/firebaseAdmin.js` và `src/services/fcmService.js` với 4 helper method cho 4 roles.
   - Tạo controller & router chung `/api/notifications`.
   - Gắn trigger phát thông báo vào các controller nghiệp vụ:
     - Lịch thi mới: `examController.js` (gửi SV).
     - Duyệt Face AI: `userController.js` (gửi SV, báo Admin).
     - Báo nghỉ học / đổi lịch: `scheduleController.js` (gửi SV và Quản lý Khoa).
     - Phân công giảng dạy: `courseController.js` (gửi Giảng viên).
3. **Bước 3 (Frontend React):**
   - Cài `firebase` vào `Frontend_react` (`npm install firebase`).
   - Cấu hình `src/config/firebase.js` & `public/firebase-messaging-sw.js`.
   - Tích hợp `NotificationBell` đa vai trò vào `src/components/common/Navbar.jsx`.
4. **Bước 4 (Kiểm thử thực tế):**
   - Kiểm tra gửi - nhận thông báo thành công cho cả 4 vai trò trên trình duyệt.
