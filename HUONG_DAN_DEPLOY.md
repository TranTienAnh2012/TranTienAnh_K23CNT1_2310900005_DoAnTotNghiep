# Hướng Dẫn Deploy Hệ Thống Lên Môi Trường Production — SmartEdu

Tài liệu này hướng dẫn chi tiết cách triển khai (Deploy) toàn bộ hệ thống **SmartEdu** (**Frontend React + Backend Node.js + Face AI FastAPI + RAG Chat AI FastAPI + MySQL + MongoDB**) lên máy chủ thực tế (VPS Ubuntu hoặc mô hình Cloud), đảm bảo bảo mật HTTPS cho **Camera (Face AI)**, **Định vị GPS** và **Thông báo Realtime (SSE/FCM)**.

> Xem thêm: [Hướng dẫn Cài đặt Local & Tài khoản Demo](HUONG_DAN_CAI_DAT_VA_TAI_KHOAN.md) | [Hướng dẫn Sử dụng Hệ thống](HUONG_DAN_SU_DUNG.md)

---

## 1. Kiến Trúc Triển Khai Production & Yêu Cầu Máy Chủ

### 1.1. Mô hình kiến trúc đề xuất (All-in-One VPS + Nginx Reverse Proxy)

```mermaid
flowchart LR
    Client["Trình duyệt / Mobile (HTTPS :443)"] --> Nginx["Nginx Reverse Proxy + SSL (Certbot)"]
    Nginx -->|"/"| FE["Frontend React Build (Frontend_react/dist)"]
    Nginx -->|"/api/* & /uploads/*"| BE["Backend Node.js (127.0.0.1:5000)"]
    Nginx -->|"/face-ai/*"| FACE["Face AI FastAPI (127.0.0.1:8000)"]
    BE -->|"Internal Secret"| FACE
    BE -->|"Internal Secret"| RAG["RAG Chat AI FastAPI (127.0.0.1:8001)"]
    BE --> MYSQL[("MySQL / MariaDB :3306")]
    BE --> MONGO[("MongoDB :27017")]
    RAG --> CHROMA[("ChromaDB Local Volume")]
```

### 1.2. Cấu hình VPS tối thiểu & khuyến nghị

| Hạng mục | Tối thiểu (Demo / Bảo vệ) | Khuyến nghị (Vận hành thực tế) |
| :--- | :--- | :--- |
| **Hệ điều hành** | Ubuntu 22.04 LTS / 24.04 LTS | Ubuntu 22.04 LTS / 24.04 LTS |
| **CPU** | 2 vCPU | 4 vCPU trở lên |
| **RAM** | **4 GB** *(bắt buộc thêm 2–4 GB Swap)* | **8 GB** *(MySQL + MongoDB + ONNX + Sentence-Transformers)* |
| **Ổ cứng SSD** | 40 GB | 80 GB trở lên *(lưu ảnh điểm danh, tài liệu RAG, backup)* |
| **Tên miền (Domain)** | **Bắt buộc có domain + HTTPS** | VD: `smartedu.yourdomain.vn` |

> **CỰC KỲ QUAN TRỌNG — Bắt buộc dùng HTTPS (SSL):**  
> Các trình duyệt hiện đại (Chrome, Edge, Safari) **chặn hoàn toàn quyền Camera (`getUserMedia`) và Định vị GPS (`navigator.geolocation`)** nếu truy cập qua địa chỉ IP hoặc HTTP thường (chỉ ngoại lệ trên `localhost`). Vì vậy, khi deploy lên server thật **bắt buộc phải gắn tên miền và cài SSL HTTPS**.

---

## 2. Phương Án 1: Deploy Full-Stack Trên VPS Ubuntu (Khuyên Dùng)

### Bước 1: Cài đặt môi trường hệ thống trên VPS

Kết nối SSH vào VPS với quyền `root` hoặc `sudo`:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl build-essential nginx certbot python3-certbot-nginx ufw
```

#### 1.1. Tạo thêm 4GB Swap (nếu VPS chỉ có 4GB RAM)
```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### 1.2. Cài đặt Node.js 20 LTS & PM2
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v && npm -v && pm2 -v
```

#### 1.3. Cài đặt Python 3.10/3.11 & thư viện hệ thống cho OpenCV
```bash
sudo apt install -y python3 python3-pip python3-venv libgl1 libglib2.0-0
python3 --version
```

#### 1.4. Cài đặt MySQL / MariaDB Server
```bash
sudo apt install -y mariadb-server
sudo systemctl enable --now mariadb
sudo mysql_secure_installation
```

#### 1.5. Cài đặt MongoDB Community Server (7.0)
```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/7.0 multiverse" | \
  sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl enable --now mongod
