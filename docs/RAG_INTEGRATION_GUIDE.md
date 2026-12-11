# Tài Liệu Kiến Trúc & Hướng Dẫn Tích Hợp Hệ Thống Hybrid RAG Chat AI

> **Phiên bản:** 1.0 (SmartEdu Reference Implementation)  
> **Cập nhật:** 2026-12-03  
> **Mục đích:** Tài liệu kỹ thuật đầy đủ giúp mang toàn bộ hệ thống **Hybrid RAG Chat AI** (Python FastAPI + ChromaDB/SQLite Vector + Multi-Provider LLM + MongoDB + Draggable React Chatbox + Admin Knowledge Base) tích hợp nhanh vào bất kỳ hệ thống Web/App nào khác (TMĐT, CRM, ERP, HRM, Y tế, Giáo dục...).

---

## 1. Kiến trúc tổng thể (3 lớp tách biệt + Đa CSDL)

Hệ thống được thiết kế theo mô hình **Microservice độc lập ngôn ngữ**: lõi AI (`Rag_Chat_AI`) chạy bằng Python FastAPI, giao tiếp qua HTTP nội bộ được bảo vệ bằng khóa bí mật `x-internal-secret`. Do đó, **hệ thống đích của bạn có thể viết bằng Node.js, Java Spring Boot, .NET, PHP Laravel, Go hay Python đều tích hợp được nguyên xi**.

```mermaid
flowchart LR
    subgraph FE["1. Frontend (React / Vue / Next.js / Mobile)"]
        W["RagChatWidget<br/>(Kéo thả tự do, gợi ý theo Role)"]
        ADM["AdminRagManagement<br/>(Upload PDF/DOCX/MD/TXT, Test RAG, Logs)"]
    end

    subgraph BE["2. Backend Gateway (Hệ thống đích - VD: Node.js :5000)"]
        GW["RAG API Controller<br/>(JWT Auth + RBAC + Rate Limit 12 req/phút)"]
        LC["Live Context Service<br/>(Truy vấn dữ liệu sống từ DB nghiệp vụ)"]
        PR["RAG Proxy Service<br/>(HTTP Retry 3 lần + x-internal-secret)"]
    end

    subgraph DB["3. Hai Cơ sở dữ liệu song song (Polyglot Persistence)"]
        SQL[("DB Nghiệp vụ chính<br/>(MySQL / PostgreSQL / SQL Server)")]
        MONGO[("MongoDB (:27017)<br/>4 collections: rag_documents,<br/>rag_document_chunks,<br/>rag_chat_sessions, rag_chat_messages")]
    end

    subgraph AI["4. Microservice Python Rag_Chat_AI (:8001)"]
        PIPE["Hybrid RAG Pipeline<br/>(Vector Semantic + VI Lexical + Cohere Rerank)"]
        VEC[("Vector Store Dual-Backend<br/>(ChromaDB -> SQLiteCosine Fallback)")]
        QG["QuotaGuard (5 lớp chống hết limit)<br/>(TTL Cache + Circuit Breaker + Token Budget)"]
        LLM["Multi-LLM Router<br/>(Groq -> Gemini -> OpenAI -> Extractive)"]
    end

    W & ADM -->|"HTTP + JWT"| GW
    GW <-->|"Lưu tài liệu, chunks, phiên chat"| MONGO
    GW --> LC
    LC -->|"Đọc dữ liệu sống đúng quyền Role"| SQL
    GW --> PR
    PR -->|"HTTP + x-internal-secret"| PIPE
    PIPE <--> VEC
    PIPE --> QG --> LLM
```

### Điểm mạnh nổi bật của bản RAG này
1. **Hybrid Retrieval tiếng Việt chính xác cao:** Kết hợp tìm kiếm ngữ nghĩa (**Dense Vector 384 chiều**) + khớp từ khóa tiếng Việt không dấu/có dấu (**Lexical/Bigram**) + **Cohere Multilingual Rerank** (`rerank-multilingual-v3.0`).
2. **Kết hợp 2 nguồn tri thức (Hybrid RAG):**
   - **Tri thức tĩnh (Tài liệu Admin nạp):** PDF, DOCX, Markdown, TXT, CSV lưu bền vững trong **MongoDB** và đánh chỉ mục vector trong **ChromaDB**.
   - **Dữ liệu sống (Live DB Context):** Backend truy vấn trực tiếp dữ liệu cá nhân/nghiệp vụ thời gian thực (đơn hàng, lịch học, bảng lương, công nợ...) theo đúng quyền người dùng rồi bơm vào trường `live_context`.
