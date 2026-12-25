# Luồng Hoạt động Hai Chiều: Frontend (`Frontend_react`) ↔ Backend (`Backend_nodejs`)

Tài liệu này mô tả chi tiết đường đi của dữ liệu từ giao diện React (`:5173`) xuống máy chủ Express (`:5000`) và chiều ngược lại (phản hồi REST, xử lý lỗi, đẩy sự kiện thời gian thực qua SSE, FCM, BroadcastChannel và các hàng đợi cục bộ ở trình duyệt).

---

## 1. Sơ đồ luồng tổng thể Request / Response (REST)

```mermaid
sequenceDiagram
    autonumber
    participant UI as Component / Page<br/>(React 18)
    participant SVC as Service Layer<br/>(src/services/*.js)
    participant AXI as Axios Instance<br/>(src/services/api.js)
    participant MW as Express Middlewares<br/>(cors / auth / role / multer)
    participant CTRL as Controller<br/>(src/controllers/*)
    participant BIZ as Domain / Service / Repo<br/>(src/services, repositories)
    participant DB as MySQL (:3309) /<br/>MongoDB (:27017)

    UI->>SVC: Gọi hàm nghiệp vụ (VD: studentService.getGrades())
    SVC->>AXI: api.get('/student/grades')
    Note over AXI: Request Interceptor:<br/>Đọc localStorage['smartedu_token']<br/>Gắn Header Authorization: Bearer <JWT>
    AXI->>MW: HTTP Request tới http://localhost:5000/api/student/grades
    MW->>MW: 1. cors() -> 2. express.json() -> 3. routes/index.js
    MW->>DB: 4. authMiddleware: jwt.verify() + SELECT users + profile
    MW->>MW: 5. roleMiddleware('student'): kiểm tra req.user.role
    alt Không có token / token sai / user bị xóa
        MW-->>AXI: HTTP 401 { success: false, message }
        Note over AXI: Response Interceptor:<br/>Xóa smartedu_token & smartedu_user<br/>Chuyển hướng window.location.href = '/login'
    else Sai vai trò (RBAC)
        MW-->>AXI: HTTP 403 { success: false, message }
        AXI-->>UI: Reject customError(message, response, data)
    else Hợp lệ
        MW->>CTRL: next() kèm req.user (đã có profile theo role)
        CTRL->>BIZ: Gọi service/repository/domain policy
        BIZ->>DB: Thực thi SQL / Mongoose query
        DB-->>BIZ: Kết quả bản ghi
        BIZ-->>CTRL: Dữ liệu đã tính toán
        CTRL-->>AXI: HTTP 200 JSON { success: true, data, message }
        Note over AXI: Response Interceptor:<br/>Unwrap trả thẳng response.data
        AXI-->>SVC: Object { success, data, message }
        SVC-->>UI: Cập nhật React state & render / toast.success()
    end
```

---

## 2. Chiều đi: `Frontend_react` → `Backend_nodejs`

### 2.1. Tầng Service ở Frontend (`Frontend_react/src/services/`)

Toàn bộ lời gọi REST được gom theo đúng phân hệ, dùng chung instance `api` từ [api.js](../Frontend_react/src/services/api.js):

| Tệp Service | Nhánh API trên Backend | Mục đích |
| --- | --- | --- |
| `api.js` | Base config (`VITE_API_BASE_URL` hoặc `http://localhost:5000/api`) | Tạo Axios instance (`timeout: 30000ms`), gắn Request & Response Interceptor |
| `authService.js` | `/api/auth/*` | Đăng nhập mật khẩu, kiểm tra tài khoản Face AI, đăng nhập khuôn mặt, lấy profile `/me`, OTP quên/đổi mật khẩu |
| `notificationService.js` | `/api/notifications/*` | Danh sách thông báo, đếm chưa đọc, đánh dấu đã đọc, đăng ký FCM token, gửi thông báo Admin/Khoa/GV |
| `ragService.js` | `/api/rag/*` | Gợi ý, gửi câu hỏi chat (`timeout: 35000ms`), phiên chat, feedback, quản trị kho tri thức Admin (`bulk-text` `timeout: 60000ms`) |
| `adminService.js` | `/api/admin/*` | Toàn bộ CRUD đào tạo, tài khoản, lớp học phần, ca thi, học phí, GPS, marketing, điểm & tổng kết GPA/CPA |
| `facultyService.js` | `/api/faculty/*` | Dashboard Khoa, SV, CTĐT + import file, duyệt bảng điểm, học phí Khoa, cảnh báo học vụ, leads |
| `teacherService.js` | `/api/teacher/*` | Lịch dạy, điểm danh buổi học, giám sát thi, nhập điểm, E-Learning & bài tập AI Proctoring |
| `studentService.js` | `/api/student/*` | Hồ sơ, sơ yếu lý lịch, TKB, điểm, học phí, cảnh báo, điểm danh Face AI + GPS, ca thi, E-Learning |

