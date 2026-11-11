# BÁO CÁO ĐÁNH GIÁ & CHUẨN HÓA SƠ ĐỒ USE CASE TỔNG QUÁT HỆ THỐNG SMARTEDU

> **Đề tài**: Xây dựng hệ thống quản lý đào tạo tích hợp nhận diện khuôn mặt sử dụng DeepFace  
> **Sinh viên thực hiện**: Trần Tiến Anh - K23CNT1 (2310900005)  
> **Tài liệu tham chiếu**: Mã nguồn thực tế `Backend_nodejs` và Cơ sở dữ liệu 17 bảng `smart_edu_v2`

---

## 1. TỔNG QUAN ĐÁNH GIÁ SƠ ĐỒ USE CASE HIỆN TẠI (TRONG HÌNH)

### 1.1. Ưu điểm đã đạt được
* **Xác định đầy đủ các Tác nhân (Actors) cốt lõi**: Đã bao quát đủ 4 nhóm người dùng chính trong trường đại học (`Admin`, `Giáo viên`, `Sinh viên`, `QL Khoa`) cùng tác nhân hệ thống phụ trợ (`HT_FaceAI`).
* **Định vị được các phân hệ lớn**: Sơ đồ đã thể hiện được tính đa phân hệ của một hệ thống quản lý đào tạo (Lịch học, Ca thi, Học phí, Điểm danh AI, Hồ sơ sinh viên, CTĐT).
* **Có phân quyền cấp Khoa**: Thể hiện được vai trò của `QL Khoa` độc lập với `Admin`.

---

## 2. CÁC LỖI SAI & ĐIỂM CHƯA ĐÚNG CẦN SỬA

### 2.1. Lỗi Cú pháp & Nguyên lý thiết kế UML (Hội đồng/Thầy cô thường bắt bẻ)

| STT | Lỗi phát hiện trong hình | Giải thích nguyên lý UML | Cách khắc phục chuẩn |
|:---:|:---|:---|:---|
| 1 | **Lạm dụng `<<include>>` Đăng nhập (Spiderweb anti-pattern)** | Trong UML, `A ..> B : <<include>>` nghĩa là mỗi khi chạy hành vi A thì **bắt buộc** phải thực thi B bên trong nó. Đăng nhập là **Điều kiện tiên quyết (Precondition)** để vào hệ thống, chứ không phải mỗi lần xem TKB hay xem điểm thì hệ thống lại bắt đăng nhập lại từ đầu. Việc kéo hơn 15 mũi tên include về `Đăng nhập` tạo thành "mạng nhện" gây rối mắt và sai bản chất UML. | **Bỏ toàn bộ các mũi tên `<<include>>` trỏ về Đăng nhập**. Cho tất cả 4 Actor nối trực tiếp vào Use Case `Đăng nhập` (hoặc `Xác thực tài khoản`). |
| 2 | **Đặt tên Use Case theo danh từ / Màn hình UI** | Chuẩn UML quy định tên Use Case phải bắt đầu bằng **Động từ + Bổ ngữ danh từ** (Verb + Noun) thể hiện mục tiêu người dùng. Trong hình có: `Dashboard Sinh viên`, `Sơ yếu lý lịch`, `Thời khóa biểu & Lịch học`, `Cảnh báo học vụ`... | Đổi thành: <br>- `Dashboard Sinh viên` ➡️ Bỏ (Dashboard là giao diện tổng quan) hoặc đổi thành `Xem tổng quan học tập`.<br>- `Sơ yếu lý lịch` ➡️ `Quản lý sơ yếu lý lịch cá nhân`.<br>- `Thời khóa biểu` ➡️ `Tra cứu thời khóa biểu & lịch thi`.<br>- `Cảnh báo học vụ` ➡️ `Tra cứu cảnh báo học vụ`. |
| 3 | **Trùng lặp Use Case `Chương trình đào tạo`** | Trong hình có 2 hình bầu dục cùng tên `Chương trình đào tạo` ở 2 vị trí khác nhau (1 cái nối SV, 1 cái nối QL Khoa). Mỗi Use Case trong 1 biểu đồ chỉ xuất hiện 1 lần duy nhất. | Phân định rõ hành vi: <br>- Sinh viên: `Tra cứu chương trình đào tạo`. <br>- QL Khoa / Admin: `Quản lý khung chương trình đào tạo`. |
| 4 | **Use Case `Face AI Nhận diện khuôn mặt` bị cô lập** | Use case `Face AI Nhận diện khuôn mặt` ở góc dưới đứng tách biệt, chỉ nối với `HT_FaceAI` và một đường mờ sang `Admin`. Thực tế, đây là dịch vụ lõi được gọi bởi các Use case điểm danh và khảo thí. | Dùng quan hệ `<<include>>` từ `Điểm danh lớp học bằng Face AI` và `Check-in ca thi bằng Face AI` trỏ sang `Nhận diện khuôn mặt (Face AI Engine)`. |