```

#### 1.6. Mở tường lửa UFW (Chỉ mở SSH, HTTP, HTTPS — khóa cứng các port nội bộ 3306, 27017, 5000, 8000, 8001)
```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

---

### Bước 2: Clone mã nguồn & Khởi tạo Cơ sở dữ liệu

```bash
sudo mkdir -p /var/www/smartedu
sudo chown -R $USER:$USER /var/www/smartedu
cd /var/www/smartedu
git clone https://github.com/TranTienAnh2012/TranTienAnh_K23CNT1_2310900005_DoAnTotNghiep.git .
```

#### 2.1. Tạo user & database MySQL (`smart_edu_v2`)
```bash
sudo mysql -e "
CREATE DATABASE IF NOT EXISTS smart_edu_v2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'smartedu_user'@'localhost' IDENTIFIED BY 'MAT_KHAU_MANH_CUA_BAN';
GRANT ALL PRIVILEGES ON smart_edu_v2.* TO 'smartedu_user'@'localhost';
FLUSH PRIVILEGES;
"
```

Import file backup SQL đầy đủ (hoặc import các file trong `database/`):
```bash
# Nếu dùng file dump đầy đủ smart_edu_v2.sql đã xuất từ máy local:
mysql -u smartedu_user -p --default-character-set=utf8mb4 smart_edu_v2 < /duong/dan/smart_edu_v2.sql

# Hoặc khởi tạo mới từ thư mục database/:
# mysql -u smartedu_user -p --default-character-set=utf8mb4 smart_edu_v2 < database/schema.sql
# mysql -u smartedu_user -p --default-character-set=utf8mb4 smart_edu_v2 < database/migration_expand_features.sql
# mysql -u smartedu_user -p --default-character-set=utf8mb4 smart_edu_v2 < database/seed.sql
```

#### 2.2. Nạp dữ liệu MongoDB (`smart_edu_rag`)
```bash
python3 -m pip install pymongo
python3 database/mongodb_smart_edu_rag/import_mongodb.py --drop
```

---

### Bước 3: Cấu hình file `.env` chuẩn Production

Tạo file `/var/www/smartedu/.env` (thay `smartedu.yourdomain.vn` bằng tên miền thật và đổi toàn bộ mật khẩu/khóa bí mật):

```env
# ========================
# 1. CỔNG NỘI BỘ (Chỉ lắng nghe localhost phía sau Nginx)
# ========================
PORT=5000
BACKEND_PORT=5000
FRONTEND_PORT=5173
FACE_AI_PORT=8000
RAG_AI_PORT=8001
DB_PORT=3306

# ========================
# 2. CƠ SỞ DỮ LIỆU
# ========================
DB_HOST=127.0.0.1
DB_USER=smartedu_user
DB_PASSWORD=<MAT_KHAU_MANH_CUA_BAN>
DB_NAME=smart_edu_v2

MONGO_URI=mongodb://127.0.0.1:27017/smart_edu_rag
MONGO_DB_NAME=smart_edu_rag

# ========================
# 3. BACKEND & FRONTEND PRODUCTION URLS
# ========================
NODE_ENV=production
JWT_SECRET=<CHUOI_NGAU_NHIEN_TOI_THIEU_64_KY_TU>
JWT_EXPIRES_IN=7d
BACKEND_URL=https://smartedu.yourdomain.vn
FRONTEND_URL=https://smartedu.yourdomain.vn
VITE_API_BASE_URL=https://smartedu.yourdomain.vn/api
VITE_API_URL=https://smartedu.yourdomain.vn/api

# ========================
# 4. FACE AI MICROSERVICE (Nội bộ 127.0.0.1:8000)
# ========================
FACE_AI_HOST=127.0.0.1
FACE_AI_URL=http://127.0.0.1:8000
INTERNAL_AI_SECRET=<KHOA_BI_MAT_NOI_BO_MANH>
SIMILARITY_THRESHOLD=0.52
DUPLICATE_FACE_THRESHOLD=0.48

# ========================
# 5. GPS MẶC ĐỊNH & SMTP EMAIL
# ========================
CAMPUS_LAT=21.028511
CAMPUS_LNG=105.854444
ALLOWED_RADIUS_METERS=150

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=<GMAIL_HE_THONG>
EMAIL_APP_PASSWORD=<APP_PASSWORD_GMAIL>
EMAIL_VERIFY_EXPIRES_MINUTES=15
RESET_PASSWORD_EXPIRES_MINUTES=15

# ========================
# 6. RAG CHAT AI MICROSERVICE (Nội bộ 127.0.0.1:8001)
# ========================
RAG_AI_HOST=127.0.0.1
RAG_AI_PORT=8001
RAG_AI_URL=http://127.0.0.1:8001
RAG_EMBEDDING_BACKEND=auto
RAG_EMBEDDING_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
RAG_LLM_PROVIDER=auto
GEMINI_API_KEY=<GEMINI_API_KEY>
GEMINI_MODEL=gemini-flash-latest
GEMINI_FALLBACK_MODEL=gemini-flash-lite-latest
GROQ_API_KEY=<GROQ_API_KEY>
GROQ_MODEL=llama-3.3-70b-versatile
COHERE_API_KEY=<COHERE_API_KEY_TUY_CHON>
COHERE_RERANK_MODEL=rerank-multilingual-v3.0
```