### 2.2. Axios Request Interceptor (`Frontend_react/src/services/api.js`)

Trước khi mỗi HTTP request rời trình duyệt:
```js
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('smartedu_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```
- Nhờ cơ chế này, các component và service **không phải truyền tay token** ở từng lời gọi API.
- Khi gửi file/ảnh (`FormData`), các hàm như `authService.loginFace`, `ragService.adminUploadDocument` ghi đè `headers: { 'Content-Type': 'multipart/form-data' }`.

### 2.3. Hàng rào Middleware & Định tuyến tại Backend (`Backend_nodejs/src/app.js` & `src/routes/index.js`)

Mỗi request đi vào Express (`:5000`) sẽ chạy **tuần tự theo đúng hàng đợi middleware**:

1. **`cors(...)`**: Cho phép mọi origin (`*`), các method `GET, POST, PUT, PATCH, DELETE, OPTIONS` và các header `Content-Type`, `Authorization`, `x-internal-secret`.
2. **`express.json({ limit: '20mb' })` & `express.urlencoded({ extended: true, limit: '20mb' })`**: Giải mã body JSON/form (hỗ trợ payload lớn khi import hàng trăm câu hỏi hoặc base64 ảnh).
3. **`express.static(uploadsDir)` tại `/uploads`**: Phục vụ trực tiếp ảnh tĩnh (avatar, ảnh check-in điểm danh, ảnh bằng chứng giám sát thi, tài liệu đã upload).
4. **Health endpoints**: `GET /health` và `GET /api/health` trả trạng thái hệ thống + MySQL + MongoDB (không cần token).
5. **Bộ định tuyến chính `/api` (`src/routes/index.js`)**:

| Tiền tố URL | Chuỗi Middleware bảo vệ | Router xử lý |
| --- | --- | --- |
| `/api/auth` | Từng route tự gắn `authMiddleware` (riêng `/me`, `/profile`, `/test-face-verify`, `/change-password*`) và `upload.single('frame')` | `routes/authRoutes.js` |
| `/api/public` | Không yêu cầu đăng nhập (dữ liệu công khai trang chủ & tuyển sinh) | `routes/publicRoutes.js` |
| `/api/rag` | Nhánh user: `optionalAuthMiddleware` (+ `ragChatRateLimiter` 12 câu/phút cho `/chat`)<br/>Nhánh admin: `authMiddleware` + `roleMiddleware('admin')` | `routes/ragRoutes.js` |
| `/api/notifications` | `authMiddleware` (hỗ trợ cả Bearer header lẫn query `?token=` cho SSE) | `routes/notificationRoutes.js` |
| `/api/admin` | `authMiddleware` → `roleMiddleware('admin')` | `routes/admin/adminRoutes.js` |
| `/api/faculty` | `authMiddleware` → `roleMiddleware(['faculty_manager', 'admin'])` | `routes/faculty/facultyRoutes.js` |
| `/api/teacher` | `authMiddleware` → `roleMiddleware('teacher')` | `routes/teacher/teacherRoutes.js` |
| `/api/student` | `authMiddleware` → `roleMiddleware('student')` | `routes/student/studentRoutes.js` |

### 2.4. Cách `authMiddleware`, `optionalAuthMiddleware` và `roleMiddleware` làm việc