3. **Phân quyền tri thức chặt chẽ (RBAC `access_scope`):** Mỗi tài liệu gắn phạm vi (`public`, `student`, `teacher`, `faculty`, `admin` — có thể đổi tên theo role hệ thống mới). Vector Store lọc cứng `access_scope` trước khi đưa cho LLM nên **không bao giờ rò rỉ tài liệu nội bộ cho khách**.
4. **Chống chạm hạn mức & miễn phí an toàn (5 lớp QuotaGuard):**
   - Lớp 1: Rate Limiter trên Backend (`12 câu/phút/user hoặc IP`).
   - Lớp 2: Cache câu trả lời trong RAM (`TTL = 300s`), tự xóa cache khi Admin cập nhật tài liệu.
   - Lớp 3: Tự động định tuyến đa LLM (`Groq -> Gemini -> OpenAI -> Extractive`), gặp `429/timeout` tự đưa provider đó vào trạng thái ngủ đông (`cooldown 60s`) và chuyển ngay sang provider kế tiếp.
   - Lớp 4: Giới hạn thông minh cho Cohere Rerank (chỉ gọi khi ứng viên sát điểm và còn ngân sách `8/phút`, `30/ngày`).
   - Lớp 5: Ép `max_output_tokens = 650` và nén lịch sử/ngữ cảnh để tiết kiệm token.
5. **Tương thích tuyệt đối trên Windows & Linux:**
   - **Dual-Backend Vector Store:** Ưu tiên `ChromaDB`; nếu Windows Application Control chặn DLL `chromadb_rust_bindings`, tự động chuyển mượt sang `_SQLiteCosineBackend` dùng `sqlite3` chuẩn của Python.
   - **Dual-Backend Embedder:** Chế độ `auto` nạp model `SentenceTransformer` nếu đã có sẵn trong local cache (không bao giờ treo request tải 470MB), ngược lại dùng ngay `VietnameseHashingEmbedder` 384 chiều khởi động trong ~1ms.

---

## 2. Danh sách thành phần cần mang sang hệ thống khác

### A. Microservice AI (Copy nguyên thư mục `Rag_Chat_AI/`)
```text
Rag_Chat_AI/
├── requirements.txt                # Toàn bộ thư viện Python cần cài
├── .env.example                    # Mẫu biến môi trường
├── data/
│   ├── seed_docs/                  # Thay bằng các file .md tri thức nền của hệ thống mới
│   └── uploads/                    # Thư mục tạm (nên gitignore)
├── chroma_db/                      # Kho vector tự sinh khi chạy (nên gitignore)
├── app/
│   ├── main.py                     # FastAPI entry, CORS, lifespan seed, GET /health
│   ├── core/
│   │   ├── config.py               # Đọc .env tập trung
│   │   └── security.py             # Xác thực header x-internal-secret
│   ├── schemas/
│   │   └── rag_schemas.py          # Pydantic schemas cho toàn bộ request/response
│   ├── api/
│   │   └── endpoints.py            # 8 endpoints nội bộ (/internal/*)
│   └── services/
│       ├── document_parser.py      # Trích xuất PDF (pypdfium2), DOCX, MD, TXT, CSV
│       ├── chunker.py              # Cắt đoạn ~700 ký tự, overlap 120, giữ tiêu đề mục
│       ├── embedder.py             # SentenceTransformer (local) + VietnameseHashingEmbedder
│       ├── vector_store.py         # ChromaDB + SQLiteCosineBackend fallback + Hybrid Search
│       ├── quota_guard.py          # TTL Cache + Cooldown Circuit Breaker + Cohere Budget
│       ├── llm_provider.py         # Groq -> Gemini -> OpenAI -> Extractive + Cohere Rerank
│       └── rag_pipeline.py         # Ghép prompt, chống bịa đặt, trích dẫn nguồn
└── tests/
    └── test_rag_pipeline.py        # Bộ unit test kiểm chứng nhanh
```