> **Bảo mật file `.env`:** Chạy `chmod 600 /var/www/smartedu/.env` để chỉ user sở hữu mới có quyền đọc.  
> **Firebase Admin SDK (tùy chọn):** Nếu dùng Push Notification FCM tới thiết bị di động/trình duyệt, tải `firebase-service-account.json` vào `/var/www/smartedu/Backend_nodejs/` và `chmod 600`.

---

### Bước 4: Cài đặt thư viện & Build Frontend Production

#### 4.1. Backend Node.js
```bash
cd /var/www/smartedu/Backend_nodejs
npm ci --omit=dev
mkdir -p src/uploads/avatars src/uploads/attendance src/uploads/fallback src/uploads/testimonials
```

#### 4.2. Frontend React (Build tĩnh sang `Frontend_react/dist`)
```bash
cd /var/www/smartedu/Frontend_react
npm ci
npm run build
# Kiểm tra thư mục dist đã được tạo:
ls -lh dist/
```

#### 4.3. Python Virtual Environment cho `Face_ai`
```bash
cd /var/www/smartedu/Face_ai
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
deactivate
# Đảm bảo 2 file model ONNX tồn tại:
ls -lh models_weights/
```

#### 4.4. Python Virtual Environment cho `Rag_Chat_AI`
```bash
cd /var/www/smartedu/Rag_Chat_AI
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
deactivate
```

---

### Bước 5: Cấu hình PM2 chạy ổn định & tự khởi động cùng hệ thống

Tạo file `/var/www/smartedu/ecosystem.config.cjs`:

```js
module.exports = {
  apps: [
    {
      name: 'smartedu-backend',
      cwd: '/var/www/smartedu/Backend_nodejs',
      script: 'src/app.js',
      instances: 1,
      autorestart: true,
      max_memory_restart: '700M',
      env: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'smartedu-face-ai',
      cwd: '/var/www/smartedu/Face_ai',
      script: '/var/www/smartedu/Face_ai/.venv/bin/uvicorn',
      args: 'app.main:app --host 127.0.0.1 --port 8000 --workers 1',
      interpreter: 'none',
      autorestart: true,
      max_memory_restart: '900M'
    },
    {
      name: 'smartedu-rag-ai',
      cwd: '/var/www/smartedu/Rag_Chat_AI',
      script: '/var/www/smartedu/Rag_Chat_AI/.venv/bin/uvicorn',
      args: 'app.main:app --host 127.0.0.1 --port 8001 --workers 1',
      interpreter: 'none',
      autorestart: true,
      max_memory_restart: '1200M'
    }
  ]
};
```

> **Lưu ý quan trọng:**
> - **Không dùng cờ `--reload`** trên môi trường Production.
> - Giữ `--workers 1` cho `smartedu-rag-ai` để tránh xung đột khóa ghi file SQLite của **ChromaDB** cục bộ.

Khởi chạy và lưu cấu hình tự động bật lại khi reboot VPS:

```bash
cd /var/www/smartedu
pm2 start ecosystem.config.cjs
pm2 status
pm2 save
pm2 startup
# Copy và chạy lệnh sudo mà `pm2 startup` in ra màn hình
```

Kiểm tra nhanh 3 dịch vụ nội bộ:
```bash
curl -s http://127.0.0.1:5000/api/health
curl -s http://127.0.0.1:8000/health
curl -s http://127.0.0.1:8001/health
```

---

### Bước 6: Cấu hình Nginx Reverse Proxy

Tạo file cấu hình `/etc/nginx/sites-available/smartedu`:

