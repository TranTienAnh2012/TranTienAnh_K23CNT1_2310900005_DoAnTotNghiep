# 3.2 Thiết kế giao diện

> **Đề tài:** Hệ thống Quản lý Đào tạo & Điểm danh Sinh viên bằng Nhận diện Khuôn mặt (SmartEdu — Đại học Nguyễn Trãi)  
> **Sinh viên thực hiện:** Trần Tiến Anh — Lớp: K23CNT1 — MSV: 2310900005  
> **Ghi chú biên soạn:** Nội dung dưới đây được chuẩn hóa dựa trên cấu trúc thực tế của hệ thống SmartEdu, đáp ứng đầy đủ yêu cầu mục **3.2 Thiết kế giao diện** (độ dài chuẩn 2–3 trang báo cáo, tách biệt rõ bản thiết kế khung dây *Wireframe* với ảnh chụp sản phẩm hoàn thiện ở Chương 4).

---

## 3.2.1. Đặc tả thông tin màn hình và môi trường hiển thị

Hệ thống **SmartEdu** được xây dựng dưới dạng ứng dụng Web đơn trang (*Single Page Application — SPA*) trên nền tảng React 18 và Tailwind CSS, áp dụng nguyên lý thiết kế thích ứng đa thiết bị (*Responsive Web Design — RWD*). Mục tiêu thiết kế là bảo đảm khả năng vận hành mượt mà trên cả máy tính để bàn (phục vụ quản trị học vụ, nhập điểm, duyệt bảng điểm) và thiết bị di động (phục vụ sinh viên tra cứu thời khóa biểu và điểm danh bằng Camera WebRTC kết hợp định vị GPS).

Các thông số kỹ thuật của màn hình đích được đặc tả như **Bảng 3.1**:

| Tiêu chí đặc tả | Thông số thiết kế hướng tới | Ghi chú triển khai trong SmartEdu |
| :--- | :--- | :--- |
| **Kích thước & Độ phân giải Desktop (Ưu tiên quản trị)** | Chiều rộng `≥ 1280px` (chuẩn thiết kế `1440×900px` và Full HD `1920×1080px`) | Cổng thông tin dùng khung chứa tối đa `1280px` (`max-w-7xl`); các phân hệ Quản trị/Khoa/Giảng viên/Sinh viên dùng bố cục toàn chiều rộng linh hoạt. |
| **Kích thước Laptop & Màn hình trung bình** | Chiều rộng `1024px – 1279px` (`lg` breakpoint) | Thanh điều hướng trái (*Sidebar*) hỗ trợ thu gọn từ `256px` xuống `80px` để mở rộng tối đa vùng bảng dữ liệu. |
| **Kích thước Máy tính bảng (Tablet)** | Chiều rộng `768px – 1023px` (`md` breakpoint) | Lưới thẻ thống kê tự động chuyển từ 4 cột xuống 2 cột; bảng dữ liệu hỗ trợ cuộn ngang mượt. |
| **Kích thước Điện thoại thông minh (Mobile)** | Chiều rộng `360px – 640px` (chuẩn thiết kế `390×844px`, `sm` breakpoint) | Chuyển sang bố cục 1 cột dọc, thanh điều hướng dạng ngăn kéo (*Drawer*), vùng bấm ngón cái tối thiểu `42px` cho thao tác điểm danh Face AI + GPS. |
| **Số lượng màu sắc & Không gian màu** | Chuẩn **True Color 24-bit** (~16,7 triệu màu), không gian màu **sRGB** | Bảo đảm độ trung thực hình ảnh cho luồng video Camera WebRTC, ảnh chân dung đối sánh sinh trắc học và độ tương phản chữ đạt chuẩn **WCAG 2.1 AA** (≥ 4,5:1). |
| **Tỷ lệ khung hình & Chế độ hiển thị** | Desktop `16:9` / `16:10`; Mobile `9:19.5`; Khung Camera cố định **`4:3`** | Mặc định chế độ Sáng (*Light Mode*) toàn hệ thống; bổ sung chế độ Tối (*Dark Mode*) chuyên biệt cho phân hệ Giảng viên nhằm giảm mỏi mắt khi làm việc lâu. |
| **Môi trường trình duyệt & Khả năng tiếp cận** | Chrome, Edge, Safari, Firefox chuẩn HTML5 (hỗ trợ WebRTC & Geolocation API) | Hỗ trợ điều hướng bàn phím (`focus-visible`, phím `Esc` đóng hộp thoại) và tôn trọng chế độ giảm chuyển động (`prefers-reduced-motion`). |

---

## 3.2.2. Các quy chuẩn và thống nhất trong thiết kế giao diện

