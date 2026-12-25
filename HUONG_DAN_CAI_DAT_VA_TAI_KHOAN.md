# Hướng Dẫn Cài Đặt Hệ Thống & Tài Khoản Đăng Nhập — SmartEdu

Tài liệu này hướng dẫn chi tiết cách cài đặt môi trường, cấu hình cơ sở dữ liệu, khởi chạy toàn bộ các dịch vụ và danh sách tài khoản đăng nhập cho 4 phân hệ của hệ thống **SmartEdu (Đại học Nguyễn Trãi — Quản lý Đào tạo, Điểm danh Face AI + GPS & Trợ lý AI RAG)**.

---

## 1. Kiến Trúc & Cổng Dịch Vụ (Ports)

Hệ thống gồm **4 dịch vụ ứng dụng** và **2 hệ quản trị cơ sở dữ liệu**:

| Thành phần | Công nghệ | Cổng mặc định | Địa chỉ / Health Check |
| :--- | :--- | :---: | :--- |
| **Frontend Web App** | React 18 + Vite 6 + Tailwind CSS | `5173` | `http://localhost:5173` |
| **Backend API Server** | Node.js + Express | `5000` | `http://localhost:5000/api/health` |
| **Face AI Microservice** | Python FastAPI + YuNet + SFace/ArcFace (ONNX) | `8000` | `http://127.0.0.1:8000/health` |
| **RAG Chat AI Microservice** | Python FastAPI + ChromaDB + Gemini/Groq | `8001` | `http://127.0.0.1:8001/health` |
| **CSDL Quan hệ (chính)** | MySQL / MariaDB (`smart_edu_v2`) | `3309` *(hoặc `3306`)* | `localhost:3309` |
| **CSDL Tài liệu & AI** | MongoDB (`smart_edu_rag`) | `27017` | `mongodb://127.0.0.1:27017/smart_edu_rag` |

---

## 2. Yêu Cầu Môi Trường (Prerequisites)

Trước khi cài đặt, hãy đảm bảo máy đã cài đặt sẵn:

- **Node.js**: phiên bản `>= 18.x` (khuyến nghị `v20+` hoặc `v24`, đi kèm `npm`).
- **Python**: phiên bản `3.10` – `3.11` (đi kèm `pip`, đã thêm vào `PATH`).
- **MySQL Server / MariaDB** (có thể dùng XAMPP, Laragon, hoặc MySQL Installer).
- **MongoDB Community Server** (chạy dịch vụ trên cổng mặc định `27017` — dùng cho lịch sử RAG Chat AI và học/thi Online).
- **Git** và **Webcam** (để trải nghiệm đăng ký khuôn mặt và điểm danh Face AI).

Kiểm tra nhanh trên terminal:

```bash
node --version
npm --version
python --version
pip --version
```

---

## 3. Hướng Dẫn Cài Đặt Từng Bước

### Bước 1: Tải mã nguồn

```bash
git clone https://github.com/TranTienAnh2012/TranTienAnh_K23CNT1_2310900005_DoAnTotNghiep.git
cd TranTienAnh_K23CNT1_2310900005_DoAnTotNghiep
```

### Bước 2: Khởi tạo Cơ sở dữ liệu (MySQL & MongoDB)

#### 2.1. MySQL (`smart_edu_v2`)
1. Khởi động MySQL Server (mặc định cấu hình dự án dùng cổng `3309`; nếu máy bạn chạy cổng `3306`, chỉ cần đổi `DB_PORT=3306` trong file `.env` ở Bước 3).
2. Tạo cơ sở dữ liệu `smart_edu_v2`:
   ```sql
   CREATE DATABASE IF NOT EXISTS smart_edu_v2
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   ```
3. Import các file SQL trong thư mục `database/` theo thứ tự (hoặc import bản dump SQL đầy đủ của nhóm nếu được bàn giao riêng):
   - `database/schema.sql`
   - `database/migration_expand_features.sql`
   - `database/seed.sql` *(lưu ý: nếu file SQL có dòng `USE smart_edu_db;`, hãy đổi thành `USE smart_edu_v2;` hoặc chọn đúng database `smart_edu_v2` trước khi import)*.

> **Lưu ý:** Một số bảng mở rộng (như cảnh báo học vụ, điểm danh dự phòng khi lỗi camera, lịch sử dời lịch thi...) sẽ được Backend **tự động khởi tạo** (`CREATE TABLE IF NOT EXISTS`) ngay lần gọi đầu tiên.

#### 2.2. MongoDB (`smart_edu_rag`)
- Đảm bảo dịch vụ MongoDB đang chạy ở `mongodb://127.0.0.1:27017`.
- Database `smart_edu_rag` và các collection (tài liệu RAG, lịch sử chat, bài học/bài tập Online, log proctoring) sẽ tự động được tạo khi Backend kết nối.

