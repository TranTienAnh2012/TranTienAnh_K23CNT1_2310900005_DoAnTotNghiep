# Luồng Hoạt động `Face_ai (:8000)` & Các Điểm Gọi Chéo

Tài liệu này giải thích chi tiết kiến trúc nội bộ của microservice **`Face_ai`**, từng hàm xử lý thị giác máy tính (YuNet + SFace + Anti-Spoofing + Head Pose), và **toàn bộ 2 con đường gọi chéo** từ `Frontend_react` và `Backend_nodejs` sang `Face_ai`.

---

## 1. Kiến trúc nội bộ của `Face_ai` (Stateless Python FastAPI)

`Face_ai` chạy tại **`http://127.0.0.1:8000`** (`Face_ai/app/main.py`) và được thiết kế hoàn toàn **Stateless (không kết nối DB)**:
- Không giữ MySQL hay MongoDB connection.
- Toàn bộ vector khuôn mặt mẫu (`face_embedding` 512 chiều JSON) được lưu trong **MySQL** (`sinh_vien.face_embedding` và `` `tk_khoa_&_giang_vien`.face_embedding ``).
- Mỗi khi cần so sánh, `Backend_nodejs` đọc vector từ MySQL và gửi kèm sang `Face_ai` (hoặc tự tính `cosineSimilarity()` ngay trong `faceAiService.js` khi đối soát 1:N / chống trùng lặp).

### Các router & endpoints của `Face_ai`

`app/main.py` gắn `endpoints_router` ở cả gốc `/` lẫn tiền tố `/api`:

| Endpoint | Hàm xử lý (`Face_ai/app/api/endpoints.py`) | Đầu vào | Đầu ra chính |
| --- | --- | --- | --- |
| `GET /health` | `health_check()` | — | Trạng thái `yunet_exists`, `sface_exists` |
| `POST /extract-embedding` | `extract_face_embedding(file)` | `file` (ảnh upload) | `{ success, embedding, quality, box, message }` |
| `POST /verify-face` | `verify_face(file, registered_embedding, threshold)` | `file` + JSON vector mẫu + ngưỡng | `{ success, is_match, similarity_score, threshold, checkin_embedding, message }` |
| `POST /detect-pose`<br/>*(alias: `/face/detect-pose`, `/detect_with_identity`)* | `detect_face_pose(file)` | `file` (frame nhỏ 320×240) | `{ success, face_detected, face_count, bbox, pose, landmarks, quality, liveness }` |

### Các hàm xử lý cốt lõi bên trong `Face_ai/app/services/`