Để tạo sự đồng nhất về thị giác và giảm thời gian làm quen cho 4 nhóm người dùng (*Quản trị viên, Quản lý Khoa, Giảng viên, Sinh viên*), toàn bộ giao diện hệ thống SmartEdu tuân thủ hệ thống quy chuẩn thiết kế sau:

### a) Hệ thống phối màu (Color System)

Hệ thống sử dụng bộ màu tối giản theo hướng chuyên nghiệp học thuật, kết hợp nhận diện thương hiệu Đại học Nguyễn Trãi và nhóm màu ngữ nghĩa rõ ràng (**Bảng 3.2**):

| Nhóm màu | Tên gọi & Vai trò sử dụng | Mã màu (HEX) |
| :--- | :--- | :--- |
| **Màu chủ đạo (Primary)** | Xanh học thuật NTU (Header, mục menu đang chọn, liên kết, nút chính) | `#1B4498` / `#144893` / `#2563EB` |
| **Màu nhấn (Accent)** | Cam nhận diện thương hiệu (Logo, điểm nhấn tuyển sinh, CTA nổi bật) | `#E85A2A` (Hover: `#D44E20`) |
| **Màu nền & Bề mặt (Neutral)** | Nền trang tổng thể / Thẻ nội dung / Footer tối / Nền Dark Mode Giảng viên | `#F8FAFC` / `#FFFFFF` / `#0B192E` / `#0B1120` |
| **Màu chữ & Viền (Typography)** | Văn bản chính / Văn bản phụ chú thích / Đường viền phân cách | `#0F172A` / `#64748B` / `#E2E8F0` |
| **Màu ngữ nghĩa (Semantic)** | Thành công (Có mặt, Face AI khớp) — Cảnh báo (Đi muộn, thiếu ảnh mẫu) — Lỗi (Vắng, ngoài bán kính GPS) — Thông tin | `#059669` (Nền `#ECFDF5`) / `#D97706` (Nền `#FFFBEB`) / `#E11D48` (Nền `#FFF1F2`) / `#2563EB` (Nền `#EFF6FF`) |
| **Màu phân định vai trò (Role Badge)** | Nhãn vai trò cố định trên thanh Navbar giúp người dùng nhận biết ngay không gian làm việc | Admin: Đỏ hồng (`rose`) · Quản lý Khoa: Tím (`purple`) · Giảng viên: Xanh ngọc (`emerald`) · Sinh viên: Xanh dương (`blue`) |

### b) Quy chuẩn kiểu chữ và biểu tượng (Typography & Iconography)

- **Kiểu chữ chính (*Sans-serif*):** Sử dụng bộ phông **Plus Jakarta Sans** (dự phòng `Segoe UI, Roboto, sans-serif`) có thiết kế thoáng, hỗ trợ hoàn hảo dấu tiếng Việt ở kích thước nhỏ.
- **Kiểu chữ đơn cách (*Monospace*):** Sử dụng **JetBrains Mono** cho các dữ liệu mã hóa và số liệu đối chiếu như Mã sinh viên (`2310900005`), tên tài khoản (`@username`), tọa độ GPS, điểm số và đồng hồ thời gian thực.
- **Thang kích thước chữ chuẩn:** Tiêu đề trang `20px–24px` (đậm); tiêu đề khối/hộp thoại `16px` (đậm); nội dung chính `14px`; văn bản bảng và nút bấm `12px–13px`; nhãn nhóm điều hướng và thẻ trạng thái (*Badge*) `10px–11px` in hoa giãn chữ.
- **Bộ biểu tượng:** Thống nhất sử dụng thư viện biểu tượng vector nét mảnh **Lucide React** (kích thước chuẩn `14px–20px`) kết hợp phản hồi tương tác mượt theo đường cong chuyển động tự nhiên (`cubic-bezier(0.16, 1, 0.3, 1)`).

### c) Chuẩn hóa nút bấm và các điều khiển nhập liệu (Buttons & Controls)

- **Phân cấp nút bấm:**
  - *Nút chính (Primary Button):* Nền đặc màu chủ đạo, chữ trắng, bo góc `8px–12px`, dùng cho hành động quan trọng nhất trên màn hình (như *Đăng nhập*, *Chụp ảnh & Điểm danh*, *Lưu bảng điểm*, *Thêm mới*).
  - *Nút phụ (Secondary Button):* Nền trắng, viền xám nhạt `#CBD5E1`, chữ đậm, dùng cho các thao tác bổ trợ (*Hủy*, *Bộ lọc*, *Xuất Excel*, *Đổi mật khẩu*).
  - *Nút cảnh báo/nguy hiểm (Danger Button):* Hiển thị tông đỏ hồng khi thực hiện thao tác nhạy cảm (*Xóa bản ghi*, *Đăng xuất*), luôn đi kèm xác nhận đối với thao tác xóa dữ liệu.