---

### 2.2. Điểm chưa khớp với Nghiệp vụ thực tế của Source Code SmartEdu

1. **Phân quyền Giáo viên bị gán nhầm**:
   * Trong hình: `Giáo viên` lại có đường nối vào `Quản Lý Sinh Viên Khoa`.
   * **Thực tế**: Giáo viên chỉ quản lý sinh viên trong các **Lớp học phần** mình được phân công dạy. Việc quản lý sinh viên toàn khoa là quyền của `QL Khoa`.
2. **Thiếu nghiệp vụ Đăng ký khuôn mặt mẫu (Face Registration) của SV và GV**:
   * Trong hình: Chỉ có `Admin` nối với `Đăng ký Khuôn mặt-Face AI`.
   * **Thực tế trong code**: Cả Sinh viên (`/student/register-face`) và Giảng viên (`/teacher/register-face`) đều tự chụp/tải ảnh chân dung để đăng ký và trích xuất vector khuôn mặt.
3. **Thiếu nghiệp vụ Điểm danh ca thi (Khảo thí) phía Sinh viên**:
   * Trong hình: Sinh viên chỉ có `Điểm danh FaceAI + GPS` (buổi học), còn phần ca thi chỉ thấy Giảng viên giám sát.
   * **Thực tế trong code**: Sinh viên có chức năng `Check-in phòng thi Face AI` (`/student/exams/checkin`).
4. **Thiếu các phân hệ quan trọng đã có trong Database 17 bảng**:
   * `QL Khoa`: Duyệt điểm rèn luyện sinh viên, Phản hồi ý kiến khiếu nại, Ban hành cảnh báo học vụ.
   * `Sinh viên`: Tự đánh giá điểm rèn luyện, Gửi phản ánh/khiếu nại học vụ, Tra cứu công nợ học phí.

---

## 3. BẢNG PHÂN BỔ USE CASE CHUẨN HÓA THEO TỪNG ACTOR

| Actor | Danh sách Use Case chuẩn hóa (Động từ + Danh từ) | Đối chiếu API backend |
|:---|:---|:---|
| **Người dùng chung** | • Đăng nhập / Đổi mật khẩu / Đăng xuất | `/api/auth/*` |
| **Sinh Viên** | • Quản lý hồ sơ & sơ yếu lý lịch cá nhân<br>• Đăng ký khuôn mặt mẫu (Face Registration)<br>• Tra cứu thời khóa biểu & lịch học<br>• Điểm danh buổi học bằng Face AI & GPS<br>• Check-in ca thi bằng Face AI<br>• Tra cứu kết quả học tập & Cảnh báo học vụ<br>• Tra cứu học phí & công nợ<br>• Tự đánh giá điểm rèn luyện<br>• Gửi ý kiến phản ánh học vụ | `/api/student/*` |
| **Giảng Viên** | • Đăng ký khuôn mặt mẫu giảng viên<br>• Tra cứu lịch giảng dạy & timeline đào tạo<br>• Check-in giảng dạy bằng Face AI<br>• Điểm danh & duyệt điểm danh lớp học phần (Manual Override)<br>• Giám sát & xác nhận thí sinh trong ca thi | `/api/teacher/*` |
| **Quản Lý Khoa** | • Quản lý hồ sơ sinh viên thuộc Khoa<br>• Quản lý khung chương trình đào tạo & học phần<br>• Quản lý cảnh báo học vụ sinh viên<br>• Phê duyệt điểm rèn luyện sinh viên<br>• Tiếp nhận & phản hồi ý kiến sinh viên Khoa<br>• Theo dõi công nợ học phí theo Khoa | `/api/faculty/*` |
| **Admin (Quản trị viên)** | • Quản lý tài khoản & phân quyền người dùng (Users, QLK, GV, SV)<br>• Quản lý danh mục học thuật (Khoa, Ngành, Lớp, Môn học, Học kỳ)<br>• Quản lý lớp học phần & xếp lịch buổi học<br>• Quản lý ca thi & phòng thi khảo thí<br>• Quản lý định mức học phí & phê duyệt thanh toán công nợ<br>• Xem báo cáo thống kê Dashboard toàn trường | `/api/admin/*` |
| **HT_FaceAI (System Actor)** | • Trích xuất đặc trưng khuôn mặt (Feature Extraction - 512d Vector)<br>• So khớp khuôn mặt 1:N (Face Verification / Cosine Similarity)<br>• Phát hiện giả mạo khuôn mặt / Liveness Detection | `Face_ai (Python / DeepFace)` |