1. **`detector.py` — `FaceDetector` (`detector_instance`):**
   - **Khởi tạo (`_init_detector`):** Nạp mô hình **YuNet** (`cv2.FaceDetectorYN.create`, `score_threshold=0.6`, `nms_threshold=0.3`). Nếu OpenCV không có YuNet, `detect_face()` fallback sang **Haar Cascade**.
   - **`detect_face(image_bytes)`:** Giải mã ảnh BGR → `setInputSize((w, h))` → tìm khuôn mặt có `confidence` cao nhất → cắt vùng mặt kèm padding 12% (`pad_x`, `pad_y`) → chuẩn hóa `160×160` tính độ nét (`blur_score` = phương sai Laplacian) và độ sáng (`brightness` = mean grayscale) → gọi `check_anti_spoofing(cropped)`. Trả về `(cropped, bbox, quality, img_bgr)`.
   - **`check_anti_spoofing(crop_bgr)`:** Kiểm tra giả mạo (ảnh in / màn hình điện thoại) bằng 3 chỉ số:
     - `norm_texture = min(1.0, laplacian_var / 250.0)` (tần số cao, họa tiết Moiré)
     - `chroma_score = min(1.0, skin_ratio / 0.35)` (tỷ lệ sắc tố da trong không gian màu **YCrCb**: `130 ≤ Cr ≤ 175`, `75 ≤ Cb ≤ 130`)
     - `glare_penalty = max(0.0, 1.0 - glare_ratio * 8.0)` (phát hiện phản xạ lóa sáng màn hình `HSV Value > 252`)
     - Điểm tổng hợp:
       $$\text{liveness\_score} = \text{clip}(0.40 \times \text{norm\_texture} + 0.40 \times \text{chroma\_score} + 0.20 \times \text{glare\_penalty},\ 0,\ 1)$$
     - Kết luận `is_live = liveness_score >= 0.45`.
   - **`detect_pose(image_bytes)`:** Phát hiện số lượng khuôn mặt hợp lệ (`face_count`, confidence ≥ 0.65) và 5 điểm mốc từ YuNet (`right_eye`, `left_eye`, `nose_tip`, `mouth_right`, `mouth_left`) để ước lượng góc 3D:
     - **Yaw** (quay trái/phải): dựa trên tỷ lệ khoảng cách mắt–mũi `(dist_r - dist_l) / eye_dist * 45°`, kẹp trong `[-45°, 45°]`.
     - **Pitch** (ngửa/cúi): dựa trên chênh lệch dọc `((nose_mouth_dy - eye_nose_dy) / (eye_nose_dy + nose_mouth_dy) + 0.11) * 45°` (bù lệch giải phẫu tự nhiên `+0.11`).
     - **Roll** (nghiêng đầu): `degrees(atan2(le.y - re.y, le.x - re.x))`.
     - Phân nhãn `pose`: `TURN_LEFT` (`yaw >= 12`), `TURN_RIGHT` (`yaw <= -12`), `LOOK_UP` (`pitch >= 2.0`), `LOOK_DOWN` (`pitch <= -6.0`), mặc định `STRAIGHT`.
     - Đồng thời trả về `quality` và `liveness` cho cả HUD đăng ký mặt lẫn giám sát thi trực tuyến.

2. **`embedder.py` — `FaceEmbedder` (`embedder_instance`):**
   - **Khởi tạo (`_init_recognizer`):** Nạp mô hình **SFace** (`cv2.FaceRecognizerSF.create`).
   - **`extract_features(cropped_face_bgr, full_img_bgr, bbox)`:**
     - Sử dụng mảng 15 phần tử (`raw_face`: bbox + 5 landmarks + score) gọi `alignCrop()` để căn chỉnh khuôn mặt về chuẩn, sau đó `feature()` trích xuất vector đặc trưng và **chuẩn hóa L2** (`feature / norm(feature)`).
     - Nếu SFace lỗi/không khả dụng → fallback thuật toán **DCT** trên ảnh xám `112×112` lấy `16×32 = 512` hệ số tần số thấp và chuẩn hóa L2.

3. **`matcher.py`:**
   - **`cosine_similarity(vec1, vec2)`:**
     $$\text{score} = \text{clip}\left(\frac{\vec{v}_1 \cdot \vec{v}_2}{\|\vec{v}_1\| \cdot \|\vec{v}_2\|},\ 0,\ 1\right)$$
   - **`verify_match(similarity, threshold)`:** Trả `similarity >= threshold` (ngưỡng mặc định do `Backend_nodejs` truyền từ `env.js`: `SIMILARITY_THRESHOLD = 0.52`, chống trùng lặp `DUPLICATE_FACE_THRESHOLD = 0.48`).

---

## 2. Hai con đường gọi chéo sang `Face_ai`

### Đường 1: Gọi TRỰC TIẾP `Frontend_react` → `Face_ai (:8000)` *(Fast Path)*

Dùng để vẽ khung ngắm HUD 60 FPS (gửi ảnh thu nhỏ `320×240` định kỳ ~`85ms/lần` qua `fetch()` để tránh đi vòng qua Node.js):