- **Điều khiển nhập liệu và bảng dữ liệu:**
  - Các ô nhập liệu (*Text Input, Select, Date Picker*) có chiều cao thống nhất `36px–40px`, nhãn (*Label*) đặt phía trên, văn bản gợi ý (*Placeholder*) rõ ràng và trạng thái vô hiệu hóa (*Disabled*) khi đang gửi dữ liệu.
  - Bảng dữ liệu nghiệp vụ (*DataTable*) tuân thủ cấu trúc chuẩn: thanh tìm kiếm nhanh ở góc trên bên trái, thống kê tổng số bản ghi ở góc trên bên phải, tiêu đề cột in đậm trên nền xám nhạt và các nút thao tác căn phải từng dòng.
  - Hộp thoại (*Modal*) hiển thị căn giữa màn hình trên nền phủ mờ (*Backdrop Blur*), chia 3 phần tách biệt (*Tiêu đề — Nội dung cuộn độc lập tối đa `90vh` — Chân hộp thoại chứa nút Hủy bên trái, nút Xác nhận bên phải*).

### d) Quy chuẩn vị trí hiển thị thông điệp phản hồi (Feedback & Notifications)

Hệ thống chuẩn hóa **4 vị trí hiển thị phản hồi** tương ứng với từng ngữ cảnh tương tác để người dùng luôn nắm bắt trạng thái hệ thống mà không bị gián đoạn thao tác:

1. **Thông báo nội tuyến (*Inline Notification Banner*):** Đặt cố định tại **đầu vùng nội dung chính** hoặc **ngay phía trên biểu mẫu**, gồm biểu tượng ngữ nghĩa, nội dung ngắn gọn và nút đóng `[X]`. Dùng cho phản hồi kết quả thêm/sửa/xóa hoặc báo lỗi đăng nhập.
2. **Thông báo nổi thời gian thực (*Foreground Toast Popup*):** Cố định tại **góc dưới bên phải màn hình** (`bottom-5 right-5`), tự động trượt vào khi nhận thông báo đẩy từ Firebase Cloud Messaging (lịch thi, thay đổi lịch học, cảnh báo học vụ). Người dùng có thể bấm trực tiếp để mở chi tiết.
3. **Trung tâm thông báo trên thanh điều hướng (*Notification Bell Popover*):** Đặt ở **góc trên bên phải thanh Navbar**, có chấm đỏ hiển thị số thông báo chưa đọc, khi nhấn mở danh sách thả xuống có bộ lọc theo nhóm (*Tất cả, Lịch thi, Lịch học, Học vụ*).
4. **Phản hồi sinh trắc học & Trạng thái xử lý (*Live AI/GPS Feedback & Loading*):** Trong các màn hình Face AI, hiển thị trực tiếp khung hình Oval định vị khuôn mặt trên vùng Camera và hộp kết quả xác thực tức thì (độ tương đồng Cosine Similarity, khoảng cách GPS theo công thức Haversine) ngay phía dưới nút chụp; mọi nút đang gọi API đều hiển thị biểu tượng tải (*Spinner*) để ngăn bấm lặp.

---

## 3.2.3. Thiết kế giao diện (Wireframe) các chức năng trọng tâm

Các bản thiết kế dưới đây được xây dựng ở dạng **khung dây (Wireframe)** nhằm đặc tả bố cục phân vùng, cấu trúc điều hướng và luồng thao tác cốt lõi của hệ thống trước bước hiện thực hóa giao diện chi tiết.

### 1. Thiết kế bố cục Cổng thông tin Trang chủ (Desktop)

Trang chủ công khai (`UniversityLayout`) được thiết kế theo cấu trúc lưới 12 cột gồm 5 khối chính từ trên xuống: Thanh tiện ích trên cùng (*Top Utility Bar* `40px` chọn đơn vị đào tạo và cổng đăng nhập), Thanh điều hướng dính (*Sticky Header* `72px`), Khối giới thiệu *Hero Banner* kèm nút hành động chính, Thanh điều hướng nhanh theo 4 nhóm đối tượng (*Audience Bar*), Lưới nội dung Tin tức & Khối ngành đào tạo, và Chân trang 4 cột (*Footer*).

![Hình 3.3. Thiết kế bố cục giao diện Cổng thông tin Trang chủ SmartEdu (Desktop Wireframe)](wireframes/hinh_3_3_wireframe_trang_chu.png)

*Hình 3.3. Thiết kế bố cục giao diện Cổng thông tin Trang chủ SmartEdu (Desktop Wireframe)*

---

