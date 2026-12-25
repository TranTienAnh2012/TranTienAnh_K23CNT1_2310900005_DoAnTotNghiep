# Bản đồ Tổng quan Luồng Hoạt động Hệ thống SmartEdu

Tài liệu này là **điểm khởi đầu (hub)** giải thích toàn cảnh cách các thành phần trong hệ thống **SmartEdu — Đại học Nguyễn Trãi (NTU)** giao tiếp và gọi chéo nhau.

## Bộ tài liệu chi tiết

| STT | Tệp tài liệu | Nội dung chính |
| --- | --- | --- |
| 00 | `00_TONG_QUAN_LUONG_HE_THONG.md` | Kiến trúc tổng thể, ma trận gọi chéo, cổng kết nối, cơ chế xác thực và các lưu ý kỹ thuật thực tế |
| 01 | [01_LUONG_FRONTEND_BACKEND.md](./01_LUONG_FRONTEND_BACKEND.md) | Chi tiết 2 chiều `Frontend_react ↔ Backend_nodejs` (REST, JWT, Interceptor, Middleware Pipeline, SSE Real-time, FCM, BroadcastChannel, hàng đợi Camera) |
| 02 | [02_LUONG_FACE_AI_VA_GOI_CHEO.md](./02_LUONG_FACE_AI_VA_GOI_CHEO.md) | Chi tiết `Face_ai (:8000)`, YuNet + SFace + Anti-Spoofing + Head Pose, 2 đường gọi chéo (trực tiếp từ Frontend và qua Backend), công thức và sequence diagram |
| 03 | [03_LUONG_RAG_CHAT_AI_VA_GOI_CHEO.md](./03_LUONG_RAG_CHAT_AI_VA_GOI_CHEO.md) | Chi tiết `Rag_Chat_AI (:8001)`, Hybrid Search, ChromaDB/SQLite, Multi-LLM, QuotaGuard, Polyglot Persistence (MySQL + MongoDB + Vector Store) |

*(Tài liệu bổ trợ có sẵn: [RAG_INTEGRATION_GUIDE.md](./RAG_INTEGRATION_GUIDE.md))*

---

## 1. Sơ đồ kiến trúc & gọi chéo tổng thể

```mermaid
flowchart LR
    subgraph Client["Trình duyệt người dùng"]
        FE["Frontend_react<br/>React 18 + Vite<br/>:5173"]
    end

    subgraph Core["Cổng điều phối trung tâm"]
        BE["Backend_nodejs<br/>Express REST + SSE<br/>:5000"]
    end

    subgraph AI["Hai Microservice AI (Python FastAPI)"]
        FACE["Face_ai<br/>YuNet + SFace<br/>:8000"]
        RAG["Rag_Chat_AI<br/>Hybrid RAG + Multi-LLM<br/>:8001"]
    end

    subgraph DB["Tầng dữ liệu (Polyglot Persistence)"]
        MYSQL[("MySQL / MariaDB<br/>smart_edu_v2<br/>:3309")]
        MONGO[("MongoDB<br/>smart_edu_rag<br/>:27017")]
        VEC[("Vector Store<br/>ChromaDB / SQLite<br/>384 chiều")]
    end

    subgraph Ext["Dịch vụ bên ngoài"]
        LLM["LLM Cloud<br/>Groq / Gemini / OpenAI"]
        COHERE["Cohere Rerank API"]
        FCM["Firebase Cloud Messaging"]
        SMTP["Gmail SMTP (OTP)"]
    end

    FE -->|"REST JSON / FormData<br/>Bearer JWT"| BE
    BE -->|"SSE /api/notifications/stream<br/>(keep-alive 25s)"| FE
    FE -.->|"Gọi trực tiếp HUD ~85ms/frame<br/>POST /detect-pose"| FACE

    BE -->|"faceAiService.js<br/>multipart/form-data"| FACE
    BE -->|"ragProxyService.js<br/>Header: x-internal-secret"| RAG

    BE <-->|"mysql2 pool (15 conn)<br/>29 bảng nghiệp vụ"| MYSQL
    BE <-->|"Mongoose ODM<br/>RAG + Online Learning"| MONGO
    BE -->|"Admin SDK Push"| FCM
    BE -->|"Nodemailer OTP"| SMTP

    RAG <-->|"Hybrid Search / Upsert"| VEC
    RAG -->|"Fallback / Sinh đáp án"| LLM
    RAG -.->|"Rerank có điều kiện"| COHERE
    FCM -.->|"Web Push Foreground/BG"| FE
```