---

### Bước 3: Cấu hình biến môi trường (`.env`)

Hệ thống áp dụng cơ chế **file `.env` tập trung tại thư mục gốc dự án** (Single Source of Truth) — cả `Backend_nodejs`, `Frontend_react` (qua `envDir: '../'`), `Face_ai` và `Rag_Chat_AI` đều đọc cấu hình từ file này.

Tạo (hoặc kiểm tra) file `.env` ở thư mục gốc với mẫu sau:

```env
# ========================
# 1. CỔNG MẠNG (PORTS)
# ========================
PORT=5000
BACKEND_PORT=5000
FRONTEND_PORT=5173
FACE_AI_PORT=8000
RAG_AI_PORT=8001
DB_PORT=3309

# ========================
# 2. MYSQL & MONGODB
# ========================
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=<MAT_KHAU_MYSQL_CUA_BAN>
DB_NAME=smart_edu_v2

MONGO_URI=mongodb://127.0.0.1:27017/smart_edu_rag
MONGO_DB_NAME=smart_edu_rag

# ========================
# 3. BACKEND & FRONTEND
# ========================
NODE_ENV=development
JWT_SECRET=<CHUOI_BI_MAT_JWT_BAT_KY>
JWT_EXPIRES_IN=7d
BACKEND_URL=http://localhost:5000
FRONTEND_URL=http://localhost:5173
VITE_API_BASE_URL=http://localhost:5000/api

# ========================
# 4. FACE AI MICROSERVICE (Port 8000)
# ========================
FACE_AI_HOST=127.0.0.1
FACE_AI_URL=http://127.0.0.1:8000
INTERNAL_AI_SECRET=SmartEdu_FaceAI_Secret_Key_9999
SIMILARITY_THRESHOLD=0.52
DUPLICATE_FACE_THRESHOLD=0.48

# ========================
# 5. TỌA ĐỘ GPS MẶC ĐỊNH
# ========================
CAMPUS_LAT=21.028511
CAMPUS_LNG=105.854444
ALLOWED_RADIUS_METERS=150

# ========================
# 6. EMAIL SMTP (Tùy chọn - gửi OTP Quên mật khẩu)
# ========================
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=<GMAIL_CUA_BAN>
EMAIL_APP_PASSWORD=<APP_PASSWORD_GMAIL>
EMAIL_VERIFY_EXPIRES_MINUTES=15
RESET_PASSWORD_EXPIRES_MINUTES=15

# ========================
# 7. RAG CHAT AI MICROSERVICE (Port 8001)
# ========================
RAG_AI_HOST=127.0.0.1
RAG_AI_URL=http://127.0.0.1:8001
RAG_EMBEDDING_BACKEND=auto
RAG_EMBEDDING_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
RAG_LLM_PROVIDER=auto
GEMINI_API_KEY=<GEMINI_API_KEY_TUY_CHON>
GEMINI_MODEL=gemini-flash-latest
GEMINI_FALLBACK_MODEL=gemini-flash-lite-latest
GROQ_API_KEY=<GROQ_API_KEY_TUY_CHON>
GROQ_MODEL=llama-3.3-70b-versatile
COHERE_API_KEY=<COHERE_API_KEY_TUY_CHON>
COHERE_RERANK_MODEL=rerank-multilingual-v3.0
OPENAI_API_KEY=<OPENAI_API_KEY_TUY_CHON>
OPENAI_MODEL=gpt-4o-mini
```

> **Ghi chú cấu hình tùy chọn:**
> - **Firebase Push Notification (FCM):** Nếu chưa đặt file `firebase-service-account.json` trong `Backend_nodejs`, hệ thống tự động chạy ở chế độ **In-App Notification + SSE realtime** (vẫn nhận thông báo tức thời trên chuông Navbar mà không gây lỗi).
> - **RAG Chat AI:** Chỉ cần điền ít nhất 1 khóa (`GEMINI_API_KEY` hoặc `GROQ_API_KEY`) để dùng AI sinh câu trả lời tự nhiên; nếu để trống, dịch vụ tự động fallback sang chế độ trích xuất (`extractive`).

---

### Bước 4: Cài đặt thư viện các phân hệ

#### 4.1. Cài đặt Backend Node.js
```bash
cd Backend_nodejs
npm install
cd ..
```

#### 4.2. Cài đặt Frontend React (Vite)
```bash
cd Frontend_react
npm install
cd ..
```

#### 4.3. Cài đặt Python Face AI Microservice
```bash
cd Face_ai
pip install -r requirements.txt
cd ..
```
> Kiểm tra thư mục `Face_ai/models_weights/` đã có sẵn 2 file mô hình ONNX:
> - `face_detection_yunet.onnx`
> - `face_recognition_sface.onnx`