- **`authMiddleware` (`src/middlewares/authMiddleware.js`):**
  1. Đọc token từ `Authorization: Bearer <token>` hoặc fallback `req.query.token` (dành riêng cho kết nối SSE `EventSource`).
  2. Gọi `jwt.verify(token, config.JWT_SECRET)`. Sai/hết hạn → trả ngay `401`.
  3. Truy vấn MySQL bảng `users` (`WHERE id = ? AND is_deleted = FALSE`). Không tồn tại → `401`. Nếu `is_active === 0` → `403`.
  4. Tự động truy vấn bảng hồ sơ tương ứng và gắn vào `req.user`:
     - `teacher` → `req.user.teacherProfile` (từ `` `tk_khoa_&_giang_vien` ``)
     - `student` → `req.user.studentProfile` (từ `sinh_vien`, kèm cờ `has_face_registered`)
     - `faculty_manager` → `req.user.facultyProfile` (JOIN `` `tk_khoa_&_giang_vien` `` với `khoa`)
  5. Gọi `next()`.
- **`optionalAuthMiddleware` (`src/middlewares/optionalAuthMiddleware.js`):**
  - Không bao giờ chặn request. Nếu không có token, token hết hạn hoặc tài khoản bị khóa → gán `req.user = { id: null, username: null, role: 'guest' }` rồi `next()`. Dùng cho chatbot RAG để khách tuyển sinh và người dùng đã đăng nhập dùng chung endpoint.
- **`roleMiddleware(allowedRoles)` (`src/middlewares/roleMiddleware.js`):**
  - Kiểm tra `roles.includes(req.user.role)`. Sai vai trò → trả `403` ngay tại tầng route, không chạm tới Controller.
- **`uploadMiddleware` (`src/middlewares/uploadMiddleware.js`):**
  - Dùng `multer.diskStorage`, chỉ cho phép `image/jpeg`, `image/png`, `image/webp`, `image/jpg` tối đa `10MB`.
  - Tự phân loại thư mục: field `avatar` hoặc URL chứa `/register-face`, `/avatar` → `src/uploads/avatars/`; còn lại → `src/uploads/checkins/`.
  - Riêng upload tài liệu RAG (`ragRoutes.js`) dùng storage riêng lưu vào `src/uploads/rag_docs/` (PDF, DOCX, MD, TXT, CSV, tối đa `20MB`).
  - Riêng detect-pose/proctor trong E-Learning (`studentRoutes.js`, `teacherRoutes.js`, `facultyRoutes.js`) dùng `multer.memoryStorage()` để đọc thẳng `req.file.buffer` trên RAM, không ghi rác ra ổ đĩa.

### 2.5. Kiểm tra phiên lúc khởi động ứng dụng (`useAuth.js`)

Khi người dùng mở hoặc F5 trang web:
1. `AuthProvider` khởi tạo `user` từ `authService.getSavedUser()` — hàm này **kiểm tra bắt buộc phải có cả `smartedu_token` lẫn `smartedu_user`**; nếu thiếu token sẽ tự xóa `smartedu_user` cũ để tránh hiện trạng thái đăng nhập giả.
2. `useEffect` gọi `GET /api/auth/me` để xác thực lại token với Backend và đồng bộ profile mới nhất.
3. Nếu lỗi hoặc hết hạn → gọi `authService.logout()` xóa sạch `localStorage` và đưa `user` về `null`.
4. Khi bấm **Đăng xuất** → xóa `localStorage`, gọi `toast.flash('success', 'Đã đăng xuất khỏi hệ thống.')` (lưu tạm vào `sessionStorage` để hiển thị sau reload), rồi chuyển hướng về `/`.

---

## 3. Chiều về: `Backend_nodejs` → `Frontend_react`

### 3.1. Chiều về đồng bộ (REST Response & Error Handler)

- **Thành công:** Controller trả JSON chuẩn `{ success: true, data, message }`.
  - Axios Response Interceptor (`api.js` dòng 22) thực hiện `(response) => response.data`, nên code ở component nhận trực tiếp `{ success, data, message }` thay vì `res.data.data`.