### Nguyên tắc điều phối quan trọng

1. **`Backend_nodejs (:5000)` là cổng nghiệp vụ trung tâm (API Gateway + Orchestrator):**
   - Giữ toàn bộ xác thực **JWT**, phân quyền **RBAC** (`guest`, `student`, `teacher`, `faculty_manager`, `admin`), kết nối **MySQL**, **MongoDB**, **FCM**, **SMTP**.
   - **Frontend không bao giờ gọi trực tiếp `Rag_Chat_AI (:8001)`** — mọi câu hỏi, lịch sử chat, nạp tài liệu và cấu hình AI đều đi qua `Backend_nodejs` để áp RBAC, gắn dữ liệu sống từ MySQL và bảo vệ khóa `x-internal-secret`.
2. **Riêng `Face_ai (:8000)` có 2 đường gọi chéo:**
   - **Đường 1 (Trực tiếp `Frontend → Face_ai`):** Chỉ dùng cho khung ngắm HUD thời gian thực (`POST /detect-pose` mỗi ~85ms) nhằm giảm độ trễ và tránh dội tải qua Node.js; một số màn hình đăng ký/test cũ còn gọi trực tiếp `/verify-face` hoặc `/extract-embedding` (xem chi tiết tại [02_LUONG_FACE_AI_VA_GOI_CHEO.md](./02_LUONG_FACE_AI_VA_GOI_CHEO.md)).
   - **Đường 2 (`Frontend → Backend → Face_ai`):** Dùng cho **mọi nghiệp vụ quyết định danh tính** (đăng nhập khuôn mặt, đăng ký khuôn mặt mẫu, kiểm tra trùng khuôn mặt, điểm danh lớp/ca thi có GPS, xác thực học/thi trực tuyến).
3. **`Face_ai` và `Rag_Chat_AI` có gọi trực tiếp nhau không?**
   - **KHÔNG.** Hai service AI hoàn toàn **độc lập (decoupled)**, không import hay gọi HTTP trực tiếp sang nhau.
   - Chúng chỉ "gặp nhau gián tiếp" thông qua **`Backend_nodejs (:5000)`** và **MySQL** (ví dụ: sinh viên điểm danh bằng `Face_ai` → `Backend_nodejs` lưu vào bảng `lich_su_diem_danh` → khi sinh viên hỏi chatbot `Rag_Chat_AI` về tình trạng điểm danh/quy chế, `Backend_nodejs` trích ngữ cảnh sống từ MySQL qua `ragLiveContextService.js` rồi gửi sang `Rag_Chat_AI`).

---

## 2. Ma trận gọi chéo giữa các dịch vụ (Cross-Service Call Matrix)