#### 4.4. Cài đặt Python RAG Chat AI Microservice
```bash
cd Rag_Chat_AI
pip install -r requirements.txt
cd ..
```

---

## 4. Hướng Dẫn Khởi Chạy & Dừng Hệ Thống

### Cách 1: Khởi chạy nhanh bằng Script tự động (Khuyến nghị trên Windows)

Tại thư mục gốc dự án, nhấp đúp hoặc chạy:

```bat
start_all_services.bat
```

Script sẽ tự động:
1. Giải phóng các tiến trình cũ đang chiếm cổng `8000`, `8001`, `5000`, `5173`.
2. Mở 4 cửa sổ terminal tương ứng cho **Face AI**, **RAG Chat AI**, **Backend Node.js**, và **Frontend React**.
3. Chờ tối đa 30 giây và kiểm tra trạng thái `/health` của từng dịch vụ.

Để **dừng toàn bộ hệ thống**, chạy:

```bat
stop_all.bat
```

### Cách 2: Khởi chạy thủ công (4 cửa sổ Terminal riêng biệt)

1. **Terminal 1 — Face AI (Port `8000`):**
   ```bash
   cd Face_ai
   python -u -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir app
   ```
2. **Terminal 2 — RAG Chat AI (Port `8001`):**
   ```bash
   cd Rag_Chat_AI
   python -u -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload --reload-dir app
   ```
3. **Terminal 3 — Backend Node.js (Port `5000`):**
   ```bash
   cd Backend_nodejs
   npm run dev
   ```
4. **Terminal 4 — Frontend React (Port `5173`):**
   ```bash
   cd Frontend_react
   npm run dev
   ```

Sau khi tất cả dịch vụ báo sẵn sàng, mở trình duyệt truy cập:
- **Trang chủ / Cổng thông tin:** `http://localhost:5173`
- **Trang Đăng nhập:** `http://localhost:5173/login`

---

## 5. Danh Sách Tài Khoản Đăng Nhập Mẫu

> **Mẹo nhanh:** Tại trang Đăng nhập (`http://localhost:5173/login`), chọn đúng **Vai trò** (Sinh viên / Giảng viên / Quản lý Khoa / Quản trị viên) — giao diện có sẵn các nút **Điền nhanh tài khoản Demo** để đăng nhập chỉ với 1 cú nhấp chuột.

### 5.1. Phân hệ Quản trị viên (`admin`) — Cổng `/admin`

| Tài khoản (`username`) | Mật khẩu mặc định | Họ tên / Vai trò | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `admin` | `123456` *(theo seed)* | Quản trị viên Hệ thống (Phòng Đào tạo) | Quản lý tài khoản, Khoa/Ngành/Khóa/Lớp, CTĐT, Lớp học phần, Lịch học, Lịch thi & Dời lịch thi, Duyệt yêu cầu mở lại cổng & điểm danh dự phòng, Đăng ký Face AI, Cấu hình vị trí GPS, Tài liệu RAG AI |

### 5.2. Phân hệ Quản lý Khoa (`faculty_manager`) — Cổng `/faculty`

| Tài khoản (`username`) | Mật khẩu | Họ và Tên | Đơn vị phụ trách |
| :--- | :--- | :--- | :--- |
| `chungtrinh` | `123456` | Trịnh Văn Chung | Khoa Công nghệ Thông tin |
| `khoacntt` | `123456` | ThS. Nguyễn Văn Khoa | Khoa Công nghệ Thông tin |
| `kt12` | `123456` | Nguyễn Văn B | Khoa Kế Toán |

> **Chức năng chính:** Dashboard Khoa, quản lý Chương trình đào tạo, Duyệt bảng điểm Khoa, Cảnh báo học vụ, Hồ sơ Sinh viên trong Khoa, Học phí & Công nợ Khoa, Thông báo FCM Khoa, Tư vấn tuyển sinh Khoa.

### 5.3. Phân hệ Giảng viên (`teacher`) — Cổng `/teacher`

| Tài khoản (`username`) | Mật khẩu | Mã GV | Họ và Tên | Khoa |
| :--- | :--- | :--- | :--- | :--- |
| `TrongNhat` | `123456` | `GV04` | Lê Trọng Nhất | Khoa Công nghệ Thông tin |
| `thanhtra` | `123456` | `GV05` | Phạm Thị Thanh Trà | Khoa Công nghệ Thông tin |
| `huong` | `123456` | `huong` | Phạm Thị Hương | Khoa Công nghệ Thông tin |
| `ThanhToan` | `123456` | `GV02` | Nguyễn Thanh Toàn | Khoa Kế Toán |
| `gv01` | `123456` *(theo seed)* | `GV001` | TS. Nguyễn Văn Hùng | Khoa Công nghệ Thông tin |

