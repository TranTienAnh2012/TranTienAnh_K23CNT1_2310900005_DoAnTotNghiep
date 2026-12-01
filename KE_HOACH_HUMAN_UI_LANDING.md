# KẾ HOẠCH NÂNG CẤP GIAO DIỆN LANDING PAGE: HUMAN UI & SCROLL MOTIONS

> **Mục tiêu:** Loại bỏ cảm giác công nghiệp, cứng nhắc của "AI UI" (gradient lòe loẹt, chuyển động thiếu quán tính vật lý, hiệu ứng bay nhảy không mục đích) và chuyển đổi toàn diện sang chuẩn **Human UI** (Design Craft theo tiêu chuẩn Apple / Stripe / Linear): Chuyển động có trọng lượng, nhịp thở hữu cơ, tương tác vi mô tinh tế và phản hồi mượt mà theo thao tác cuộn chuột của người dùng.

---

## 1. So Sánh: "AI UI" vs. "Human UI" Trong Thiết Kế Web Hiện Đại

| Tiêu chí | "AI UI" (Cảm giác máy móc / Rẻ tiền) | "Human UI" (Chuẩn thiết kế thủ công / Tinh tế) |
| :--- | :--- | :--- |
| **Đường cong chuyển động (Easing)** | Linear hoặc Ease-in-out thông thường; vật thể giật cục hoặc dừng đột ngột. | Easing tự nhiên theo vật lý: `cubic-bezier(0.16, 1, 0.3, 1)` (easeOutExpo) có quán tính hãm phanh mềm mại. |
| **Thời gian chuyển động (Timing)** | Quá nhanh (<150ms) gây chớp giật hoặc quá chậm (>1s) bắt người dùng phải đợi. | Chuẩn sinh học mắt người: 350ms - 500ms cho components, 150ms - 250ms cho micro-interactions. |
| **Phản hồi cuộn (Scroll-triggered)** | Cả trang bay loạn xạ, mỗi phần tử một hướng; re-animate liên tục khi cuộn lên xuống. | Điềm đạm, kích hoạt 1 lần khi vào 15% viewport; trượt nhẹ từ dưới lên (16px - 24px) tạo cảm giác xuất hiện có thứ tự. |
| **Nhịp điệu phân lớp (Stagger)** | Tất cả thẻ bài xuất hiện đồng loạt như một mảng gạch rơi xuống. | Nhịp so le tự nhiên: Trì hoãn 80ms - 100ms giữa các thẻ, hướng dẫn mắt người quét từ trái sang phải. |
| **Độ sâu Parallax** | Hình nền bay quá nhanh gây chóng mặt, lag GPU và lệch khung hình. | Parallax vi sai nhẹ (0.08 - 0.12x tốc độ cuộn); tạo cảm giác chiều sâu tự nhiên như nhìn qua lăng kính. |
| **Hiệu năng & Khả năng tiếp cận** | Cài thư viện nặng (Framer Motion 60KB+), gây giật trên máy yếu, không hỗ trợ tắt animation. | Dùng native **IntersectionObserver API** + CSS Hardware-Accelerated (`transform: translate3d`); hỗ trợ `prefers-reduced-motion`. |

---

## 2. Ma Trận Đánh Giá & Chọn Lọc 8 Hiệu Ứng Theo Yêu Cầu

1. **Scroll-triggered Animation + Fade In + Slide Up (BẮT BUỘC):**
   - *Cách làm:* Khi section tiến vào tầm nhìn 15%, nội dung nâng nhẹ từ `translateY(24px)` lên `translateY(0)` đồng thời `opacity` từ 0 lên 1.
   - *Tác dụng:* Khiến trang web có cảm giác sống động, "chào đón" người đọc khi họ cuộn trang.
2. **Staggered Entrance (BẮT BUỘC):**
   - *Cách làm:* Áp dụng cho các danh sách lưới như Audience Bar (4 đối tượng), Lưới ngành đào tạo (Majors), Tin tức nổi bật (News), và Thẻ cơ sở vật chất (Campus Life).
   - *Tác dụng:* Tạo nhịp điệu thị giác rõ ràng, người đọc không bị ngợp thông tin.
3. **Micro-interactions (BẮT BUỘC):**
   - *Cách làm:* 
     + Thẻ bài (Cards): Hover nhấc nhẹ `-4px`, bóng đổ lan tỏa mềm mại (`shadow-lg`), viền chuyển sắc nhẹ.
     + Nút bấm (CTA Buttons): Khi bấm có phản hồi nén nhẹ (`active:scale-[0.98]`).
     + Tabs / Links: Gạch chân trượt mở rộng mượt mà (`scale-x-0` -> `scale-x-100`).
4. **Parallax Scrolling (ỨNG DỤNG TINH TẾ):**
   - *Cách làm:* Không parallax toàn màn hình. Chỉ áp dụng cho Background Hero Image và các badge thống kê di chuyển chậm 10% so với tốc độ cuộn chuột để tạo chiều sâu không gian.
5. **Responsive & Accessibility (BẮT BUỘC):**
   - *Cách làm:* Trên mobile màn hình nhỏ, giảm biên độ trượt từ `24px` xuống `12px` và giảm delay để người dùng lướt nhanh bằng ngón tay không bị trễ. Hỗ trợ tắt animation khi người dùng bật `prefers-reduced-motion`.
6. **Page Transition (Fade mượt 200ms):**
   - *Cách làm:* Khi đổi trang, nội dung fade-in nhẹ nhàng mà không có thanh gạt gây khó chịu.

---

## 3. Kiến Trúc Triển Khai Kỹ Thuật (Zero Extra Dependencies)

Để đảm bảo tốc độ tải trang cực nhanh và 0 phụ thuộc vào thư viện nặng:
- **Hook `useScrollReveal`:** Sử dụng native `IntersectionObserver` tối ưu hóa luồng render.
- **Component `ScrollReveal`:** Hỗ trợ thuộc tính `animation`, `delay`, `duration`, `staggerIndex`.
- **CSS Design Tokens:** Khai báo các đường cong bezier Human Motion trong `index.css`:
  ```css
  --ease-human-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-human-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  ```
