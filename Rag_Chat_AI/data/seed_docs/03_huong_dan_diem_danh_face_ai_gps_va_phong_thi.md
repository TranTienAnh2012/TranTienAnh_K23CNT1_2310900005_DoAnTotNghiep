# Hướng dẫn Điểm danh Face AI + GPS & Check-in Phòng thi SmartEdu

## 1. Quy trình Điểm danh Buổi học (Face AI Biometric Terminal)
Để đảm bảo tính minh bạch và chống điểm danh hộ, hệ thống SmartEdu áp dụng quy trình bảo mật 3 lớp:
1. **Xác định đúng lớp và ca học hôm nay:** Sinh viên đăng nhập vào mục **Điểm danh FaceAI + GPS** (`/student/checkin`). Hệ thống chỉ hiển thị các buổi học đúng ngày hiện tại thuộc các lớp học phần sinh viên đã đăng ký. Lịch học cũ hoặc ca học chưa đến giờ sẽ tự động khóa.
2. **Giảng viên mở ca bằng khuôn mặt:** Trước khi sinh viên điểm danh, Giảng viên phụ trách lớp học phần phải xác thực khuôn mặt Face AI để mở ca học (được phép mở sớm trước giờ học tối đa **30 phút**).
3. **Sinh viên xác thực 2 lớp (GPS + Face AI):**
   - **Lớp 1 — Định vị GPS giảng đường:** Vị trí thiết bị phải nằm trong bán kính cho phép xung quanh cơ sở trường (mặc định **<= 150 mét**).
   - **Lớp 2 — Nhận diện khuôn mặt Face AI:** Đối soát khuôn mặt trực tiếp qua camera với vector sinh trắc học đã đăng ký.
   - **Quy định tính Đúng giờ / Đi muộn:** Điểm danh trong **15 phút đầu** kể từ giờ bắt đầu ca học được tính **Đúng giờ (Present)**; sau 15 phút tính **Đi muộn (Late)**; khi hết giờ học hệ thống tự động đóng cổng (`DaDong`).

## 2. Quy trình Check-in Phòng thi Học phần
- Sinh viên truy cập mục **Check-in phòng thi** (`/student/exam-checkin`) để xem đúng phòng thi, **Số báo danh (SBD)** và **Vị trí ngồi** của các ca thi trong ngày.
- Thí sinh có mặt tại khu vực phòng thi trước giờ phát đề tối thiểu **15 phút**.
- Khi Giám thị phòng thi bấm **Mở cổng phòng thi**, sinh viên nhấp chọn đúng phòng thi đang mở để kích hoạt Camera xác thực **Face AI + GPS**.
- Ảnh chụp và độ tương đồng khuôn mặt được truyền trực tiếp về bảng **Giám sát phòng thi** của Giám thị. Trường hợp không khớp khuôn mặt, hệ thống đánh dấu nghi vấn để giám thị kiểm tra trực tiếp thẻ sinh viên/CCCD.

## 3. Xử lý sự cố khi không nhận diện được khuôn mặt
- Nếu tài khoản chưa đăng ký khuôn mặt, sinh viên liên hệ Quản trị viên (hoặc vào phân hệ Đăng ký khuôn mặt Face AI) để quét đủ 5 góc mặt chuẩn.
- Giảng viên cần đăng ký khuôn mặt tại mục **Đăng ký khuôn mặt AI** (`/teacher/face-registration`) trước khi mở ca dạy.
- Trường hợp thiết bị sinh viên bị hỏng camera trong giờ học, Giảng viên có thể hỗ trợ điểm danh trực tiếp cho sinh viên ngay trên màn hình **Duyệt điểm danh**.