### B. Backend Gateway mẫu (từ `Backend_nodejs/src/`)
- `config/mongo.js`: Singleton kết nối MongoDB (`mongoose`).
- `models/ragModels.js`: 4 Mongoose Schema (`RagDocument`, `RagDocumentChunk`, `RagChatSession`, `RagChatMessage`).
- `services/ragSetupService.js`: Khởi tạo kết nối MongoDB, tạo index và seed tài liệu gốc.
- `services/ragProxyService.js`: Axios client gọi sang `:8001` có `x-internal-secret` và tự động retry 3 lần (`1.2s -> 2.0s -> 2.5s`) khi gặp `ECONNREFUSED`/`ECONNRESET`.
- `services/ragLiveContextService.js`: **(Cần tùy biến)** Ánh xạ `role -> allowed_scopes` và truy vấn dữ liệu sống từ DB nghiệp vụ của hệ thống mới.
- `middlewares/optionalAuthMiddleware.js`: Giải mã JWT không bắt buộc (khách vãng lai vẫn hỏi được, người đã đăng nhập được gắn `req.user`).
- `controllers/ragController.js` & `routes/ragRoutes.js`: Full 15 API (5 cho người dùng + 10 cho Admin) kèm Rate Limiter & Multer upload `20MB`.

### C. Frontend React mẫu (từ `Frontend_react/src/`)
- `services/ragService.js`: Wrapper gọi 15 API `/api/rag/*` (riêng `/rag/chat` đặt `timeout: 35000`).
- `components/rag/RagChatWidget.jsx`: Hộp chat nổi **kéo thả tự do cả nút FAB lẫn khung chat**, phân biệt bấm/kéo (`6px`), ghi nhớ vị trí theo từng role trong `localStorage`, tự co vào khung nhìn khi resize, hiển thị câu hỏi gợi ý mặc định ngay cả khi offline, mở rộng trích dẫn nguồn & nút đánh giá 👍/👎.
- `pages/admin/rag/AdminRagManagement.jsx`: Giao diện quản trị 3 tab (*Kho tài liệu & Nạp file*, *Trạm Test thử RAG theo Role*, *Lịch sử hỏi đáp & Đánh giá*) hiển thị trạng thái trực tuyến của cả `Rag_Chat_AI` lẫn `MongoDB`.

---

## 3. Cấu hình biến môi trường (`.env`)

Thêm khối cấu hình sau vào file `.env` của dự án mới (thay các giá trị `<...>` bằng khóa của bạn — **tuyệt đối không commit file `.env` lên Git**):