| Bên gọi (Caller) | Bên nhận (Callee) | Module trung gian | Giao thức & Đường dẫn | Cơ chế xác thực | Timeout / Retry |
| --- | --- | --- | --- | --- | --- |
| `Frontend_react` | `Backend_nodejs` | `Frontend_react/src/services/api.js` | HTTP REST `http://localhost:5000/api/*` | Header `Authorization: Bearer <JWT>` (trừ public/auth) | `30s` (Chat RAG: `35s`, Bulk Text RAG: `60s`) |
| `Backend_nodejs` | `Frontend_react` | `sseNotificationService.js` ↔ `useNotificationCenter.js` | HTTP Streaming **SSE** `GET /api/notifications/stream?token=<JWT>` | Query string `token` (do `EventSource` không gửi custom header) | Ping `: ping` mỗi `25s`; Frontend tự reconnect sau `5s`; polling dự phòng mỗi `10s` |
| `Frontend_react` | `Face_ai` *(trực tiếp)* | `fetch('http://localhost:8000/...')` trong các màn hình Camera | HTTP `POST /detect-pose` (và 2 chỗ `/verify-face`, `/extract-embedding`) | Không gửi secret (chỉ dựa vào CORS `*`) | Bắt lỗi cục bộ → fallback khung ngắm giữa màn hình |
| `Backend_nodejs` | `Face_ai` | `Backend_nodejs/src/services/faceAiService.js` | HTTP `POST /extract-embedding`, `/verify-face`, `/detect-pose` | Gửi header `x-internal-secret` | `15s`; riêng `extractEmbedding` có dev fallback vector mô phỏng 512 chiều |
| `Backend_nodejs` | `Rag_Chat_AI` | `Backend_nodejs/src/services/ragProxyService.js` | HTTP `/health` & `/internal/*` | Header `x-internal-secret` (**bắt buộc xác thực**) | Health `4s`; Chat `28s`; Ingest file `60s`; Reindex `90s`; Retry `[1200, 2000, 2500]ms` cho lỗi kết nối tạm thời |
| `Backend_nodejs` | `MySQL` | `Backend_nodejs/src/config/db.js` | TCP `:3309` (`mysql2/promise`) | `DB_USER` / `DB_PASSWORD` trong `.env` | Pool tối đa `15` kết nối, `queueLimit: 0`, múi giờ `+07:00` |
| `Backend_nodejs` | `MongoDB` | `Backend_nodejs/src/config/mongo.js` | TCP `:27017` (`mongoose`) | `MONGO_URI` trong `.env` | `serverSelectionTimeoutMS: 5000`, `socketTimeoutMS: 20000` |
| `Rag_Chat_AI` | `LLM Cloud` | `Rag_Chat_AI/app/services/llm_provider.py` | HTTPS SDK (`Groq`, `Google GenAI`, `OpenAI`) | API key tương ứng trong `.env` | Gemini `10s`, Groq/OpenAI `12s`, `max_retries=0`, fallback sang Extractive nội bộ |
| `Rag_Chat_AI` | `Cohere` | `Rag_Chat_AI/app/services/rag_pipeline.py` | HTTPS `POST https://api.cohere.com/v2/rerank` | `COHERE_API_KEY` | `7s`; bỏ qua nếu Hybrid cục bộ đã tự tin hoặc chạm giới hạn `QuotaGuard` |
| `Backend_nodejs` | `Firebase FCM` | `Backend_nodejs/src/services/fcmService.js` | Firebase Admin SDK `sendEachForMulticast` | `FIREBASE_SERVICE_ACCOUNT_JSON` hoặc file JSON | Nếu chưa cấu hình → tự chạy chế độ Mock FCM (vẫn lưu MySQL + bắn SSE bình thường) |

---

## 3. Phân vai 3 kho dữ liệu (Polyglot Persistence)

| Kho dữ liệu | Lưu gì? | Ai đọc/ghi? |
| --- | --- | --- |
| **MySQL (`smart_edu_v2`, `:3309`)** | Dữ liệu nghiệp vụ cần tính toàn vẹn giao dịch (ACID): `users`, `sinh_vien` (chứa `face_embedding`), `tk_khoa_&_giang_vien` (chứa `face_embedding`), `khoa`, `nganh_hoc`, `khoa_hoc`, `lop`, `hoc_ky`, `mon_hoc`, `chuong_trinh_dao_tao`, `ctdt_hoc_phan`, `lop_hoc_phan`, `buoi_hoc`, `dang_ky_hoc_phan`, `lich_su_diem_danh`, `ca_thi`, `cong_no_hoc_phi`, `tong_ket_hoc_ky`, `canh_bao_hoc_vu`, `diem_ren_luyen`, `khen_thuong_ky_luat`, `y_kien_sinh_vien`, `thong_bao_he_thong`, `bai_tap_kiem_tra`, `bai_lam_sinh_vien`, `dia_diem_gps`, `cai_dat_he_thong`, `marketing_leads`, `marketing_testimonials`. | Chỉ `Backend_nodejs`. |
| **MongoDB (`smart_edu_rag`, `:27017`)** | Dữ liệu phi cấu trúc / ghi tần suất cao để giảm tải I/O cho MySQL:<br/>• **Nhóm RAG (5 collections):** `rag_documents`, `rag_document_chunks`, `rag_chat_sessions`, `rag_chat_messages`, `chatbot_configs`.<br/>• **Nhóm Học & Thi trực tuyến (5 collections):** `online_quiz_question_sets`, `online_attempt_drafts`, `proctor_event_logs`, `online_lessons`, `online_lesson_progress`. | Chỉ `Backend_nodejs`. |
| **Vector Store (ChromaDB hoặc SQLite fallback)** | Vector 384 chiều + metadata (`doc_key`, `title`, `category`, `access_scope`, `source_type`, `chunk_index`, `section_heading`, `content`) phục vụ Hybrid Search lọc theo quyền `access_scope`. | Chỉ `Rag_Chat_AI`. |