### 2. Thiết kế giao diện Đăng nhập đa cổng và Xác thực Face AI

Màn hình đăng nhập sử dụng bố cục chia đôi (*Split-Screen*): cột trái nhận diện thương hiệu và cho phép chuyển nhanh giữa 4 cổng vai trò (*Sinh viên, Giảng viên, Quản lý Khoa, Quản trị viên*); cột phải là thẻ xác thực tập trung hỗ trợ 2 chế độ chuyển đổi theo Tab gồm **Tài khoản & Mật khẩu** (có khôi phục OTP qua Email) và **Quét khuôn mặt Face AI** (mở khung Camera `4:3` kèm vòng Oval định vị).

![Hình 3.4. Thiết kế giao diện Đăng nhập đa cổng và Xác thực khuôn mặt Face AI](wireframes/hinh_3_4_wireframe_dang_nhap.png)

*Hình 3.4. Thiết kế giao diện Đăng nhập đa cổng và Xác thực khuôn mặt Face AI*

---

### 3. Thiết kế khung bố cục tổng thể phân hệ Quản trị & Điều hành

Cả 4 phân hệ nội bộ (*Admin, Quản lý Khoa, Giảng viên, Sinh viên*) kế thừa chung một kiến trúc bố cục nhất quán gồm: **Sidebar trái** phân nhóm chức năng theo vai trò (có nút tròn thu gọn `256px` → `80px`), **Top Navbar cố định `64px`** (chứa nhãn vai trò, nút chuyển Sáng/Tối cho Giảng viên, chuông thông báo FCM, hồ sơ và nút Đổi mật khẩu/Thoát), và **Vùng nội dung chính** bố trí lần lượt Banner phản hồi nội tuyến, hàng 4 thẻ chỉ số KPI, bảng dữ liệu nghiệp vụ và vùng hiển thị Popup Toast góc dưới phải.

![Hình 3.5. Thiết kế khung bố cục tổng thể phân hệ Quản trị & Điều hành hệ thống](wireframes/hinh_3_5_wireframe_bo_cuc_quan_tri.png)

*Hình 3.5. Thiết kế khung bố cục tổng thể phân hệ Quản trị & Điều hành hệ thống*

---

### 4. Thiết kế giao diện Điểm danh Face AI + GPS trên thiết bị di động (Mobile)

Do sinh viên chủ yếu thực hiện điểm danh bằng điện thoại tại giảng đường, màn hình điểm danh được thiết kế ưu tiên di động (*Mobile-First*, chuẩn `390×844px`) theo luồng 2 bước rõ ràng:
- **Bước 1:** Hiển thị 3 tab (*Hôm nay / Lớp học / Lịch sử*), thẻ trạng thái khoảng cách GPS theo bán kính cho phép (`100m`) và danh sách các ca học đang mở điểm danh.
- **Bước 2:** Chuyển sang khung Camera WebRTC tỷ lệ `4:3` có khung Oval căn chỉnh khuôn mặt, 2 chỉ báo điều kiện (*GPS hợp lệ* & *Đã có Face Embedding*), nút bấm lớn tối ưu cho ngón cái và vùng hiển thị phản hồi xác thực AI tức thì.

![Hình 3.6. Thiết kế giao diện Điểm danh sinh viên bằng Face AI + GPS trên thiết bị di động](wireframes/hinh_3_6_wireframe_diem_danh_mobile.png)

*Hình 3.6. Thiết kế giao diện Điểm danh sinh viên bằng Face AI + GPS trên thiết bị di động*

---

### 5. Thiết kế giao diện Duyệt điểm danh & Quản lý chuyên cần của Giảng viên

Màn hình tác nghiệp của Giảng viên minh họa trạng thái **Sidebar thu gọn (`80px`)** nhằm tối ưu chiều ngang cho bảng danh sách sinh viên. Phía trên gồm nút chuyển chế độ Sáng/Tối, nút kích hoạt phiên quét Face AI lớp, nút xuất tệp Excel (`.xlsx`) và thanh bộ lọc đa cấp (*Học kỳ → Lớp học phần → Buổi học → Tìm kiếm*). Bảng chính hiển thị ảnh bằng chứng check-in, độ tương đồng Face AI, khoảng cách GPS và cụm nút can thiệp thủ công (*Có mặt / Muộn / Vắng*) kèm thanh thống kê chuyên cần ở chân trang.

![Hình 3.7. Thiết kế giao diện Duyệt điểm danh và Quản lý chuyên cần của Giảng viên](wireframes/hinh_3_7_wireframe_duyet_diem_danh_gv.png)

*Hình 3.7. Thiết kế giao diện Duyệt điểm danh và Quản lý chuyên cần của Giảng viên*