```env
# ==============================================================================
# 1. CƠ SỞ DỮ LIỆU MONGODB (Chuyên lưu tài liệu RAG, chunks, lịch sử chat)
# ==============================================================================
MONGO_URI=mongodb://127.0.0.1:27017/my_app_rag
MONGO_DB_NAME=my_app_rag

# ==============================================================================
# 2. MICROSERVICE PYTHON RAG_CHAT_AI
# ==============================================================================
RAG_AI_HOST=127.0.0.1
RAG_AI_PORT=8001
RAG_AI_URL=http://127.0.0.1:8001
INTERNAL_AI_SECRET=<chuoi_bi_mat_noi_bo_dai_toi_thieu_32_ky_tu>

# Vector Store & Embedding
RAG_CHROMA_COLLECTION=my_app_knowledge_base
RAG_EMBEDDING_BACKEND=auto         # auto | sentence-transformer | hashing
RAG_EMBEDDING_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
RAG_CHUNK_SIZE=700
RAG_CHUNK_OVERLAP=120
RAG_TOP_K=4
RAG_MIN_SCORE=0.18

# ==============================================================================
# 3. LLM ĐA NHÀ CUNG CẤP & RERANK (Chỉ cần ít nhất 1 key, có nhiều key sẽ tự dự phòng)
# ==============================================================================
RAG_LLM_PROVIDER=auto              # auto | groq | gemini | openai | extractive

# Ưu tiên 1: Groq (Miễn phí, rất nhanh ~300-800ms, hết limit trả 429 không trừ tiền)
GROQ_API_KEY=<your_groq_api_key>
GROQ_MODEL=openai/gpt-oss-20b

# Ưu tiên 2: Google Gemini AI Studio (Dự phòng tự động khi Groq bận/hết quota)
GEMINI_API_KEY=<your_gemini_api_key>
GEMINI_MODEL=gemini-flash-latest
GEMINI_FALLBACK_MODEL=gemini-flash-lite-latest

# Ưu tiên 3 (Tùy chọn): OpenAI
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

# Rerank đa ngôn ngữ (Tùy chọn - giúp tăng mạnh độ chuẩn tiếng Việt)
COHERE_API_KEY=<your_cohere_trial_or_prod_key>
COHERE_RERANK_MODEL=rerank-multilingual-v3.0

# ==============================================================================
# 4. CẤU HÌNH CHỐNG CHẠM HẠN MỨC (QUOTA GUARD)
# ==============================================================================
RAG_MAX_OUTPUT_TOKENS=650
RAG_CACHE_TTL_SECONDS=300
RAG_PROVIDER_COOLDOWN_SECONDS=60
RAG_COHERE_MAX_PER_MIN=8
RAG_COHERE_MAX_PER_DAY=30
RAG_CHAT_MAX_PER_MIN=12
```

---

## 4. Thiết kế Cơ sở dữ liệu MongoDB (4 Collections)

Việc tách 4 collection RAG sang MongoDB giúp lưu trữ văn bản dài, mảng trích dẫn JSON/BSON tự nhiên và không làm phình to CSDL quan hệ chính.

| Collection | Vai trò | Các trường cốt lõi & Index |
|---|---|---|
| `rag_documents` | Hồ sơ tài liệu đã nạp | `doc_key` *(unique)*, `title`, `file_name`, `file_path`, `file_type`, `file_size`, `category` *(idx)*, `access_scope` *(idx)*, `source_type` (`upload`\|`seed`\|`db_sync`), `chunk_count`, `char_count`, `is_active` *(idx)*, `status` (`processing`\|`indexed`\|`failed`), `error_message`, `uploaded_by`, `uploaded_by_username`, `created_at`, `updated_at` |
| `rag_document_chunks` | Từng đoạn văn bản đã cắt, khớp 1-1 với Vector Store | `document_id` *(ObjectId ref `rag_documents`, idx)*, `doc_key` *(idx)*, `chunk_index`, `section_heading`, `content`, `char_count`, `vector_id` *(idx)*, compound index `{ document_id: 1, chunk_index: 1 }` |
| `rag_chat_sessions` | Phiên hội thoại | `session_uuid` *(unique)*, `user_id` *(idx)*, `username`, `user_role` *(idx)*, `title`, `created_at`, `updated_at` |
| `rag_chat_messages` | Tin nhắn, trích dẫn & đánh giá | `session_id` *(ObjectId ref `rag_chat_sessions`, idx)*, `session_uuid` *(idx)*, `sender` (`user`\|`assistant`), `content`, `question`, `citations` *(Array BSON)*, `used_live_context`, `provider_used`, `model_used`, `latency_ms`, `feedback` (`1`\|`-1`\|`null`, idx), compound index `{ session_id: 1, created_at: 1 }` |

> **Lợi ích khi có `rag_document_chunks` trong MongoDB:** Nếu thư mục `chroma_db/` bị xóa, đổi máy chủ hoặc nâng cấp model Embedding mới, Admin chỉ cần bấm 1 nút **Re-index ChromaDB** (`POST /api/rag/admin/reindex`) là toàn bộ kho vector được dựng lại 100% từ MongoDB mà không cần upload lại file gốc.

---

## 5. Đặc tả API nội bộ của Microservice `Rag_Chat_AI` (`:8001`)

Mọi endpoint `/internal/*` đều **bắt buộc** đính kèm header:
```http
x-internal-secret: <INTERNAL_AI_SECRET>
```
*(Chỉ riêng `GET /health` và `GET /` là mở công khai để kiểm tra trạng thái sống).*