> **Chức năng chính:** Lịch giảng dạy & mở/đóng ca bằng Face AI + GPS (kèm gửi yêu cầu mở lại cổng / điểm danh dự phòng khi lỗi camera), Học & Bài tập Online (nạp nhanh câu hỏi PDF/Excel/Text), Nhập & quản lý điểm, Duyệt điểm danh sinh viên, Điểm danh ca thi (Face AI + GPS), Gửi thông báo lớp.

### 5.4. Phân hệ Sinh viên (`student`) — Cổng `/student`

| Tài khoản / Mã SV | Mật khẩu | Mã SV | Họ và Tên | Lớp |
| :--- | :--- | :--- | :--- | :--- |
| `sv01` *(hoặc `2310900005`)* | `123456` | `2310900005` | Trần Tiến Anh | `K23CNT1` |
| `2310900023` | `123456` | `2310900023` | Vũ Tiến Đức | `K23CNT1` |
| `2310900087` | `123456` | `2310900087` | Lục Văn Sơn | `K23CNT1` |
| `sv02` *(hoặc `2310900006`)* | `123456` *(theo seed)* | `2310900006` | Lê Thị Mai | `K23CNT1` |

> **Chức năng chính:** Sơ yếu lý lịch, Thời khóa biểu & Lịch học, Điểm danh buổi học bằng Face AI + GPS (hỗ trợ gửi ảnh minh chứng + lý do khi sự cố camera), Check-in phòng thi, Học & làm bài trắc nghiệm Online có giám sát AI, Chương trình đào tạo, Xem điểm & GPA/CPA, Cảnh báo học vụ, Học phí & Công nợ, Chatbot Trợ lý AI NTU.

---

### 5.5. Lệnh đặt lại mật khẩu mẫu về `123456` (khi cần)

Trường hợp tài khoản `admin` hoặc `gv01` đã từng được đổi mật khẩu trên máy cục bộ và bạn muốn đặt lại về `123456`, chạy lệnh sau trong thư mục `Backend_nodejs`:

```bash
cd Backend_nodejs
node -e "require('dotenv').config(); const bcrypt=require('bcryptjs'); const {pool}=require('./src/config/db'); (async()=>{ const h=await bcrypt.hash('123456',10); await pool.execute('UPDATE users SET password_hash=? WHERE username IN (\"admin\",\"gv01\",\"sv01\")',[h]); console.log('Da dat lai mat khau ve 123456!'); await pool.end(); })();"
```

---

## 6. Xử Lý Nhanh Một Số Lỗi Thường Gặp

1. **Lỗi kết nối MySQL (`ECONNREFUSED 127.0.0.1:3309`):**
   - Kiểm tra MySQL Server đã chạy chưa và xem MySQL trên máy đang mở cổng `3306` hay `3309`, sau đó cập nhật khớp giá trị `DB_PORT` trong file `.env` ở thư mục gốc.
2. **Lỗi `ERR_CONNECTION_REFUSED` ở cổng `5000`, `8000` hoặc `8001`:**
   - Chạy `stop_all.bat` rồi chạy lại `start_all_services.bat`, kiểm tra cửa sổ terminal của dịch vụ bị lỗi để xem log chi tiết.
3. **Lỗi báo "Vị trí GPS không hợp lệ" khi test điểm danh ngoài khuôn viên trường:**
   - Đăng nhập **Admin** → vào mục **Cấu hình Vị trí GPS** (`/admin/location-settings`) để cập nhật tọa độ hiện tại của máy bạn, **hoặc** dùng nút chọn chế độ **`Tại trường (Demo)`** tích hợp sẵn ngay trên màn hình điểm danh.
4. **Không mở được Camera hoặc không hiện khung nhận diện khuôn mặt:**
   - Đảm bảo đang truy cập qua `http://localhost:5173` (trình duyệt cho phép quyền Camera trên `localhost`), cấp quyền Camera cho trình duyệt, và đảm bảo dịch vụ **Face AI** đang chạy ở `http://127.0.0.1:8000/health`.
5. **Tài liệu kỹ thuật bổ sung trong thư mục `docs/`:**
   - [00_TONG_QUAN_LUONG_HE_THONG.md](docs/00_TONG_QUAN_LUONG_HE_THONG.md)
   - [01_LUONG_FRONTEND_BACKEND.md](docs/01_LUONG_FRONTEND_BACKEND.md)
   - [02_LUONG_FACE_AI_VA_GOI_CHEO.md](docs/02_LUONG_FACE_AI_VA_GOI_CHEO.md)
   - [03_LUONG_RAG_CHAT_AI_VA_GOI_CHEO.md](docs/03_LUONG_RAG_CHAT_AI_VA_GOI_CHEO.md)