| Tệp Frontend | Endpoint gọi thẳng | Mục đích |
| --- | --- | --- |
| `components/auth/FaceCameraScanner.jsx` | `POST http://localhost:8000/detect-pose` | HUD đăng nhập Face AI; khi mặt ổn định 2 frame tự gọi sang Backend `/api/auth/login-face` |
| `components/auth/FaceLoginModal.jsx` | `POST http://localhost:8000/detect-pose` | Modal đăng nhập Face AI tương tự |
| `pages/student/ClassCheckin.jsx` | `POST http://localhost:8000/detect-pose` | HUD điểm danh lớp học; ổn định thì gọi `/api/student/attendance/checkin` |
| `pages/student/ExamCheckin.jsx` | `POST http://localhost:8000/detect-pose` | HUD check-in phòng thi; ổn định thì gọi `/api/student/exams/checkin` |
| `pages/teacher/TeacherFaceAttendanceModal.jsx` | `POST http://localhost:8000/detect-pose` | HUD điểm danh GV mở lớp & quét SV hộ |
| `pages/common/AccountSettingsPage.jsx` | `POST ${FACE_AI_URL}/detect-pose` | Kiểm thử nhận diện khuôn mặt cá nhân |
| `pages/admin/face/FaceRegistrationManagement.jsx` | `POST http://localhost:8000/detect-pose`<br/>`POST http://localhost:8000/verify-face` | HUD căn chỉnh góc mặt 5 hướng & đối soát nhanh tại màn hình Admin |
| `pages/teacher/TeacherFaceRegistration.jsx` | `POST http://localhost:8000/detect-pose`<br/>`POST http://localhost:8000/extract-embedding` | HUD căn chỉnh góc mặt & kiểm tra trích xuất vector *(lưu ý: API lưu đăng ký mặt của GV/SV hiện bị khóa 403 `ADMIN_ONLY_FACE_REGISTRATION`)* |

> **Cơ chế chịu lỗi trên HUD:** Nếu `Face_ai` đang bận hoặc chưa chạy, hầu hết màn hình HUD đều có `fallbackClientDetection()` vẽ khung ngắm ước lượng ở giữa màn hình để giao diện không bị treo.

### Đường 2: Gọi QUA CỔNG `Frontend_react` → `Backend_nodejs (:5000)` → `faceAiService.js` → `Face_ai (:8000)` *(Authoritative Path)*

Mọi thao tác xác thực danh tính, lưu vector, cộng điểm danh hoặc kiểm tra thi đều đi qua `Backend_nodejs/src/services/faceAiService.js`:

| Hàm trong `faceAiService.js` | Endpoint `Face_ai` được gọi | Các Controller gọi tới |
| --- | --- | --- |
| `extractEmbedding(imageInput, filename)` | `POST /extract-embedding` (`timeout: 15s`, kèm `x-internal-secret`) | • `auth/authController.js` (`loginFace`)<br/>• `admin/userController.js` (`registerStudentFace`, `registerTeacherFace`, `checkDuplicateFace`)<br/>• `student/profileController.js` & `teacher/scheduleController.js` *(bị route khóa 403 chỉ Admin đăng ký)* |
| `verifyFace(imageInput, registeredEmbedding, filename)` | `POST /verify-face` | • `student/attendanceController.js` (`checkinSession`)<br/>• `student/examController.js` (`checkinExam`)<br/>• `teacher/attendanceController.js` (`teacherCheckin`, `studentAssistedCheckin`)<br/>• `common/onlineLearningController.js` (`verifyStudentFaceBuffer` dùng cho mở bài thi, xác minh giữa giờ & hiện diện bài giảng)<br/>• `auth/authController.js` (`testFaceVerify`) |
| `detectPose(imageInput, filename)` | `POST /detect-pose` | • `common/onlineLearningController.js` (`studentDetectPose` — API `POST /api/student/online/detect-pose`)<br/>• `teacher/scheduleController.js` (`detectPose` — API `POST /api/teacher/detect-pose`) |
| `findDuplicateFace(cameraVec, excludeStudentId, excludeTeacherId)` | **Chạy nội bộ tại Node.js** (không gọi `Face_ai`) | Đọc toàn bộ `face_embedding` của `sinh_vien` và `` `tk_khoa_&_giang_vien` `` từ MySQL, tự tính `this.cosineSimilarity()` với ngưỡng `DUPLICATE_FACE_THRESHOLD` (`0.48`) |

---

## 3. Các kịch bản Sequence Diagram chi tiết

