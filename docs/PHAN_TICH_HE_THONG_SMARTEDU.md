# BÁO CÁO PHÂN TÍCH HỆ THỐNG SMARTEDU
## HỆ THỐNG QUẢN LÝ ĐÀO TẠO & ĐIỂM DANH SINH VIÊN BẰNG NHẬN DIỆN KHUÔN MẶT (FACE AI & GPS)

> **Đề tài:** Hệ thống Quản lý Đào tạo & Điểm danh Sinh viên bằng Nhận diện Khuôn mặt  
> **Sinh viên thực hiện:** Trần Tiến Anh  
> **Mã sinh viên:** 2310900005 - Lớp: K23CNT1  
> **Căn cứ nghiệp vụ:** Cổng thông tin đào tạo Đại học kết hợp Hệ thống Nhận diện Trí tuệ Nhân tạo  

---

## MỤC LỤC
1. [TỔNG QUAN DỰ ÁN VÀ BỐI CẢNH](#1-tổng-quan-dự-án-và-bối-cảnh)
2. [PHÂN TÍCH YÊU CẦU HỆ THỐNG](#2-phân-tích-yêu-cầu-hệ-thống)
   - [2.1. Yêu cầu chức năng (Functional Requirements)](#21-yêu-cầu-chức-năng-functional-requirements)
   - [2.2. Yêu cầu phi chức năng (Non-Functional Requirements)](#22-yêu-cầu-phi-chức-năng-non-functional-requirements)
   - [2.3. Bảng phân tích Tác nhân (Actors Matrix)](#23-bảng-phân-tích-tác-nhân-actors-matrix)
3. [MÔ HÌNH HÓA USE CASE HỆ THỐNG](#3-mô-hình-hóa-use-case-hệ-thống)
   - [3.1. Sơ đồ Use Case tổng thể](#31-sơ-đồ-use-case-tổng-thể)
   - [3.2. Mô tả các Use Case cốt lõi](#32-mô-tả-các-use-case-cốt-lõi)
4. [PHÂN TÍCH KIẾN TRÚC HỆ THỐNG](#4-phân-tích-kiến-trúc-hệ-thống)
   - [4.1. Kiến trúc phân tầng (Multi-tier Architecture)](#41-kiến-trúc-phân-tầng-multi-tier-architecture)
   - [4.2. Luồng xử lý nghiệp vụ Điểm danh Face AI & GPS](#42-luồng-xử-lý-nghiệp-vụ-điểm-danh-face-ai--gps)
5. [PHÂN TÍCH DỮ LIỆU & MÔ HÌNH THỰC THỂ (ERD)](#5-phân-tích-dữ-liệu--mô-hình-thực-thể-erd)
   - [5.1. Mô hình thực thể liên kết (ERD)](#51-mô-hình-thực-thể-liên-kết-erd)
   - [5.2. Danh mục 12 bảng thực thể cốt lõi](#52-danh-mục-12-bảng-thực-thể-cốt-lõi)
6. [CÔNG NGHỆ VÀ GIẢI PHÁP TRIỂN KHAI](#6-công-nghệ-và-giải-pháp-triển-khai)
7. [ĐÁNH GIÁ ƯU ĐIỂM & ĐỊNH HƯỚNG PHÁT TRIỂN](#7-đánh-giá-ưu-điểm--định-hướng-phát-triển)

---

## 1. TỔNG QUAN DỰ ÁN VÀ BỐI CẢNH

### 1.1. Bối cảnh thực tiễn
Trong công tác quản lý đào tạo tại các trường đại học và cao đẳng, hai bài toán quan trọng hàng đầu là:
1. **Quản trị học vụ đa tầng:** Quản lý cơ cấu khoa, ngành học, chương trình đào tạo tín chỉ, đăng ký học phần, hồ sơ sinh viên và phân quyền chặt chẽ giữa Ban Giám hiệu (Admin) và Ban Chủ nhiệm Khoa (Faculty Manager).
2. **Kiểm soát chuyên cần và giám sát thi cử:** Phương pháp điểm danh truyền thống (gọi tên thủ công, ký giấy điểm danh) tốn nhiều thời gian giảng dạy, dễ gian lận (điểm danh hộ, ký hộ), dữ liệu phân tán và chậm cập nhật.

### 1.2. Mục tiêu hệ thống SmartEdu
Xây dựng nền tảng phần mềm hiện đại đáp ứng đầy đủ nghiệp vụ quản lý đào tạo theo tín chỉ, đồng thời ứng dụng công nghệ **Trí tuệ nhân tạo (Face AI)** kết hợp **Định vị không gian (GPS Geofencing)** nhằm:
* Số hóa 100% quy trình điểm danh buổi học và kiểm soát ra vào phòng thi tự động, chính xác và minh bạch.
* Phân quyền quản trị linh hoạt theo mô hình Khoa đào tạo và Toàn trường.
* Cung cấp cổng thông tin tra cứu học tập toàn diện cho sinh viên và công cụ giảng dạy, chấm điểm cho giảng viên.

---

## 2. PHÂN TÍCH YÊU CẦU HỆ THỐNG

### 2.1. Yêu cầu chức năng (Functional Requirements)

Hệ thống được chia thành 6 phân hệ nghiệp vụ chính:

1. **Phân hệ Quản trị & Xác thực (Auth & RBAC):**
   - Đăng nhập tập trung, kiểm tra phiên làm việc với chuẩn mã hóa JSON Web Token (JWT).
   - Phân định không gian làm việc và quyền hạn theo 4 vai trò: `Admin`, `Faculty Manager`, `Teacher`, `Student`.

2. **Phân hệ Quản lý Cơ cấu Đào tạo & Khung CTĐT (Academic Structure):**
   - Quản lý danh mục Khoa, Ngành học, Lớp hành chính, Niên khóa và Học kỳ.
   - Quản lý Khung Chương trình đào tạo (CTĐT): phân bổ học phần theo học kỳ, định nghĩa điều kiện tiên quyết, số tín chỉ lý thuyết/thực hành.
   - Quản lý mở Lớp học phần (LHP), thiết lập thời khóa biểu từng Buổi học và phân công giảng viên.

3. **Phân hệ Quản lý Hồ sơ Người dùng (User & Student Profile):**
   - Quản lý hồ sơ cán bộ, giảng viên và gán quyền quản lý cấp Khoa.
   - Quản lý sơ yếu lý lịch sinh viên: thông tin nhân thân, cư trú, đối tượng chính sách, thông tin tuyển sinh, tình trạng học vụ.

4. **Phân hệ Điểm danh & Nhận diện Face AI + GPS (Smart Attendance):**
   - **Đăng ký dữ liệu khuôn mặt:** Thu nhận ảnh chân dung, kiểm tra chất lượng khuôn mặt, trích xuất và lưu trữ vector đặc trưng (Face Embedding 512 chiều).
   - **Điểm danh buổi học:** So khớp khuôn mặt thời gian thực (Cosine Similarity) kết hợp tính khoảng cách vị trí thiết bị so với tọa độ phòng học/giảng đường theo công thức Haversine (ngăn chặn điểm danh hộ từ xa).
   - **Kiểm soát phòng thi:** Nhận diện và xác thực danh tính thí sinh trong danh sách ca thi trước giờ vào phòng.
   - **Giám sát & can thiệp thủ công (Manual Override):** Giảng viên theo dõi trực tiếp trạng thái điểm danh và cập nhật trạng thái vắng/muộn khi có lý do chính đáng.

5. **Phân hệ Đăng ký Học phần & Khảo thí (Course Enrollment & Exam):**
   - Sinh viên đăng ký và rút học phần theo quy định tín chỉ.
   - Nhập và quản lý điểm số: điểm chuyên cần, điểm giữa kỳ, điểm cuối kỳ và tự động tính điểm tổng kết.
   - Tổ chức ca thi: phân ca thi, chia phòng thi, xếp danh sách sinh viên dự thi.

6. **Phân hệ Báo cáo & Thống kê (Reporting & Analytics):**
   - Bảng điều khiển (Dashboard) trực quan theo từng vai trò.
   - Báo cáo tỷ lệ chuyên cần, danh sách sinh viên bị cảnh báo học vụ hoặc cấm thi theo quy chế.

---

### 2.2. Yêu cầu phi chức năng (Non-Functional Requirements)

* **Độ chính xác AI (Accuracy):** Ngưỡng tin cậy nhận diện khuôn mặt (Threshold Cosine Similarity) $\ge 0.68$, đảm bảo giảm thiểu tối đa tỷ lệ nhận nhầm (FAR - False Acceptance Rate).
* **Hiệu năng & Tốc độ phản hồi (Performance):** Thời gian trích xuất và đối sánh vector khuôn mặt $\le 0.5$ giây/lượt. Hệ thống Backend phản hồi yêu cầu API trung bình dưới 300ms.
* **Tính bảo mật (Security):** Mật khẩu người dùng được băm an toàn bằng thuật toán `bcrypt`. API được bảo vệ qua JWT Middleware. Ảnh chụp check-in và avatar mẫu được phân vùng lưu trữ có kiểm soát.
* **Độ tin cậy & Toàn vẹn dữ liệu (Data Integrity):** Dữ liệu ràng buộc khóa ngoại (Foreign Keys) nghiêm ngặt; tự động ghi vết thời gian (`created_at`, `updated_at`).
* **Tính khả dụng & Tương thích (Usability & Compatibility):** Giao diện Responsive hoạt động mượt mà trên trình duyệt máy tính để bàn, laptop và thiết bị di động (hỗ trợ gọi Camera WebRTC và Geolocation API).

---

### 2.3. Bảng phân tích Tác nhân (Actors Matrix)

| Tác nhân (Actor) | Mô tả vai trò | Phạm vi tác nghiệp chính |
| :--- | :--- | :--- |
| **Quản trị viên (Admin)** | Quản trị cấp cao nhất của trường | Cấu hình tham số hệ thống, quản lý tài khoản người dùng, quản trị Khoa, Môn học, Khung CTĐT toàn trường, xem báo cáo tổng hợp. |
| **Quản lý Khoa (Faculty Manager)** | Trưởng khoa, Phó khoa, Giáo vụ khoa | Quản trị dữ liệu nội bộ Khoa: Giảng viên, Sinh viên, Lớp sinh hoạt, Khung CTĐT của Khoa; mở Lớp học phần và phân công giảng dạy. |
| **Giảng viên (Teacher)** | Cán bộ trực tiếp giảng dạy | Xem lịch dạy, kích hoạt phiên điểm danh Face AI cho buổi học, duyệt điểm danh, nhập điểm học phần, giám sát check-in ca thi. |
| **Sinh viên (Student)** | Người học trong nhà trường | Đăng ký khuôn mặt mẫu, tra cứu lịch học/lịch thi, thực hiện check-in điểm danh (Camera + GPS), xem kết quả học tập và học phí. |

---

## 3. MÔ HÌNH HÓA USE CASE HỆ THỐNG

### 3.1. Sơ đồ Use Case tổng thể

```mermaid
flowchart LR
    subgraph Actors["Tác nhân"]
        Admin["Quản trị viên (Admin)"]
        Faculty["Quản lý Khoa"]
        Teacher["Giảng viên"]
        Student["Sinh viên"]
    end

    subgraph AuthModule["Phân hệ Xác thực & Hồ sơ"]
        UC_Login["Đăng nhập / Đổi mật khẩu"]
        UC_Profile["Xem / Cập nhật hồ sơ cá nhân"]
        UC_FaceReg["Đăng ký khuôn mặt mẫu (Face Embedding)"]
    end

    subgraph AcademicModule["Phân hệ Quản lý Đào tạo"]
        UC_ManageFaculty["Quản lý Khoa / Ngành / Lớp"]
        UC_ManageCurriculum["Quản lý Khung CTĐT & Môn học"]
        UC_OpenClass["Mở Lớp học phần & Lịch học"]
        UC_Enroll["Đăng ký học phần"]
    end

    subgraph AttendanceModule["Phân hệ Điểm danh & Khảo thí"]
        UC_StartSession["Kích hoạt buổi học & điểm danh"]
        UC_FaceCheckin["Điểm danh bằng Face AI + GPS"]
        UC_ManualAttendance["Duyệt / Sửa điểm danh thủ công"]
        UC_ExamCheckin["Giám sát check-in phòng thi"]
        UC_InputGrades["Nhập & Tổng kết điểm"]
    end

    Admin --> UC_Login
    Admin --> UC_ManageFaculty
    Admin --> UC_ManageCurriculum
    Admin --> UC_OpenClass

    Faculty --> UC_Login
    Faculty --> UC_ManageCurriculum
    Faculty --> UC_OpenClass

    Teacher --> UC_Login
    Teacher --> UC_Profile
    Teacher --> UC_StartSession
    Teacher --> UC_ManualAttendance
    Teacher --> UC_ExamCheckin
    Teacher --> UC_InputGrades

    Student --> UC_Login
    Student --> UC_Profile
    Student --> UC_FaceReg
    Student --> UC_Enroll
    Student --> UC_FaceCheckin
```

### 3.2. Mô tả các Use Case cốt lõi

#### Use Case 1: Điểm danh buổi học bằng Face AI & GPS
* **Tác nhân chính:** Sinh viên (Student).
* **Điều kiện tiên quyết:** Sinh viên đã đăng ký khuôn mặt mẫu; buổi học đang diễn ra và giảng viên đã mở phiên điểm danh.
* **Luồng sự kiện chính:**
  1. Sinh viên truy cập chức năng điểm danh buổi học trên giao diện.
  2. Trình duyệt yêu cầu quyền truy cập Camera và Tọa độ vị trí (Geolocation).
  3. Hệ thống chụp khung hình khuôn mặt và lấy tọa độ GPS hiện tại gửi lên Backend.
  4. Backend kiểm tra khoảng cách vị trí với tọa độ phòng học (Haversine formula). Nếu ngoài bán kính cho phép $\rightarrow$ từ chối.
  5. Backend chuyển tiếp ảnh sang Face AI Service để trích xuất vector và đối sánh với vector mẫu của sinh viên.
  6. Nếu điểm tương đồng (Confidence) $\ge$ Ngưỡng quy định $\rightarrow$ Ghi nhận điểm danh thành công với trạng thái "Có mặt", lưu ảnh chụp bằng chứng.
  7. Trả kết quả trực quan về giao diện sinh viên và cập nhật danh sách của giảng viên theo thời gian thực.

#### Use Case 2: Phân quyền Quản lý dữ liệu theo Khoa (Multi-Department Management)
* **Tác nhân chính:** Quản lý Khoa (Faculty Manager).
* **Luồng nghiệp vụ:** Khi tài khoản có vai trò Quản lý Khoa đăng nhập, hệ thống tự động lọc toàn bộ phạm vi truy vấn (Sinh viên, Giảng viên, Lớp học phần, Khung CTĐT) chỉ thuộc về Khoa tương ứng, đảm bảo tính độc lập và bảo mật dữ liệu giữa các đơn vị đào tạo.

---

## 4. PHÂN TÍCH KIẾN TRÚC HỆ THỐNG

### 4.1. Kiến trúc phân tầng (Multi-tier Architecture)

SmartEdu được thiết kế theo mô hình kiến trúc phân tầng kết hợp Service chuyên biệt, phân tách rõ ràng giữa giao diện, điều phối nghiệp vụ và tác vụ AI nặng:

```mermaid
graph TD
    subgraph Client["Tầng Giao diện (Frontend)"]
        UI["React 18 + Vite SPA"]
        WebcamModule["Webcam Capture API"]
        GPSModule["HTML5 Geolocation API"]
    end

    subgraph Gateway["Tầng Điều phối & Nghiệp vụ (Backend)"]
        Express["Node.js + Express API Server"]
        AuthMid["JWT Auth & Role Guard"]
        UploadMid["Multer File Storage"]
        GPSSvc["GPS Haversine Calculator"]
        BusinessLogic["Controllers & Domain Services"]
    end

    subgraph AIService["Tầng Trí tuệ Nhân tạo (Face AI)"]
        FastAPI["Python FastAPI Service"]
        FaceDetect["RetinaFace / OpenCV Detector"]
        FaceEmbed["ArcFace ONNX Runtime (Vector 512D)"]
        Matcher["Numpy Cosine Similarity Matcher"]
    end

    subgraph DataTier["Tầng Lưu trữ Dữ liệu"]
        MySQL[(MySQL 8.0 Database)]
        ImageStore["File System (Uploads & Checkins)"]
    end

    UI -->|HTTPS / REST API| Express
    WebcamModule -.-> UI
    GPSModule -.-> UI

    Express --> AuthMid
    AuthMid --> BusinessLogic
    BusinessLogic --> GPSSvc
    BusinessLogic -->|HTTP Request / multipart-form| FastAPI
    BusinessLogic -->|mysql2/promise| MySQL
    UploadMid --> ImageStore

    FastAPI --> FaceDetect
    FaceDetect --> FaceEmbed
    FaceEmbed --> Matcher
```

### 4.2. Luồng xử lý nghiệp vụ Điểm danh Face AI & GPS

```mermaid
sequenceDiagram
    autonumber
    actor SV as Sinh viên
    participant FE as Frontend (React)
    participant BE as Backend (Node.js)
    participant AI as Face AI (FastAPI)
    participant DB as CSDL (MySQL)

    SV->>FE: Bấm "Điểm danh buổi học"
    FE->>FE: Bật Webcam & lấy tọa độ GPS trình duyệt
    FE->>BE: POST /api/student/attendance/checkin (Ảnh chụp, Vĩ độ, Kinh độ, Buổi học ID)
    
    BE->>DB: Lấy tọa độ phòng học & vector khuôn mặt mẫu của SV
    DB-->>BE: Tọa độ phòng học & Vector 512D
    
    BE->>BE: Tính khoảng cách GPS (Haversine Formula)
    alt Khoảng cách > Bán kính cho phép (VD: 100m)
        BE-->>FE: Báo lỗi "Vị trí nằm ngoài phạm vi phòng học"
    else Vị trí hợp lệ
        BE->>AI: POST /verify-face (Ảnh chụp check-in + Vector mẫu)
        AI->>AI: Phát hiện khuôn mặt & Trích xuất vector mới
        AI->>AI: Tính Cosine Similarity
        AI-->>BE: Kết quả { is_match: true, confidence: 0.89 }
        
        alt Khớp khuôn mặt (Confidence >= Threshold)
            BE->>DB: INSERT diem_danh_nhan_dien (Trạng thái: 'CoMat', Ảnh, Thời gian)
            DB-->>BE: Ghi nhận thành công
            BE-->>FE: Phản hồi "Điểm danh thành công!"
        else Không khớp khuôn mặt
            BE-->>FE: Báo lỗi "Khuôn mặt không trùng khớp với hồ sơ"
        end
    end
```

---

## 5. PHÂN TÍCH DỮ LIỆU & MÔ HÌNH THỰC THỂ (ERD)

### 5.1. Mô hình thực thể liên kết (ERD)

Cơ sở dữ liệu của SmartEdu được tối ưu hóa chuẩn mực thành **12 bảng cốt lõi**, loại bỏ dư thừa chuẩn hóa 1-1 và đảm bảo toàn vẹn nghiệp vụ đào tạo:

```mermaid
erDiagram
    khoa ||--o{ lop : "thuộc"
    khoa ||--o{ giang_vien : "công tác"
    khoa ||--o{ chuong_trinh_dao_tao : "ban hành"
    
    lop ||--o{ sinh_vien : "chứa"
    users ||--o{ giang_vien : "xác thực"
    users ||--o{ sinh_vien : "xác thực"
    
    chuong_trinh_dao_tao ||--o{ ctdt_hoc_phan : "bao gồm"
    mon_hoc ||--o{ ctdt_hoc_phan : "tham chiếu"
    mon_hoc ||--o{ lop_hoc_phan : "giảng dạy"
    
    giang_vien ||--o{ lop_hoc_phan : "phụ trách"
    lop_hoc_phan ||--o{ buoi_hoc : "lên lịch"
    lop_hoc_phan ||--o{ dang_ky_va_ket_qua : "ghi nhận"
    
    sinh_vien ||--o{ dang_ky_va_ket_qua : "đăng ký"
    sinh_vien ||--o{ diem_danh_nhan_dien : "điểm danh"
    buoi_hoc ||--o{ diem_danh_nhan_dien : "theo dõi"
```

### 5.2. Danh mục 12 bảng thực thể cốt lõi

| STT | Tên bảng | Vai trò và Ý nghĩa nghiệp vụ |
| :---: | :--- | :--- |
| **1** | `khoa` | Đơn vị quản lý đào tạo cao nhất (Khoa CNTT, Kinh tế, Ngoại ngữ,...), đóng vai trò gốc rễ cho phân quyền. |
| **2** | `lop` | Lớp sinh hoạt / hành chính, tích hợp thông tin Chuyên ngành đào tạo và Khóa tuyển sinh. |
| **3** | `users` | Quản lý tài khoản truy cập, phân loại vai trò (`admin`, `faculty_manager`, `teacher`, `student`). |
| **4** | `giang_vien` | Hồ sơ cán bộ, giảng viên; phân định chức vụ quản lý Khoa (`TruongKhoa`, `GiaoVu`, `GiangVien`). |
| **5** | `sinh_vien` | Hồ sơ sinh viên toàn diện: thông tin nhân thân, lý lịch, CCCD và **Vector khuôn mặt AI (Face Embedding)**. |
| **6** | `mon_hoc` | Danh mục môn học trong trường (Số tín chỉ, học phần lý thuyết, thực hành). |
| **7** | `chuong_trinh_dao_tao` | Khung CTĐT ban hành theo từng Khoa, Ngành và Khóa học. |
| **8** | `ctdt_hoc_phan` | Chi tiết danh mục môn học trong khung CTĐT (học kỳ giảng dạy, điều kiện tiên quyết, bắt buộc/tự chọn). |
| **9** | `lop_hoc_phan` | Lớp học phần mở theo từng học kỳ cho sinh viên đăng ký; gắn giảng viên giảng dạy. |
| **10** | `buoi_hoc` | Lịch dạy chi tiết từng buổi: thời gian, ca học, phòng học, tọa độ GPS và trạng thái mở điểm danh. |
| **11** | `diem_danh_nhan_dien` | Nhật ký điểm danh: Sinh viên, độ tin cậy AI, ảnh chụp check-in, vị trí và trạng thái có mặt/muộn/vắng. |
| **12** | `dang_ky_va_ket_qua` | Hợp nhất đăng ký môn học và bảng điểm thành phần (chuyên cần, giữa kỳ, cuối kỳ, tổng kết). |

---

## 6. CÔNG NGHỆ VÀ GIẢI PHÁP TRIỂN KHAI

* **Frontend:**
  - `React 18` kết hợp `Vite` giúp ứng dụng đạt tốc độ biên dịch và tải trang cực nhanh.
  - Thư viện `Axios` với interceptors tự động đính kèm JWT token.
  - `WebRTC HTML5 Video API` thu nhận luồng video từ webcam máy tính/điện thoại trực tiếp.
  - `Geolocation API` thu nhận tọa độ GPS thực tế của thiết bị sinh viên.
* **Backend:**
  - `Node.js` + `Express` cung cấp hệ thống RESTful API an toàn, xử lý bất đồng bộ (Async/Await) hiệu năng cao.
  - Hệ thống xác thực bằng `JSON Web Token (JWT)` và băm mật khẩu `Bcrypt`.
  - Thư viện `mysql2/promise` với cơ chế Connection Pool tối ưu hiệu năng truy vấn CSDL.
  - Công thức tính khoảng cách bề mặt cầu `Haversine` xác thực tọa độ vị trí.
* **Face AI Service:**
  - `Python 3.10` + `FastAPI` + `Uvicorn` tạo microservice nhận diện khuôn mặt tốc độ cao.
  - Sử dụng mạng nơ-ron tích chập (CNN) qua `ONNX Runtime` để trích xuất đặc trưng khuôn mặt thành vector 512 chiều.
  - Hàm so sánh độ tương đồng góc Cosine (`Cosine Similarity`) trên mảng số thực `NumPy`.
* **Database & Hosting:**
  - `MySQL 8.0` lưu trữ dữ liệu quan hệ với đầy đủ ràng buộc toàn vẹn khóa ngoại.
  - Lưu trữ ảnh vật lý phân cấp: thư mục `avatars/` cho ảnh mẫu và `checkins/` cho lịch sử điểm danh.

---

## 7. ĐÁNH GIÁ ƯU ĐIỂM & ĐỊNH HƯỚNG PHÁT TRIỂN

### 7.1. Các ưu điểm nổi bật của hệ thống
1. **Chống gian lận điểm danh triệt để:** Kết hợp đồng thời 2 lớp bảo vệ: **Nhận diện sinh trắc học Face AI** và **Định vị GPS Geofencing**. Sinh viên không thể điểm danh hộ từ xa hoặc sử dụng tài khoản của nhau.
2. **Kiến trúc CSDL tinh gọn & Hiệu quả:** Đã được tối ưu từ 30 bảng cồng kềnh xuống **12 bảng chuẩn hóa**, giúp các câu lệnh truy vấn chạy nhanh hơn, giảm tải cho máy chủ nhưng vẫn giữ trọn vẹn 100% nghiệp vụ quản lý đào tạo.
3. **Phân quyền đa tầng thực tế:** Giải quyết triệt để bài toán phân cấp quản trị giữa Nhà trường (Admin) và Ban Chủ nhiệm Khoa (Faculty Manager), phản ánh chính xác mô hình vận hành của các trường đại học tại Việt Nam.
4. **Kiến trúc module hóa:** Tách biệt module AI chuyên dụng sang FastAPI giúp hệ thống dễ dàng mở rộng, nâng cấp mô hình học sâu (Deep Learning) mà không làm ảnh hưởng đến khối điều phối nghiệp vụ Node.js.

### 7.2. Định hướng phát triển tiếp theo
* Bổ sung cơ chế **Liveness Detection (Phát hiện khuôn mặt sống 3D)** bằng cách yêu cầu người dùng chớp mắt hoặc quay đầu nhẹ để ngăn chặn gian lận dùng ảnh chụp lại từ màn hình điện thoại.
* Tích hợp cổng thanh toán trực tuyến (VNPay / MoMo) phục vụ thu nộp học phí trực tiếp cho sinh viên.
* Phát triển ứng dụng di động đa nền tảng (Flutter / React Native) giúp tối ưu trải nghiệm bật camera và GPS trên điện thoại.
