# SmartEdu — Hệ Thống Quản Lý Đào Tạo, Điểm Danh Face AI + GPS & Trợ Lý AI RAG

**Đồ án Tốt nghiệp — Đại học Nguyễn Trãi**  
Sinh viên thực hiện: **Trần Tiến Anh** — Lớp `K23CNT1` — MSSV `2310900005`

---

## Tài liệu hướng dẫn nhanh

- **[Hướng dẫn Cài đặt Hệ thống & Tài khoản Đăng nhập](HUONG_DAN_CAI_DAT_VA_TAI_KHOAN.md)** *(Cài đặt môi trường, CSDL, `.env`, khởi chạy & tài khoản mẫu)*
- **[Hướng dẫn Sử dụng Hệ thống (User Guide)](HUONG_DAN_SU_DUNG.md)** *(Hướng dẫn thao tác chi tiết cho 4 phân hệ & kịch bản Demo)*
- **[Hướng dẫn Deploy Hệ thống Production](HUONG_DAN_DEPLOY.md)** *(Triển khai VPS Ubuntu + Nginx + PM2 + SSL HTTPS, Cloud PaaS & Backup tự động)*
- **Tài liệu luồng kỹ thuật (`docs/`):**
  - [Tổng quan luồng hệ thống](docs/00_TONG_QUAN_LUONG_HE_THONG.md)
  - [Luồng Frontend ↔ Backend](docs/01_LUONG_FRONTEND_BACKEND.md)
  - [Luồng Face AI & Gọi chéo dịch vụ](docs/02_LUONG_FACE_AI_VA_GOI_CHEO.md)
  - [Luồng RAG Chat AI & Gọi chéo dịch vụ](docs/03_LUONG_RAG_CHAT_AI_VA_GOI_CHEO.md)

## Cấu trúc thư mục chính

- `Frontend_react/` — Giao diện Web SPA (React 18, Vite, Tailwind CSS) cho 4 phân hệ: Admin, Quản lý Khoa, Giảng viên, Sinh viên & Trang Tuyển sinh công khai.
- `Backend_nodejs/` — REST API Gateway & Business Logic (Node.js, Express, MySQL, MongoDB, FCM/SSE).
- `Face_ai/` — Microservice nhận diện khuôn mặt thời gian thực (FastAPI, YuNet, SFace/ArcFace ONNX).
- `Rag_Chat_AI/` — Microservice Trợ lý AI hỏi đáp học vụ (FastAPI, ChromaDB, Hybrid RAG, Gemini/Groq).
- `database/` — Schema, migration và dữ liệu mẫu MySQL.
- `start_all_services.bat` / `stop_all.bat` — Script khởi chạy và dừng nhanh toàn bộ 4 dịch vụ trên Windows.