### 3.1. Đăng nhập Face AI 2 bước (1:1 có kiểm tra tài khoản trước)

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant FE as FaceCameraScanner.jsx
    participant BE as Backend (:5000)<br/>authController
    participant FAI as Face_ai (:8000)
    participant DB as MySQL (:3309)

    Note over U,FE: Bước 1: Định danh hồ sơ
    U->>FE: Nhập MSSV / Mã GV / Email
    FE->>BE: POST /api/auth/check-face-account { identifier }
    BE->>DB: Tìm trong sinh_vien -> tk_khoa_&_giang_vien
    DB-->>BE: Trả thông tin cơ bản + kiểm tra face_embedding IS NOT NULL
    BE-->>FE: 200 OK (hiện thẻ hồ sơ, mở Bước 2)

    Note over U,FE: Bước 2: Camera HUD (trực tiếp) + Xác thực 1:1 (qua Backend)
    FE->>FE: cameraHelper.openCameraStream() (Mutex queue)
    loop Mỗi ~85ms (60 FPS HUD)
        FE->>FAI: POST /detect-pose (frame 320x240)
        FAI-->>FE: bbox, landmarks, pose, liveness
        FE->>FE: Vẽ lưới Mesh & bounding box LERP
    end
    Note over FE: Ổn định >= 2 frames (hoặc bấm Quét)
    FE->>BE: POST /api/auth/login-face (FormData: frame + identifier)
    BE->>FAI: faceAiService.extractEmbedding(imagePath) -> POST /extract-embedding
    FAI-->>BE: cameraVec (512 chiều chuẩn hóa L2)
    BE->>DB: Lấy face_embedding của đúng tài khoản identifier (hoặc 1:N nếu bỏ trống)
    BE->>BE: Tính cosineSimilarity(cameraVec, dbVec)
    alt Độ tương đồng >= SIMILARITY_THRESHOLD (0.52)
        BE-->>FE: 200 OK { token JWT, user, similarity }
        FE->>FE: Lưu localStorage & chuyển tới Dashboard theo role
    else Không khớp
        BE-->>FE: 400 / 401 thông báo thất bại
    end
```

### 3.2. Đăng ký khuôn mặt mẫu & Chống trùng danh tính (Chỉ Admin)

```mermaid
sequenceDiagram
    autonumber
    actor AD as Admin
    participant FE as FaceRegistrationManagement.jsx
    participant BE as Backend (:5000)<br/>userController
    participant FAI as Face_ai (:8000)
    participant DB as MySQL (:3309)
    participant NOTI as fcmService + SSE

    AD->>FE: Quét mặt / tải ảnh cho SV hoặc GV
    FE->>BE: POST /api/admin/students/:id/register-face (avatar)
    BE->>BE: uploadMiddleware lưu src/uploads/avatars/
    BE->>FAI: faceAiService.extractEmbedding(imagePath)
    FAI-->>BE: embedding + quality + box
    BE->>BE: faceAiService.findDuplicateFace(embedding, excludeId)
    BE->>DB: Đọc toàn bộ face_embedding từ sinh_vien & tk_khoa_&_giang_vien
    alt Trùng với người khác (>= 0.48)
        BE-->>FE: 409 / 400 Cảnh báo trùng khuôn mặt (trả thông tin người trùng)
    else Hợp lệ
        BE->>DB: UPDATE sinh_vien SET face_embedding=?, avatar_url=?
        BE->>NOTI: fcmService.sendToStudents([id], ...) -> MySQL + SSE + FCM
        BE-->>FE: 200 OK Đăng ký thành công
    end
```

### 3.3. Điểm danh lớp học (Face AI + GPS) & Thông báo thời gian thực

1. **Giảng viên mở ca điểm danh:** `TeacherFaceAttendanceModal.jsx` → `POST /api/teacher/sessions/:sessionId/teacher-checkin` → `faceAiService.verifyFace()` đối soát mặt giảng viên → cập nhật trạng thái buổi học & ghi `teacher_checkin_at` → gọi `fcmService.sendToClassCourse()` bắn thông báo **SSE + FCM** tới toàn bộ sinh viên trong lớp học phần.
2. **Sinh viên điểm danh:** `ClassCheckin.jsx`:
   - Mở camera qua `cameraHelper.openCameraStream()`, lấy tọa độ GPS qua `useGeolocation()`.
   - Gọi `POST http://localhost:8000/detect-pose` liên tục để căn chỉnh khuôn mặt.
   - Chụp ảnh gửi `POST /api/student/attendance/checkin` (`FormData: captured_image, buoi_hoc_id, lat, lng`).
   - Backend (`student/attendanceController.js`) kiểm tra lần lượt: **(1)** bán kính GPS hợp lệ (`gpsService`) → **(2)** lấy `face_embedding` từ MySQL → **(3)** gọi `faceAiService.verifyFace()` → **(4)** tính đi muộn (`Present` trong 15 phút đầu kể từ `teacher_checkin_at`, sau 15 phút là `Late`) → **(5)** `INSERT/UPDATE` vào `lich_su_diem_danh`.