```nginx
server {
    listen 80;
    server_name smartedu.yourdomain.vn;

    # Cho phép upload ảnh, PDF/Excel CTĐT, ngân hàng câu hỏi & tài liệu RAG tối đa 25MB
    client_max_body_size 25M;

    # 1. Phục vụ Frontend React SPA tĩnh
    root /var/www/smartedu/Frontend_react/dist;
    index index.html;

    # 2. Luồng Thông báo Realtime (SSE) — PHẢI tắt proxy_buffering
    location /api/notifications/stream {
        proxy_pass http://127.0.0.1:5000/api/notifications/stream;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
        proxy_read_timeout 86400s;
    }

    # 3. Backend REST API
    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 60s;
        proxy_read_timeout 120s;
    }

    # 4. Ảnh upload (Avatar, Ảnh điểm danh, Ảnh minh chứng dự phòng, Marketing)
    location /uploads/ {
        proxy_pass http://127.0.0.1:5000/uploads/;
        proxy_set_header Host $host;
        expires 7d;
        add_header Cache-Control "public";
    }

    # 5. Proxy Face AI Pose Detection (nếu cấu hình Frontend gọi qua /face-ai)
    location /face-ai/ {
        proxy_pass http://127.0.0.1:8000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 30s;
    }

    # 6. React Router SPA Fallback (tránh lỗi 404 khi F5 ở /admin/exams, /student/checkin...)
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Kích hoạt site và kiểm tra cấu hình:

```bash
sudo ln -sf /etc/nginx/sites-available/smartedu /etc/nginx/sites-enabled/smartedu
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

### Bước 7: Cài đặt SSL HTTPS miễn phí (Let's Encrypt)

Trỏ bản ghi DNS `A` của tên miền `smartedu.yourdomain.vn` về IP công khai của VPS, sau đó chạy:

```bash
sudo certbot --nginx -d smartedu.yourdomain.vn
```

Certbot sẽ tự động cấp chứng chỉ SSL, cấu hình chuyển hướng HTTP → HTTPS và cài lịch gia hạn tự động (`certbot renew --dry-run` để kiểm tra).

---

## 3. Phương Án 2: Mô Hình Cloud PaaS (Phân Tán Theo Dịch Vụ)

Nếu không muốn tự quản trị VPS Linux, bạn có thể tách các thành phần lên các nền tảng Cloud:

| Thành phần | Nền tảng Cloud gợi ý | Lưu ý cấu hình |
| :--- | :--- | :--- |
| **Frontend React** | **Vercel** / **Cloudflare Pages** / **Netlify** | Root dir: `Frontend_react`, Build: `npm run build`, Output: `dist`. Thêm rewrite `/* -> /index.html` và biến `VITE_API_BASE_URL`, `VITE_API_URL`. |
| **Backend Node.js** | **Railway** / **Render** / **VPS** | Root dir: `Backend_nodejs`, Start: `npm start`. Cần gắn **Persistent Volume** cho `Backend_nodejs/src/uploads` (hoặc chuyển sang Cloudflare R2 / S3) để không mất ảnh khi redeploy. |
| **Face AI & RAG Chat AI** | **VPS riêng** hoặc **Railway / Fly.io (Docker)** | Cần tối thiểu 2–4 GB RAM và **Persistent Disk** cho `Rag_Chat_AI/chroma_db`. |
| **MySQL** | **Aiven MySQL** / **TiDB Cloud** / **Railway MySQL** | Bật SSL kết nối nếu nhà cung cấp yêu cầu và cập nhật `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`. |
| **MongoDB** | **MongoDB Atlas (Free M0)** | Cập nhật `MONGO_URI=mongodb+srv://...` và nạp dữ liệu bằng `python3 database/mongodb_smart_edu_rag/import_mongodb.py --uri "<MONGO_URI>"`. |

---

## 4. Quy Trình Cập Nhật Mã Nguồn & Backup Tự Động

### 4.1. Cập nhật code mới khi push lên GitHub (`main`)
```bash
cd /var/www/smartedu
git pull origin main

# Nếu có thay đổi Backend:
cd /var/www/smartedu/Backend_nodejs && npm ci --omit=dev
pm2 restart smartedu-backend

# Nếu có thay đổi Frontend:
cd /var/www/smartedu/Frontend_react && npm ci && npm run build

# Nếu có thay đổi Face AI hoặc RAG Chat AI:
pm2 restart smartedu-face-ai smartedu-rag-ai
```

### 4.2. Cài đặt Cronjob Backup tự động hằng ngày (02:00 sáng)