### 5.1. Kiểm tra sức khỏe
- **`GET /health`**
- Trả về trạng thái vector store (`total_chunks`, `total_indexed_docs`, `embedding_backend`), LLM đang cấu hình (`provider`, `model`), và trạng thái Reranker.

### 5.2. Hỏi đáp Hybrid RAG
- **`POST /internal/chat`**
- **Request JSON:**
```json
{
  "question": "Chính sách đổi trả sản phẩm trong bao nhiêu ngày?",
  "role": "customer",
  "allowed_scopes": ["public", "customer"],
  "user_name": "Nguyễn Văn A",
  "live_context": "Đơn hàng gần nhất #DH1024 - Trạng thái: Đã giao ngày 01/12/2026 - Tổng tiền: 1.250.000đ",
  "history": [
    { "role": "user", "content": "Xin chào" },
    { "role": "assistant", "content": "Chào bạn! Tôi có thể giúp gì?" }
  ],
  "top_k": 4
}
```
- **Response JSON (`200 OK`):**
```json
{
  "success": true,
  "answer": "Theo chính sách đổi trả của cửa hàng, bạn có thể đổi trả trong vòng **07 ngày** kể từ ngày nhận hàng...",
  "citations": [
    {
      "doc_key": "doc_1733123456_chinh_sach_doi_tra",
      "title": "Chính sách bảo hành & đổi trả 2026",
      "category": "policy",
      "access_scope": "public",
      "section_heading": "Điều kiện đổi trả trong 7 ngày",
      "snippet": "...",
      "vector_id": "doc_1733123456_chinh_sach_doi_tra_chunk_0",
      "score": 0.89,
      "semantic_score": 0.84,
      "lexical_score": 0.92
    }
  ],
  "used_live_context": true,
  "provider_used": "groq",
  "model_used": "openai/gpt-oss-20b",
  "retrieved_count": 3,
  "latency_ms": 1420
}
```

### 5.3. Nạp tệp tài liệu (PDF / DOCX / MD / TXT / CSV)
- **`POST /internal/ingest-file`** (`multipart/form-data`)
- **Form fields:** `file` *(binary)*, `doc_key`, `title`, `category`, `access_scope`, `source_type` (`upload`)
- **Response:** Trả về `chunk_count`, `char_count` và mảng `chunks[]` (mỗi phần tử có `chunk_index`, `section_heading`, `content`, `char_count`, `vector_id`) để Backend lưu song song vào collection `rag_document_chunks` của MongoDB.

### 5.4. Nạp văn bản tổng hợp từ DB nghiệp vụ
- **`POST /internal/ingest-text`** (`application/json`)
- **Body:** `{ "doc_key", "title", "content", "category", "access_scope", "source_type": "db_sync" }`
- Dùng khi muốn đồng bộ danh mục sản phẩm, bảng giá, quy định, danh sách chi nhánh từ SQL/API sang kho vector.

### 5.5. Các API quản trị vector khác
| Method & Path | Chức năng |
|---|---|
| `DELETE /internal/documents/{doc_key}` | Xóa toàn bộ vector của `doc_key` khỏi Vector Store & xóa cache |
| `POST /internal/reindex` | Nhận `{ "chunks": [...], "clear_existing": true }` để dựng lại toàn bộ kho vector từ MongoDB |
| `POST /internal/search-preview` | Nhận `{ "query", "allowed_scopes", "top_k" }` trả về top chunks + điểm `semantic_score`/`lexical_score` (không gọi LLM, tốn 0 token) |
| `GET /internal/stats` | Thống kê kho vector + trạng thái `quota_guard` (số cache hit, provider cooldown, ngân sách Cohere còn lại) |

### Ví dụ tích hợp nhanh từ Backend bất kỳ (cURL)
```bash
curl -X POST http://127.0.0.1:8001/internal/chat \
  -H "Content-Type: application/json" \
  -H "x-internal-secret: <INTERNAL_AI_SECRET>" \
  -d '{
    "question": "Quy trình bảo hành như thế nào?",
    "role": "guest",
    "allowed_scopes": ["public"],
    "top_k": 4
  }'
```