### 3.4. Giám sát thi trực tuyến (`ProctoredQuizRoom` + Face AI + MongoDB + MySQL)

1. **Cổng vào bài thi:** `POST /api/student/online/assignments/:id/start` kèm ảnh camera → Backend gọi `verifyStudentFaceBuffer()` → `faceAiService.verifyFace()` đối soát đúng sinh viên mới tạo lượt làm bài trong `bai_lam_sinh_vien` (MySQL) và ghi sự kiện `START_VERIFIED` vào `proctor_event_logs` (MongoDB).
2. **Trong lúc làm bài:**
   - Gửi frame kiểm tra qua `POST /api/student/online/detect-pose` (dùng `multer.memoryStorage()`, gọi `faceAiService.detectPose(req.file.buffer)` kiểm tra `NO_FACE`, `MULTI_FACE`, `LOOK_AWAY`, `SPOOF_SUSPECTED`).
   - Mọi vi phạm (Face AI hoặc rời tab/thoát fullscreen/copy-paste) gửi về `POST /api/student/online/attempts/:attemptId/proctor-event` → lưu log time-series & ảnh bằng chứng vào **MongoDB** (`proctor_event_logs`), đánh giá bởi domain policy `src/domain/proctoringPolicy.js` (chế độ `FlagForReview` hoặc `AutoSubmit` khi vượt ngưỡng vi phạm/điểm liêm chính < 40).
   - Xác minh danh tính giữa giờ qua `POST /api/student/online/attempts/:attemptId/verify-identity` → `faceAiService.verifyFace()`.
3. **Đồng bộ điểm & thông báo:** Khi nộp bài hoặc chấm xong tự luận, `Backend_nodejs` lưu điểm chính thức vào MySQL và gọi `fcmService` đẩy thông báo về cho sinh viên/giảng viên.

---

## 4. Lưu ý vận hành & bảo mật cần nhớ

1. **Chế độ dự phòng Dev (`NODE_ENV === 'development'`):** Trong `faceAiService.js`, khi `extractEmbedding()` không kết nối được `:8000`, hàm trả về vector ngẫu nhiên 512 chiều thay vì báo lỗi. **Không** được test đăng ký/đăng nhập mặt khi `Face_ai` đang tắt.
2. **Xác thực nội bộ:** `Face_ai/app/api/endpoints.py` hiện chưa kiểm tra header `x-internal-secret` (khác với `Rag_Chat_AI` có `verify_internal_secret`). Khi triển khai thực tế lên server, nên chặn port `8000` khỏi internet (chỉ cho phép gọi nội bộ từ `Backend_nodejs`) và bật dependency kiểm tra secret.
3. **Ngưỡng (Threshold) có thể lệch giữa các file nếu không đọc cùng biến môi trường:**
   - `Backend_nodejs/src/config/env.js`: `SIMILARITY_THRESHOLD = 0.52`, `DUPLICATE_FACE_THRESHOLD = 0.48`.
   - `Face_ai/app/services/matcher.py`: default parameter `threshold = 0.68` (nhưng khi Backend gọi `/verify-face`, Backend luôn truyền rõ `config.SIMILARITY_THRESHOLD` trong form-data nên thực tế chạy theo ngưỡng của Backend).
4. **Dữ liệu upload ảnh điểm danh/giám sát:** Ảnh bằng chứng proctoring nằm trong `Backend_nodejs/src/uploads/proctoring/` (đã đưa vào `.gitignore`); ảnh avatar/check-in nằm trong `src/uploads/avatars/` và `src/uploads/checkins/`.