- **Thất bại (4xx / 5xx):**
  - Các lỗi chưa bắt trong middleware/route được chuyển về `errorMiddleware` (`src/middlewares/errorMiddleware.js`), trả JSON `{ success: false, message, error }` (chỉ lộ `stack` khi `NODE_ENV === 'development'`).
  - Axios Response Interceptor (`api.js` dòng 23–36):
    - Nếu `status === 401`: tự động xóa `smartedu_token` + `smartedu_user` và redirect về `/login` (nếu chưa ở trang login).
    - Tạo `customError = new Error(message)` gắn kèm `customError.response` và `customError.data` để UI đọc được mã lỗi nghiệp vụ (VD: `FACE_NOT_REGISTERED`, `NO_FACE_REGISTERED`, `ADMIN_ONLY_FACE_REGISTRATION`).

### 3.2. Chiều về thời gian thực (Push từ Server xuống Trình duyệt)

Hệ thống kết hợp **4 lớp đồng bộ song song** để đảm bảo thông báo không bao giờ bị trễ hoặc mất, kể cả khi bị mạng/proxy chặn SSE:

```mermaid
flowchart TB
    TRIG["Tác nhân phát sinh sự kiện<br/>(Admin gửi thông báo / GV mở điểm danh /<br/>Phòng Đào tạo công bố điểm / Lead tuyển sinh...)"]
    FCM_SVC["fcmService.sendNotification()<br/>(src/services/fcmService.js)"]
    MYSQL[("INSERT INTO thong_bao_he_thong<br/>(MySQL)")]
    SSE_SRV["sseNotificationService.sendToUsers()<br/>(Map: userId -> Set res)"]
    FB_ADMIN["Firebase Admin SDK<br/>admin.messaging().sendEachForMulticast()"]

    subgraph Browser["Frontend_react (useNotificationCenter.js)"]
        SSE_CL["EventSource<br/>/api/notifications/stream?token=..."]
        POLL["Polling dự phòng<br/>mỗi 10 giây"]
        BC["BroadcastChannel<br/>smartedu_notifications_sync"]
        FCM_CL["onMessageListener()<br/>Firebase Client"]
        UI_OUT["1. Chèn đầu danh sách chuông<br/>2. Tăng unreadCount + badge document.title<br/>3. Phát chuông Web Audio API (D5 -> A5)<br/>4. Bật Toast nổi"]
    end

    TRIG --> FCM_SVC
    FCM_SVC --> MYSQL
    FCM_SVC -->|"Độ trễ < 20ms"| SSE_SRV
    FCM_SVC -.->|"Nếu có Firebase key + fcm_token"| FB_ADMIN

    SSE_SRV -->|"data: { type: 'NOTIFICATION', data }\\n\\n"| SSE_CL
    FB_ADMIN -.-> FCM_CL
    MYSQL -->|"GET /unread-count & /notifications"| POLL
    SSE_CL --> UI_OUT
    FCM_CL --> UI_OUT
    POLL --> UI_OUT
    BC <-->|"Đồng bộ đa tab cùng trình duyệt"| UI_OUT
```

Chi tiết từng hàm phối hợp:
1. **Backend — `sseNotificationService.js` (Singleton):**
   - Lưu danh sách kết nối đang mở trong `this.clients = new Map()` (`userId` → `Set<{ res, req, connectedAt }>`). Một người dùng mở nhiều tab sẽ giữ nhiều object `res` trong cùng `Set`.
   - `addClient(userId, req, res)`: đặt header `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`, gọi `res.flushHeaders()`, gửi gói tin chào `type: 'CONNECTED'`, và đăng ký `req.on('close', ...)` để tự dọn bộ nhớ khi tab đóng/reload.
   - `sendToUser(userId, data)` / `sendToUsers(userIds, data)` / `broadcast(data)`: ghi khung chuẩn SSE `data: <JSON>\n\n` xuống tất cả socket đang mở của user.
   - **Heartbeat keep-alive:** `setInterval` mỗi **`25000ms`** gửi `: ping\n\n` để giữ kết nối không bị proxy/trình duyệt cắt ngang.