---

## 6. Đặc tả API Gateway (Backend `:5000` cho Frontend)

### Nhóm người dùng (gắn `optionalAuthMiddleware` — khách & user đăng nhập đều gọi được)
| Endpoint | Mô tả |
|---|---|
| `GET /api/rag/suggestions` | Trả về danh sách câu hỏi gợi ý đặt sẵn theo vai trò |
| `POST /api/rag/chat` | Rate limit 12 req/phút → lấy `live_context` → gọi `:8001` (retry 3 lần) → lưu MongoDB |
| `GET /api/rag/sessions` | Danh sách 20 phiên hội thoại gần nhất của user đang đăng nhập |
| `GET /api/rag/sessions/:sessionUuid/messages` | Chi tiết lịch sử tin nhắn của 1 phiên |
| `POST /api/rag/messages/:messageId/feedback` | Gửi đánh giá `feedback: 1` (hữu ích) hoặc `-1` (chưa đạt) |

### Nhóm quản trị (bắt buộc `authMiddleware` + `roleMiddleware('admin')`)
| Endpoint | Mô tả |
|---|---|
| `GET /api/rag/admin/overview` | Trạng thái `Rag_Chat_AI`, trạng thái `MongoDB`, KPIs tài liệu/chunks/hài lòng/độ trễ |
| `GET /api/rag/admin/documents` | Danh sách tài liệu từ `rag_documents` |
| `GET /api/rag/admin/documents/:id/chunks` | Xem chi tiết từng đoạn chunk của 1 tài liệu |
| `POST /api/rag/admin/documents/upload` | Upload `document` (max 20MB) → lưu đĩa, MongoDB & ChromaDB |
| `PATCH /api/rag/admin/documents/:id/toggle` | Bật/Tắt tài liệu (tự xóa/nạp lại vector tương ứng) |
| `POST /api/rag/admin/sync-mysql` | Đồng bộ danh mục từ DB nghiệp vụ sang MongoDB + ChromaDB |
| `POST /api/rag/admin/reindex` | Dựng lại toàn bộ ChromaDB từ `rag_document_chunks` trong MongoDB |
| `POST /api/rag/admin/search-preview` | Giả lập vai trò để kiểm thử truy xuất chunks |
| `DELETE /api/rag/admin/documents/:id` | Xóa tài liệu khỏi ChromaDB, MongoDB và file upload |
| `GET /api/rag/admin/logs` | Lịch sử hỏi đáp toàn hệ thống (lọc theo `role`, `feedback`, `limit`) |

---

## 7. Checklist 5 bước tùy biến khi tích hợp vào hệ thống khác

Để đổi từ **SmartEdu (Đại học)** sang **hệ thống đích của bạn** (ví dụ: Bán hàng, Nhân sự, Phòng khám...), bạn chỉ cần sửa đúng **5 chỗ**:

1. **Đổi nhân xưng & luật trả lời (System Prompt):**
   - File: `Rag_Chat_AI/app/services/rag_pipeline.py` (hàm `build_system_prompt()`).
   - Thay tên tổ chức *"Trợ lý AI SmartEdu - Đại học Nguyễn Trãi"* bằng tên thương hiệu của hệ thống mới và giữ nguyên quy tắc chống bịa đặt (*chỉ trả lời dựa trên `<LIVE_CONTEXT>` và `<KNOWLEDGE_CHUNKS>`, không suy đoán*).
2. **Thay bộ tài liệu hạt giống (Seed Docs):**
   - Thư mục: `Rag_Chat_AI/data/seed_docs/` và danh sách `seedDefs` trong `ragSetupService.js` + `rag_pipeline.py`.
   - Thay 4 file `.md` bằng tài liệu giới thiệu, chính sách, hướng dẫn sử dụng của hệ thống mới (hoặc để trống nếu chỉ nạp qua giao diện Admin).
