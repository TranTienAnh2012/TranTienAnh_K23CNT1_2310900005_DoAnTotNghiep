# Hướng Dẫn Sử Dụng Hệ Thống — SmartEdu

Tài liệu hướng dẫn chi tiết cách thao tác toàn bộ các chức năng trên hệ thống **SmartEdu — Cổng Thông Tin Đào Tạo, Điểm Danh Face AI + GPS & Trợ Lý AI RAG (Đại học Nguyễn Trãi)** cho đầy đủ 4 vai trò: **Quản trị viên (Admin)**, **Quản lý Khoa**, **Giảng viên**, **Sinh viên** và **Khách truy cập**.

> Nếu bạn chưa cài đặt hoặc cần xem tài khoản đăng nhập mẫu, vui lòng xem trước tại: **[HUONG_DAN_CAI_DAT_VA_TAI_KHOAN.md](HUONG_DAN_CAI_DAT_VA_TAI_KHOAN.md)**.

---

## Mục Lục

1. [Cổng Công Khai, Đăng Nhập & Tiện Ích Chung](#1-cổng-công-khai-đăng-nhập--tiện-ích-chung)
2. [Phân Hệ Quản Trị Viên — Phòng Đào Tạo (`/admin`)](#2-phân-hệ-quản-trị-viên--phòng-đào-tạo-admin)
3. [Phân Hệ Quản Lý Khoa (`/faculty`)](#3-phân-hệ-quản-lý-khoa-faculty)
4. [Phân Hệ Giảng Viên (`/teacher`)](#4-phân-hệ-giảng-viên-teacher)
5. [Phân Hệ Sinh Viên (`/student`)](#5-phân-hệ-sinh-viên-student)
6. [Kịch Bản Demo Khép Kín (Gợi Ý Thuyết Trình / Kiểm Thử)](#6-kịch-bản-demo-khép-kín-gợi-ý-thuyết-trình--kiểm-thử)

---

## 1. Cổng Công Khai, Đăng Nhập & Tiện Ích Chung

### 1.1. Trang chủ & Cổng Tuyển sinh (`/`, `/admissions`)
- **Trang chủ (`/`)**: Hiển thị thông tin tổng quan Đại học Nguyễn Trãi, các ngành đào tạo, tin tức sự kiện và cảm nhận sinh viên (**Góc nhìn NTU**).
- **Cổng Tuyển sinh (`/admissions`)**: Thí sinh/phụ huynh có thể tìm hiểu ngành học và gửi **Form đăng ký tư vấn tuyển sinh** — dữ liệu được đổ thẳng về mục *Tư vấn tuyển sinh (Leads)* của Quản lý Khoa và Admin.

### 1.2. Đăng nhập & Quên mật khẩu (`/login`)
1. Truy cập `http://localhost:5173/login` (hoặc bấm **Đăng nhập** trên thanh điều hướng trang chủ).
2. Chọn đúng tab vai trò tương ứng: **Sinh viên**, **Giảng viên**, **Quản lý Khoa**, hoặc **Quản trị viên**.
3. Nhập **Tên đăng nhập / Mã SV / Mã GV** và **Mật khẩu** (có thể bấm nút **Điền nhanh tài khoản Demo** ở khung gợi ý bên dưới để test nhanh).
4. Trường hợp quên mật khẩu: bấm **Quên mật khẩu?** → nhập email đã đăng ký để nhận mã OTP 6 số và đặt lại mật khẩu mới.

### 1.3. Thanh công cụ chung sau khi đăng nhập (Navbar & AI Chat)
- **Chuông thông báo (Realtime)**: Nhận thông báo tức thời qua SSE / Firebase (lịch học mới, mở/dời lịch thi, yêu cầu mở lại cổng điểm danh, duyệt điểm danh dự phòng, công bố điểm...). Bấm vào thông báo để chuyển thẳng tới màn hình xử lý tương ứng.
- **Ảnh đại diện & Tên tài khoản**: Mở **Trang cá nhân** (`/<role>/profile`) để xem hồ sơ nhanh.
- **Nút Cài đặt (`/<role>/settings`)**: Đổi mật khẩu, kiểm tra trạng thái dữ liệu khuôn mặt Face AI, và chạy **Test Nhận Diện Khuôn Mặt** trực tiếp trước khi vào ca dạy/ca học.
- **Nút Trợ lý AI NTU (góc dưới bên phải)**: Mở cửa sổ **Chatbot RAG AI** để hỏi đáp quy chế đào tạo, lịch trình, học phí, thủ tục học vụ dựa trên kho tri thức tài liệu của nhà trường.

---

## 2. Phân Hệ Quản Trị Viên — Phòng Đào Tạo (`/admin`)

### 2.1. Tổng quan & Quản lý Người dùng
- **Dashboard Hệ thống (`/admin`)**: Xem thống kê nhanh tổng số sinh viên, giảng viên, lớp học phần, tỉ lệ đăng ký Face AI và tình hình vận hành toàn trường.
- **Quản lý Sinh viên (`/admin/students`)**, **Giảng viên (`/admin/teachers`)**, **Cán bộ Quản lý Khoa (`/admin/faculty-managers`)**, **Tài khoản Hệ thống (`/admin/accounts`)**:
  - Thêm mới, chỉnh sửa, xem chi tiết hồ sơ, cấp tài khoản đơn lẻ hoặc hàng loạt, khóa/mở tài khoản và reset mật khẩu.
- **Đăng ký Khuôn mặt - Face AI (`/admin/face-registration`)**:
  1. Chọn đối tượng (**Sinh viên** hoặc **Giảng viên**) và tìm người cần đăng ký.
  2. Bật Camera và thực hiện chụp mẫu khuôn mặt (hệ thống YuNet + ArcFace tự động kiểm tra chất lượng và **chống đăng ký trùng lặp khuôn mặt** giữa các tài khoản khác nhau).
  3. Lưu mẫu — trạng thái người dùng sẽ chuyển sang **Đã có Face AI** và có thể sử dụng ngay cho điểm danh.

### 2.2. Học thuật, Chương trình Đào tạo & Mở lớp đồng bộ
- **Danh mục nền tảng**: Khởi tạo theo thứ tự **Khoa đào tạo (`/admin/faculties`)** → **Ngành đào tạo (`/admin/majors`)** → **Khóa đào tạo (`/admin/cohorts`)** → **Lớp sinh hoạt (`/admin/classes`)** → **Môn học đào tạo (`/admin/subjects`)** → **Học kỳ (`/admin/semesters`)**.
- **Chương trình Đào tạo theo Khóa (`/admin/curriculums`)**:
  - Xây dựng khung chương trình đào tạo theo từng Khoa/Ngành/Khóa và phân bổ môn học theo từng học kỳ.
  - Hỗ trợ **Import nhanh CTĐT từ file Excel, PDF hoặc Word** (hệ thống tự phân tích danh sách môn, mã môn, số tín chỉ để xem trước và lưu hàng loạt).
- **Quản lý Lớp học phần (`/admin/courses`)**:
  - Tạo lớp học phần thủ công hoặc dùng chức năng **Mở lớp theo Kế hoạch CTĐT** để đồng bộ tự động môn học, lớp sinh hoạt và sinh viên theo học kỳ.
  - Quản lý danh sách sinh viên trong lớp học phần và xét điều kiện dự thi.

### 2.3. Quản lý Lịch học, Mở lại cổng & Duyệt sự cố Camera (`/admin/schedules`)
- **Lưới Thời khóa biểu theo tuần**: Xem trực quan lịch học các lớp theo 7 ngày trong tuần; lọc theo Khoa, Khóa, Lớp sinh hoạt, Học kỳ, Lớp học phần.
- **Tạo & sửa buổi học**: Bấm trực tiếp vào ô trên thời khóa biểu hoặc nút thêm buổi học, chọn lớp học phần bằng ô tìm kiếm nhanh, chọn khung ca chuẩn (`Ca 1` → `Ca 6`) và phòng học.
- **Phê duyệt yêu cầu mở lại cổng điểm danh**: Khi giảng viên lỡ quá giờ mở ca và gửi yêu cầu, thẻ yêu cầu sẽ hiển thị nổi bật trên đầu trang → Admin chọn thời gian gia hạn (vd: 15/30/45 phút) rồi bấm **Phê duyệt mở lại** (hoặc **Từ chối**).
- **Duyệt điểm danh sự cố Camera**: Xem ảnh minh chứng, vị trí GPS đã xác thực và lý do của Giảng viên/Sinh viên gửi lên → bấm **Duyệt** hoặc **Từ chối** (tự động cập nhật trạng thái điểm danh và bắn thông báo).

### 2.4. Quản lý Lịch thi, Tiến độ Học phần & Dời lịch thi (`/admin/exams`)
1. **Theo dõi tiến độ Môn học sẵn sàng thi (Quy chế ≥ 75%)**:
   - Panel trên đầu trang tự động tính tiến độ buổi học thực tế của từng môn trong học kỳ.
   - Chỉ những môn đã hoàn thành **từ 75% số buổi học trở lên (học gần xong)** mới mở khóa để tạo lịch thi; các môn đang học (`< 75%`) sẽ hiển thị trạng thái khóa trong form tạo ca thi.
   - Bấm **`+ Tạo lịch thi môn này`** trên thẻ môn đủ điều kiện để điền sẵn môn và ngày thi gợi ý.
2. **Xếp lịch thi trên Lịch thi tuần**:
   - Chuyển đổi linh hoạt giữa chế độ **`Lịch thi tuần`** (7 ngày × 5 khung ca thi chuẩn) và **`Danh sách Ca thi`**.
   - Bấm trực tiếp vào ô trống trên lịch tuần để mở popup tạo ca thi đã điền sẵn ngày và giờ; hệ thống tự động **cảnh báo trùng phòng thi hoặc trùng cán bộ coi thi** theo thời gian thực.
3. **Xếp thí sinh & Đóng/Mở cổng Check-in**:
   - Bấm **`Thí sinh`** trên thẻ ca thi để xếp sinh viên vào phòng thi (tự gợi ý Số báo danh `SBD001...` và vị trí bàn ngồi).
   - Bấm **`Mở` / `Khóa`** để điều phối cổng Check-in Face AI cho phòng thi.
4. **Dời ngày / Dời lịch thi (Đơn lẻ & Hàng loạt)**:
   - **Dời 1 ca thi**: Bấm nút **`Dời lịch`** (biểu tượng đồng hồ) trên thẻ ca thi → chọn nút dời nhanh (`+1`, `+2`, `+3`, `+7` ngày) hoặc chọn ngày/giờ/phòng mới → nhập lý do → xác nhận.
   - **Dời hàng loạt**: Bấm **`Dời lịch hàng loạt`** ở góc trên → chọn toàn bộ ca thi của 1 ngày hoặc tích chọn nhiều ca thi → dời cộng thêm `+/- N` ngày hoặc gom sang 1 ngày cố định → xem trước danh sách thay đổi và xác nhận.
   - Toàn bộ SBD và vị trí ngồi được giữ nguyên; hệ thống tự lưu **Lịch sử dời lịch** (xem trong *Chi tiết Ca thi*) và tự động gửi thông báo tới thí sinh & cán bộ coi thi.

### 2.5. Điểm số, Học phí, Cấu hình GPS & Kho tri thức AI
- **Quản lý Điểm & Khóa sổ (`/admin/grades`)**: Cấu hình tỷ lệ điểm (Chuyên cần / Giữa kỳ / Cuối kỳ), **Công bố điểm**, **Khóa sổ điểm** và chạy **Tính tổng kết GPA/CPA**.
- **Cảnh báo học vụ toàn trường (`/admin/academic-warnings`)**: Quét và theo dõi sinh viên có điểm trung bình thấp hoặc nghỉ học quá tỷ lệ quy định.
- **Quản lý Học phí & Thu tiền (`/admin/tuition`)**: Thiết lập đơn giá tín chỉ theo Khoa, tạo công nợ và xác nhận thanh toán học phí.
- **Cấu hình Vị trí GPS (`/admin/location-settings`)**:
  - Thêm nhiều địa điểm khuôn viên/giảng đường, bấm **Lấy Tọa Độ GPS Hiện Tại Của Tôi** để tự động điền Vĩ độ/Kinh độ và tự động chuyển đổi ra **Địa chỉ chi tiết**.
  - Điều chỉnh **Bán kính cho phép (m)** và bật **Kích hoạt** cho địa điểm đang áp dụng điểm danh.
- **Trợ lý AI & Kho tri thức RAG (`/admin/rag-ai`)**: Tải lên tài liệu quy chế/sổ tay (`PDF`, `DOCX`, `TXT`), quản lý danh mục tri thức, re-index ChromaDB và kiểm tra chất lượng câu trả lời của Chatbot AI.
- **Điều hành Thông báo FCM (`/admin/notifications`)** & **Truyền thông Marketing (`/admin/marketing/...`)**: Gửi thông báo toàn trường/theo nhóm, quản lý Góc nhìn NTU và xử lý danh sách đăng ký tư vấn tuyển sinh.

---

## 3. Phân Hệ Quản Lý Khoa (`/faculty`)

Cán bộ giáo vụ / lãnh đạo Khoa chỉ nhìn thấy và quản lý dữ liệu thuộc phạm vi **Khoa của mình**:

- **Dashboard Khoa (`/faculty`)**: Tổng quan sĩ số sinh viên, tình hình lớp học, bảng điểm chờ duyệt, công nợ học phí và cảnh báo học vụ trong Khoa.
- **Chương trình Đào tạo (`/faculty/curriculums`)**: Tra cứu và cập nhật khung CTĐT theo Khóa của Khoa (hỗ trợ import file).
- **Duyệt bảng điểm Khoa (`/faculty/grades`)**: Kiểm tra bảng điểm do Giảng viên nộp lên → **Phê duyệt bảng điểm Khoa** (hoặc gửi trả yêu cầu chỉnh sửa kèm ghi chú) trước khi Phòng Đào tạo khóa sổ.
- **Cảnh báo học vụ (`/faculty/warnings`)**: Theo dõi danh sách sinh viên trong Khoa thuộc diện cảnh báo học vụ và ghi nhận biện pháp hỗ trợ.
- **Sinh viên & Hồ sơ Khoa (`/faculty/students`)**: Lọc sinh viên theo Khóa / Lớp, tra cứu thông tin liên hệ, trạng thái Face AI và bấm **Xem hồ sơ** để mở Sơ yếu lý lịch đầy đủ của sinh viên.
- **Học phí & Công nợ Khoa (`/faculty/tuition`)**: Theo dõi tình trạng đóng học phí của sinh viên thuộc Khoa.
- **Điều hành Thông báo FCM (`/faculty/fcm-center`)**: Gửi thông báo riêng đến giảng viên hoặc sinh viên các lớp trong Khoa.
- **Tư vấn tuyển sinh Khoa (`/faculty/leads`)**: Tiếp nhận và cập nhật trạng thái chăm sóc thí sinh đăng ký tư vấn ngành thuộc Khoa.

---

## 4. Phân Hệ Giảng Viên (`/teacher`)

### 4.1. Lịch giảng dạy, Mở ca Face AI & Xử lý ngoại lệ (`/teacher/schedule`)
1. Xem lịch giảng dạy theo tuần/timeline; bấm vào buổi học để xem **Danh sách sinh viên**, sĩ số có mặt và **Xuất file Excel** điểm danh.
2. **Mở ca (Check-in) & Đóng ca (Check-out) bằng Face AI + GPS**:
   - Bấm nút **Nhận diện mở ca** (hoặc **Check-out tan ca**).
   - Hệ thống kiểm tra vị trí GPS (hỗ trợ chọn `GPS Thật` hoặc `Tại trường (Demo)` khi thử nghiệm) → bật Camera nhận diện khuôn mặt Giảng viên (YuNet + ArcFace).
   - Sau khi xác thực thành công, trạng thái buổi học tự động chuyển sang **Đang mở cổng điểm danh** để sinh viên bắt đầu quét mặt.
3. **Khi quá giờ mở ca**:
   - Nếu buổi học đã hết khung giờ mở ca mặc định, bấm **Yêu cầu mở lại cổng điểm danh** kèm lý do → thông báo gửi ngay cho Admin.
   - Sau khi Admin phê duyệt, bấm **Mở Camera Nhận diện ngay** tại đúng vị trí GPS hợp lệ để mở ca cho sinh viên.
4. **Khi Camera gặp sự cố (Điểm danh dự phòng)**:
   - Bấm **Camera lỗi? Điểm danh dự phòng** → chụp/tải ảnh minh chứng tại lớp học + nhập lý do + xác nhận GPS hợp lệ → hệ thống ghi nhận mở/đóng ca tạm thời để không gián đoạn tiết học và gửi hồ sơ về Admin hậu kiểm.

### 4.2. Duyệt điểm danh lớp học (`/teacher/attendance`)
- Chọn buổi học cần quản lý (mặc định ưu tiên buổi học hôm nay đang mở ca).
- **Duyệt điểm danh sự cố Camera của Sinh viên**: Xem ảnh minh chứng, thời gian gửi, khoảng cách GPS và lý do của sinh viên → bấm **Duyệt** (tự ghi nhận `Có mặt` hoặc `Đi muộn` đúng mốc giờ sinh viên gửi) hoặc **Từ chối**.
- **Bảng điểm danh chi tiết**: Xem ảnh chụp Face AI, thời gian check-in, phương thức và cho phép Giảng viên ghi nhận/sửa thủ công (`Có mặt` / `Muộn` / `Vắng`).

### 4.3. Điểm danh ca thi (`/teacher/exams`)
1. Chọn ca thi được phân công điểm danh ở góc trên bên phải.
2. Bấm **Mở cổng check-in phòng thi** khi đến giờ gọi thí sinh vào phòng (và **Đóng cổng phòng thi** khi kết thúc thời gian check-in; ca thi hết giờ sẽ tự động đóng).
3. Theo dõi danh sách thí sinh theo SBD, vị trí ngồi, ảnh chụp Face AI và tỷ lệ khớp `%` theo thời gian thực.
4. Xác nhận thí sinh **`Hợp lệ`** hoặc đánh dấu **`Nghi vấn`** khi cần kiểm tra thẻ sinh viên trực tiếp.

### 4.4. Học & Bài tập Online tích hợp Face AI (`/teacher/online-learning`)
- Tạo bài học (tài liệu, nội dung) và tạo bài tập / bài kiểm tra trắc nghiệm trực tuyến theo lớp học phần.
- **Nạp câu hỏi nhanh (hỗ trợ 50 – 500 câu)**: Dán văn bản theo mẫu hoặc tải lên file **Excel / PDF** để hệ thống tự động tách câu hỏi, đáp án A/B/C/D và đáp án đúng.
- Bật tùy chọn **Xác thực & giám sát khuôn mặt Face AI** trong lúc sinh viên làm bài; theo dõi điểm số, lượt nộp bài và nhật ký vi phạm (rời khỏi khung hình, chuyển tab...).

### 4.5. Nhập điểm, Quản lý sinh viên & Thông báo
- **Nhập & Quản lý điểm (`/teacher/grades`)**: Nhập điểm Chuyên cần, Giữa kỳ, Cuối kỳ (hiển thị chuẩn 1 chữ số thập phân, tự tính điểm tổng kết) và **Nộp bảng điểm** cho Khoa duyệt.
- **Quản lý Sinh viên Khoa (`/teacher/students`)**: Tra cứu danh sách sinh viên, tình trạng Face AI và số môn theo học.
- **Gửi Thông báo Lớp (`/teacher/fcm-center`)**: Gửi thông báo trực tiếp tới sinh viên các lớp học phần đang phụ trách.

---

## 5. Phân Hệ Sinh Viên (`/student`)

### 5.1. Thông tin cá nhân & Học tập
- **Dashboard Sinh viên (`/student`)**: Xem nhanh lịch học hôm nay, tiến độ tín chỉ, GPA tích lũy, nhắc nhở điểm danh và thông báo mới nhất.
- **Sơ yếu lý lịch (`/student/resume`)**: Cập nhật thông tin cá nhân, CCCD, địa chỉ thường trú/tạm trú, quan hệ gia đình, giấy tờ nhập học và bấm **In Sơ yếu lý lịch**.
- **Thời khóa biểu & Lịch học (`/student/schedule`)**: Xem lịch học chi tiết theo từng tuần (thứ, ngày, ca học, phòng học, giảng viên).
- **Chương trình đào tạo (`/student/curriculum`)**: Theo dõi toàn bộ môn học trong khung CTĐT, trạng thái đã đạt / đang học / chưa học.
- **Xem điểm học tập (`/student/grades`)**: Xem bảng điểm thành phần từng môn, điểm hệ 10, điểm chữ, điểm hệ 4 và GPA/CPA theo từng học kỳ.
- **Cảnh báo học vụ (`/student/warnings`)** & **Xem học phí & công nợ (`/student/tuition`)**: Kiểm tra tình trạng cảnh báo học vụ và chi tiết khoản học phí đã đóng / còn nợ.

### 5.2. Điểm danh buổi học bằng Face AI + GPS (`/student/checkin`)
1. **Bước 1 — Chọn lớp & ca học**: Hệ thống hiển thị danh sách các buổi học trong ngày (những buổi Giảng viên đã mở ca sẽ có nhãn xanh **GV đã mở ca**). Bấm chọn buổi học.
2. **Bước 2 — Kiểm tra 3 lớp bảo mật & Quét Face AI**:
   - Đảm bảo đủ điều kiện: *(1) Giảng viên đã mở ca*, *(2) Vị trí GPS hợp lệ trong bán kính giảng đường*, *(3) Tài khoản đã đăng ký Face AI*.
   - Bấm **Bật Camera Điểm Danh**, nhìn thẳng vào khung nhận diện để hệ thống YuNet + ArcFace đối chiếu tự động và ghi nhận điểm danh thành công.
3. **Trường hợp Camera gặp lỗi / chưa đăng ký kịp Face AI**:
   - Bấm **Camera lỗi? Gửi điểm danh dự phòng**.
   - Đảm bảo đứng đúng vị trí GPS hợp lệ → chụp hoặc tải ảnh minh chứng tại lớp học → nhập lý do → gửi yêu cầu.
   - Hệ thống khóa mốc thời gian gửi và chuyển cho Giảng viên / Admin xét duyệt; khi được duyệt, kết quả sẽ tự động cập nhật vào bảng điểm danh và gửi thông báo về cho sinh viên.

### 5.3. Check-in Phòng thi (`/student/exam-checkin`)
1. Vào mục **Check-in phòng thi** để xem danh sách ca thi sắp tới kèm **Phòng thi, SBD, Vị trí ngồi**.
2. Khi Cán bộ coi thi mở cổng phòng thi, bấm vào ca thi → xác thực GPS + Quét khuôn mặt Face AI.
3. Xác thực thành công sẽ hiển thị **Thẻ Vào Phòng Thi Điện Tử** và tự động đồng bộ trạng thái **Đã vào phòng** trên bảng Điểm danh ca thi của Cán bộ coi thi.

### 5.4. Học & Làm bài Online AI (`/student/online-learning`)
- Chọn lớp học phần để xem bài giảng và làm bài kiểm tra trực tuyến.
- Nếu bài kiểm tra bật chế độ giám sát AI: cho phép quyền Camera, hoàn thành bước xác thực khuôn mặt ban đầu và giữ tập trung trong màn hình bài thi (tránh chuyển tab hoặc rời khỏi khung hình) cho đến khi bấm **Nộp bài**.

---

## 6. Kịch Bản Demo Khép Kín (Gợi Ý Thuyết Trình / Kiểm Thử)

Để trình diễn trọn vẹn sức mạnh của hệ thống SmartEdu trong khoảng **5–7 phút**, có thể thực hiện lần lượt theo luồng sau:

1. **Bước 1 (Admin — `admin`)**:
   - Vào **Cấu hình Vị trí GPS** (`/admin/location-settings`) kiểm tra tọa độ trường đang kích hoạt.
   - Vào **Quản lý Ca thi** (`/admin/exams`) giới thiệu bảng **Theo dõi tiến độ Môn học (≥ 75%)**, tạo 1 ca thi mới trên **Lịch thi tuần** cho môn đạt tiến độ (như `AI201` / `IT301`) và thử tính năng **Dời lịch thi** (kèm lịch sử & thông báo).
2. **Bước 2 (Giảng viên — `TrongNhat`)**:
   - Vào **Lịch giảng dạy** (`/teacher/schedule`) → mở ca buổi học bằng **Face AI + GPS** (hoặc thử tính năng *Điểm danh dự phòng* nếu không tiện mở camera).
   - Vào **Điểm danh ca thi** (`/teacher/exams`) → mở cổng check-in cho ca thi vừa tạo.
3. **Bước 3 (Sinh viên — `sv01` / `2310900005`)**:
   - Vào **Điểm danh FaceAI + GPS** (`/student/checkin`) → thực hiện quét mặt điểm danh (hoặc gửi yêu cầu điểm danh sự cố camera).
   - Mở widget **Trợ lý AI NTU** ở góc dưới phải đặt 1 câu hỏi về quy chế đào tạo/tín chỉ để trình diễn RAG Chat AI.
4. **Bước 4 (Giảng viên & Quản lý Khoa — `TrongNhat` & `chungtrinh`)**:
   - Giảng viên vào **Duyệt điểm danh** (`/teacher/attendance`) duyệt yêu cầu và kiểm tra trạng thái sinh viên cập nhật ngay lập tức.
   - Quản lý Khoa (`chungtrinh`) vào **Sinh viên & Hồ sơ Khoa** (`/faculty/students`) và **Duyệt bảng điểm Khoa** (`/faculty/grades`) để xem dữ liệu đồng bộ theo phạm vi Khoa.