2. **Backend — `fcmService.js`:**
   - Là điểm vào duy nhất cho mọi thông báo nghiệp vụ (`sendToStudents`, `sendToClassCourse`, `sendToTeachers`, `sendToFacultyManagers`, `sendToAdmins`).
   - Thứ tự thực thi trong `sendNotification()`: **(1)** `INSERT` vào bảng `thong_bao_he_thong` (MySQL) → **(2)** bắn SSE tức thời qua `sseNotificationService.sendToUsers()` → **(3)** nếu có `fcm_token` trong bảng `users` và Firebase Admin đã cấu hình (không ở chế độ Mock Mode của `firebaseAdmin.js`), gửi Web Push multicast qua Google FCM.
3. **Frontend — `useNotificationCenter.js`:**
   - Mở `EventSource('http://localhost:5000/api/notifications/stream?token=' + encodeURIComponent(token))`.
   - Nhận gói `{ type: 'NOTIFICATION', data }` → chèn lên đầu state `notifications`, tăng `unreadCount`, phát âm thanh Harmonic Chime bằng `Web Audio API` (nốt D5 `587.33 Hz` → A5 `880 Hz`), bật popup toast.
   - Nếu `eventSource.onerror` (VD: backend restart bằng nodemon → `ERR_CONNECTION_RESET`) → đóng stream và tự kết nối lại sau **`5000ms`**.
   - **Dự phòng song song:** Polling `fetchUnreadCount()` + `fetchNotifications()` mỗi **`10000ms`**, đồng bộ đa tab qua `BroadcastChannel('smartedu_notifications_sync')`, và cập nhật tiêu đề tab trình duyệt dạng `(3) SmartEdu...`.

---

## 4. Các hàng đợi & cơ chế điều phối đặc biệt ở Frontend

Ngoài luồng HTTP/SSE, Frontend có 3 cơ chế hàng đợi/đồng bộ quan trọng:

1. **Hàng đợi mở Camera tuần tự (Mutex Queue) — `Frontend_react/src/utils/cameraHelper.js`:**
   - Giải quyết lỗi `NotReadableError: Could not start video source` trên Windows khi React 18 `<StrictMode>` mount 2 lần hoặc chuyển tab nhanh.
   - Mọi màn hình camera gọi `openCameraStream()`, hàm này nối tuần tự từng tác vụ vào promise chain `cameraQueue`:
     1. Hủy stream cũ trong `activeStreams` (`stopAllActiveCameraStreams()`).
     2. Chờ tối thiểu `220ms` kể từ `lastStoppedAt` để driver Windows DirectShow/MediaFoundation nhả khóa phần cứng.
     3. Thử lần lượt các ràng buộc: cấu hình ưu tiên → bỏ `facingMode` → `{ video: true }` → duyệt từng `deviceId` (nếu có nhiều webcam/camera ảo).
2. **Hàng đợi Flash Toast — `Frontend_react/src/utils/notify.js`:**
   - Toast toàn cục gắn ở góc trên phải màn hình (`createPortal`).
   - Hỗ trợ `toast.flash(type, msg)` lưu vào `sessionStorage` trước khi `window.location.href` chuyển trang (dùng lúc đăng xuất), sau đó `main.jsx` gọi `flushFlashToast()` khi trang mới tải xong để hiện thông báo mượt mà.
3. **Auto-save & Proctoring Heartbeat — `ProctoredQuizRoom.jsx` / `StudentOnlineLearning.jsx`:**
   - Trong lúc làm bài thi trực tuyến, bản nháp đáp án được auto-save định kỳ lên MongoDB (`online_attempt_drafts` qua `PUT /api/student/online/attempts/:attemptId/draft`) để không làm nghẽn MySQL.
   - Khi nộp bài (`POST /submit`), Backend gộp đáp án nháp trong MongoDB với dữ liệu gửi lên rồi chấm điểm tự động và ghi kết quả chính thức vào MySQL (`bai_lam_sinh_vien`).

---

## 5. Tài vụ nền ở Backend (`Backend_nodejs/src/services/scheduleLifecycleService.js`)

Bên cạnh luồng theo request từ Frontend, `app.js` khởi chạy daemon nền `startScheduleLifecycleDaemon(5 * 60 * 1000)` chạy mỗi **5 phút** để tự động cập nhật trạng thái vòng đời các buổi học/lớp học phần mà không cần người dùng bấm nút.