3. **Định nghĩa lại vai trò & phạm vi RBAC:**
   - File: `ragLiveContextService.js` (`getAllowedScopesForRole(role)`), `ragController.js` (`ROLE_SUGGESTIONS`), `RagChatWidget.jsx` (`ROLE_META`, `DEFAULT_ROLE_SUGGESTIONS`), `AdminRagManagement.jsx` (`CATEGORY_OPTIONS`, `SCOPE_OPTIONS`).
   - Ví dụ hệ thống TMĐT: `guest -> ['public']`, `customer -> ['public', 'customer']`, `staff -> ['public', 'customer', 'staff']`, `admin -> ['public', 'customer', 'staff', 'admin']`.
4. **Cắm hàm truy vấn dữ liệu sống (Live Context):**
   - File: `ragLiveContextService.js` (`buildLiveContextForUser(user, question)`).
   - Viết câu query đọc DB nghiệp vụ của bạn (ví dụ: tra cứu trạng thái đơn hàng theo `user.id`, số ngày phép còn lại, lịch hẹn khám...) và trả về chuỗi text có cấu trúc ngắn gọn (`< 2000 ký tự`).
   - Nếu hệ thống mới **chỉ cần hỏi đáp trên tài liệu Admin nạp** (không cần dữ liệu sống), hàm này chỉ cần `return ''`.
5. **Gắn Widget & Trang Admin vào Frontend:**
   - Mount `<RagChatWidget />` vào các Layout chính (tính năng kéo thả tự do + ghi nhớ vị trí `localStorage` sẽ tự động chạy ngay).
   - Mount `<AdminRagManagement />` vào 1 route quản trị (ví dụ `/admin/rag-ai`) và đổi mã màu chủ đạo (`#1B4498`) theo bộ nhận diện của hệ thống mới.

---

## 8. Hướng dẫn cài đặt & vận hành ổn định

### Bước 1: Cài đặt thư viện
```bash
# 1. Cài Python dependencies cho Rag_Chat_AI (Python 3.10+)
cd Rag_Chat_AI
pip install -r requirements.txt

# 2. Cài Mongoose + Axios + Multer + Form-Data trên Backend Node.js
cd ../Backend_nodejs
npm install mongoose axios multer form-data
```

### Bước 2: Khởi chạy chuẩn (Tránh lỗi phổ biến trên Windows)
- **Đảm bảo MongoDB đang chạy** ở cổng `27017` (Windows Service `MongoDB` hoặc MongoDB Atlas URI trong `.env`).
- **Khởi chạy `Rag_Chat_AI` với `--reload-dir app`** *(rất quan trọng)*:
  ```bash
  cd Rag_Chat_AI
  python -u -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload --reload-dir app
  ```
  > **Lưu ý kỹ thuật:** Bắt buộc thêm `--reload-dir app` khi bật `--reload`. Nếu bỏ cờ này, mỗi lần hệ thống ghi file vector vào `chroma_db/chroma.sqlite3`, uvicorn sẽ tưởng mã nguồn thay đổi và tự khởi động lại cổng `8001` giữa chừng!

### Bước 3: Kiểm thử tích hợp nhanh (Verification Checklist)
1. **Unit test Python:** `pytest Rag_Chat_AI/tests/test_rag_pipeline.py` → toàn bộ test phải PASS.
2. **Health check 2 chiều:**
   - `GET http://127.0.0.1:8001/health` → `status: "healthy"`, hiển thị rõ `llm.provider` và `vector_store.total_chunks`.
   - `GET http://localhost:5000/api/health` → xác nhận `databases.mongodb.connected === true`.
3. **Test nạp tài liệu từ Admin:** Upload 1 file `.pdf` hoặc `.docx` qua `/admin/rag-ai` → kiểm tra xuất hiện trong MongoDB (`rag_documents` & `rag_document_chunks`) → bấm **Xem chunks** → thử hỏi trực tiếp câu hỏi nằm trong file đó trên Chatbox để kiểm chứng câu trả lời & trích dẫn nguồn.
4. **Test phân quyền RBAC:** Upload 1 tài liệu chọn phạm vi `Chỉ Admin` → dùng tài khoản khách/user thường hỏi → AI **không được phép** trả lời nội dung đó; dùng tài khoản Admin hỏi → AI trả lời kèm trích dẫn chính xác.