Tạo script `/var/www/smartedu/backup_daily.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail
BACKUP_DIR="/var/backups/smartedu/$(date +%Y%m%d)"
mkdir -p "$BACKUP_DIR"

# 1. Backup MySQL
mysqldump -u smartedu_user -p'MAT_KHAU_MANH_CUA_BAN' --single-transaction --routines --triggers smart_edu_v2 > "$BACKUP_DIR/smart_edu_v2.sql"

# 2. Backup MongoDB
mongodump --uri="mongodb://127.0.0.1:27017/smart_edu_rag" --out="$BACKUP_DIR/mongodb"

# 3. Backup ảnh uploads & ChromaDB
tar -czf "$BACKUP_DIR/uploads.tar.gz" -C /var/www/smartedu/Backend_nodejs/src uploads
tar -czf "$BACKUP_DIR/chroma_db.tar.gz" -C /var/www/smartedu/Rag_Chat_AI chroma_db

# Xóa bản backup cũ hơn 14 ngày
find /var/backups/smartedu -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
```

Cấp quyền chạy và gắn lịch `crontab -e`:
```bash
chmod +x /var/www/smartedu/backup_daily.sh
# Thêm dòng sau vào crontab:
0 2 * * * /var/www/smartedu/backup_daily.sh >> /var/log/smartedu_backup.log 2>&1
```

---

## 5. Checklist Kiểm Tra Sau Khi Deploy (Go-Live)

- [ ] Truy cập `https://smartedu.yourdomain.vn` hiển thị ổ khóa **HTTPS** hợp lệ, F5 tại các đường dẫn con (`/admin/exams`, `/student/checkin`) không bị lỗi `404`.
- [ ] `https://smartedu.yourdomain.vn/api/health` trả về `status: "healthy"` với kết nối MySQL & MongoDB xanh.
- [ ] Đăng nhập thành công đủ 4 vai trò (`admin`, `faculty_manager`, `teacher`, `student`) và đã **đổi mật khẩu mặc định `123456`** của tài khoản `admin` trên môi trường thật!
- [ ] Mở trang **Điểm danh FaceAI + GPS** trên trình duyệt (cả máy tính và điện thoại): trình duyệt hỏi quyền **Camera** và **Vị trí GPS** thành công, hiển thị khung nhận diện khuôn mặt.
- [ ] Cấu hình đúng tọa độ khuôn viên trường thật trong `/admin/location-settings`.
- [ ] Gửi thử thông báo hoặc yêu cầu mở lại cổng để kiểm tra chuông **Thông báo Realtime (SSE)** hoạt động tức thì.
- [ ] Mở **Trợ lý AI NTU** đặt 1 câu hỏi quy chế đào tạo để xác nhận RAG Chat AI trả lời bình thường.
- [ ] Ảnh đại diện (avatar) và ảnh minh chứng tải lên hiển thị đầy đủ qua `/uploads/...`.

---

## 6. Xử Lý Nhanh Sự Cố Thường Gặp Trên Production

| Hiện tượng | Nguyên nhân phổ biến | Cách khắc phục |
| :--- | :--- | :--- |
| **Không bật được Camera hoặc GPS báo bị chặn** | Truy cập qua HTTP hoặc IP thay vì HTTPS | Bắt buộc cài SSL HTTPS (`certbot --nginx`) và truy cập bằng `https://`. |
| **Lỗi `413 Request Entity Too Large`** | Upload ảnh/PDF lớn hơn giới hạn mặc định 1MB của Nginx | Thêm `client_max_body_size 25M;` trong block `server` của Nginx rồi `sudo systemctl reload nginx`. |
| **F5 tại trang con bị `404 Not Found`** | Nginx chưa cấu hình fallback cho SPA | Đảm bảo có `try_files $uri $uri/ /index.html;` trong `location /`. |
| **Thông báo realtime bị ngắt liên tục (`ERR_CONNECTION_RESET`)** | Nginx bật buffer hoặc timeout ngắn cho SSE | Đảm bảo block `location /api/notifications/stream` có `proxy_buffering off;` và `proxy_read_timeout 86400s;`. |
| **Lỗi `502 Bad Gateway`** | Tiến trình Backend / AI bị dừng hoặc thiếu RAM | Kiểm tra `pm2 status` và xem log `pm2 logs smartedu-backend --lines 50`. |
| **RAG AI chậm hoặc OOM Killed** | Thiếu RAM khi nạp mô hình embedding lần đầu | Bổ sung 4GB Swap trên VPS và giữ `--workers 1` cho `smartedu-rag-ai`. |