---

## 4. Điểm lưu ý kỹ thuật & bảo mật thực tế trong codebase

Khi đọc mã nguồn hiện tại để vận hành hoặc bảo vệ đồ án, cần nắm rõ 5 điểm thực tế sau:

1. **Xác thực header `x-internal-secret` giữa 2 AI service không đồng đều:**
   - `Rag_Chat_AI` **có kiểm tra bắt buộc** bằng `Depends(verify_internal_secret)` trong `Rag_Chat_AI/app/core/security.py` → sai hoặc thiếu header sẽ bị trả `401`.
   - `Face_ai` **hiện chưa gắn middleware/dependency kiểm tra `x-internal-secret`** trong `Face_ai/app/api/endpoints.py`, dù `faceAiService.js` vẫn đính kèm header này. Chính vì vậy các lời gọi trực tiếp `fetch('http://localhost:8000/detect-pose')` từ trình duyệt vẫn hoạt động. Nếu triển khai production, nên chuyển toàn bộ các lời gọi `/verify-face` và `/extract-embedding` về qua Backend và bật xác thực secret trên `Face_ai`.
2. **Hardcode URL ở một số component Frontend:**
   - Phần lớn REST API dùng `VITE_API_BASE_URL` trong `api.js`, nhưng `useNotificationCenter.js` (dòng 262) và một số thẻ `<img>` avatar/chụp điểm danh vẫn đang dùng cứng `http://localhost:5000`, và hầu hết khung camera dùng cứng `http://localhost:8000/detect-pose` (chỉ `AccountSettingsPage.jsx` có đọc `VITE_FACE_AI_URL`).
3. **Fallback vector mô phỏng khi `Face_ai` tắt ở chế độ dev:**
   - Trong `Backend_nodejs/src/services/faceAiService.js` (dòng 63–72), nếu `NODE_ENV === 'development'` và `extractEmbedding()` gặp lỗi kết nối tới `:8000`, service sẽ trả về một vector ngẫu nhiên 512 chiều chuẩn hóa. Cần đảm bảo `Face_ai` đang chạy khi đăng ký/đăng nhập khuôn mặt thật để không lưu nhầm vector giả.
4. **Cơ chế an toàn dữ liệu của RAG:**
   - `Backend_nodejs` dùng `sanitizeCitationsForClient()` để chỉ trả nguồn tài liệu `public` (loại bỏ `mysql_sync`, `vector_id`, `doc_key`, `semantic_score`, `lexical_score`, tên provider/model) ra giao diện người dùng, nhưng vẫn lưu đầy đủ `rawCitations` trong MongoDB để Admin kiểm toán.
5. **Khởi động hệ thống Backend (`Backend_nodejs/src/app.js`):**
   - Khi máy chủ lắng nghe cổng `:5000`, nó chạy tuần tự: `testConnection()` (MySQL) → `connectMongo()` (MongoDB) → `ensureMarketingTables()` → `ensureRagTables()` → `ensureAcademicSupportTables()` → `startScheduleLifecycleDaemon(5 * 60 * 1000)` (quét vòng đời buổi học mỗi 5 phút).
