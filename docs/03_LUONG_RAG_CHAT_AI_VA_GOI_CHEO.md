# Luồng Hoạt động `Rag_Chat_AI (:8001)` & Các Điểm Gọi Chéo

Tài liệu này mô tả chi tiết cách trợ lý ảo **Hybrid RAG Chat AI** hoạt động từ widget trên `Frontend_react` qua cổng điều phối `Backend_nodejs (:5000)`, truy xuất phối hợp **3 kho dữ liệu (MySQL + MongoDB + Vector Store)** và gọi sang **`Rag_Chat_AI (:8001)`** cùng các nhà cung cấp **LLM / Cohere**.

*(Tham khảo thêm hướng dẫn cài đặt & biến môi trường tại [RAG_INTEGRATION_GUIDE.md](./RAG_INTEGRATION_GUIDE.md)).*

---

## 1. Kiến trúc nội bộ của `Rag_Chat_AI (:8001)`

Khởi chạy từ `Rag_Chat_AI/app/main.py` (FastAPI):
- **Khi startup (`lifespan`):** Gọi `seed_default_documents(force=False)` để tự nạp 4 tài liệu gốc ĐH Nguyễn Trãi (`data/seed_docs/*.md`) vào kho vector nếu kho đang trống.
- **Bảo mật bắt buộc:** Mọi route `/internal/*` đều gắn `router = APIRouter(dependencies=[Depends(verify_internal_secret)])` (`Rag_Chat_AI/app/core/security.py`). Nếu thiếu hoặc sai header `x-internal-secret` → trả ngay **`401 Unauthorized`**.
- **Không tự kết nối MySQL hay MongoDB:** Mọi dữ liệu sống của người dùng và danh sách tài liệu gốc đều do **`Backend_nodejs`** đọc rồi truyền sang qua HTTP payload.

### Các module xử lý chính trong `Rag_Chat_AI/app/services/`

| Module | Vai trò & Hàm chính |
| --- | --- |
| `document_parser.py` | `parse_document_bytes()` — Trích xuất văn bản giữ tiêu đề từ `.pdf` (`pypdfium2`), `.docx` (`python-docx`, đọc cả bảng biểu), `.md`, `.txt`, `.csv` và chuẩn hóa bằng `normalize_text()`. |
| `chunker.py` | `chunk_document()` — Tách theo heading chương/điều/mục (`HEADING_PATTERN`), sau đó cắt bằng `RecursiveCharacterTextSplitter` (hoặc `_fallback_split`) giữ gối đoạn (`CHUNK_OVERLAP`). |
| `embedder.py` | `embedding_service` — Ưu tiên model neural (`sentence-transformer`); dự phòng **`VietnameseHashingEmbedder`** 384 chiều (BLAKE2b signed hashing kết hợp word unigram, trọng số cao cho mã môn/số liệu, bigram và character 3-gram tiếng Việt không dấu). |
| `vietnamese_nlp.py` | `analyze_vietnamese_query()`, `extract_vietnamese_compounds()` — Ghép từ ghép chuyên ngành NTU (`xet tuyen`, `canh bao hoc vu`, `diem danh`...), nhận diện intent (`admissions`, `tuition`, `attendance`, `regulation`...) và trích năm (VD: `2026`). |
| `vector_store.py` | `VectorStoreService` (`vector_store`) — **Dual-Backend**: ưu tiên **ChromaDB PersistentClient**; tự động chuyển sang **`_SQLiteCosineBackend`** (file `.sqlite3`, bảng `vector_chunks`) nếu môi trường Windows chặn DLL Rust. Cung cấp `upsert_document`, `delete_document`, `bulk_reindex`, **`hybrid_search`**. |
| `quota_guard.py` | `QuotaGuard` (`quota_guard`) — 5 lớp bảo vệ hạn mức: **(1)** LRU TTL RAM Cache (`300s`, tối đa `256` mục), **(2)** Circuit Breaker / Cooldown (`60s` khi 429/503, `180s` khi 403/404), **(3)** Giám sát RPM/RPD/429 thời gian thực, **(4)** Sliding-window limiter cho Cohere (mặc định `≤ 8 req/phút`, `≤ 30 req/ngày`). |
| `rag_pipeline.py` | `run_rag_chat()`, `_rerank_with_cohere()`, `seed_default_documents()` — Điều phối toàn bộ pipeline truy xuất → rerank → sinh đáp án → cache → đóng gói `citations`. |
| `llm_provider.py` | `LLMProviderFactory` (`llm_factory`) — Chế độ `auto` ưu tiên **`Groq → Gemini → Gemini Fallback → OpenAI → Extractive Grounded Fallback`**. Luôn đảm bảo trả lời được kể cả khi hết quota hoặc chưa có API key. |

---

## 2. Luồng gọi chéo hoàn chỉnh khi người dùng Chat (`/api/rag/chat`)

> **Quan trọng:** `Frontend_react` **KHÔNG BAO GIỜ** gọi trực tiếp `:8001`. Toàn bộ đều đi qua `Backend_nodejs (:5000)`.

```mermaid
sequenceDiagram
    autonumber
    actor U as Khách / SV / GV /<br/>QL Khoa / Admin
    participant FE as RagChatWidget.jsx<br/>(ragService.sendMessage)
    participant BE as Backend (:5000)<br/>ragController.chat
    participant MY as MySQL (:3309)<br/>smart_edu_v2
    participant MG as MongoDB (:27017)<br/>smart_edu_rag
    participant RP as ragProxyService.js
    participant RAG as Rag_Chat_AI (:8001)<br/>run_rag_chat
    participant VS as Vector Store<br/>(ChromaDB / SQLite)
    participant CO as Cohere Rerank
    participant LLM as Groq / Gemini / OpenAI

    U->>FE: Nhập câu hỏi & nhấn Gửi
    FE->>BE: POST /api/rag/chat { message, session_uuid, top_k } (timeout 35s)
    Note over BE: 1. optionalAuthMiddleware:<br/>Có JWT -> gắn user + profile từ MySQL<br/>Không có -> role = 'guest'
    Note over BE: 2. ragChatRateLimiter:<br/>Tối đa 12 câu/phút/user hoặc IP (vượt -> 429)
    BE->>MG: 3. ensureRagCollections() + tìm/tạo RagChatSession
    BE->>MG: 4. Lấy 6 tin nhắn gần nhất (loại 'offline-fallback')
    BE->>MG: 5. Lưu câu hỏi user vào RagChatMessage
    BE->>MY: 6. buildLiveContextForUser(req.user, question)<br/>Đúng phạm vi RBAC (lịch học, lịch thi, điểm, học phí, cảnh báo...)
    MY-->>BE: Chuỗi liveContext dạng văn bản thuần
    BE->>RP: 7. ragProxy.chat(payload)
    RP->>RAG: POST /internal/chat<br/>Header: x-internal-secret<br/>(timeout 28s, retry [1200, 2000, 2500]ms)
    RAG->>RAG: 8. verify_internal_secret()
    alt Câu hỏi chung (không live_context, history <= 1) & trúng RAM Cache
        RAG-->>RP: Trả ngay từ QuotaGuard Cache (provider + " (cache)")
    else Cần truy xuất & sinh mới
        RAG->>VS: 9. hybrid_search(query, allowed_scopes, top_k*2)
        VS-->>RAG: Top candidates đã lọc cứng theo access_scope
        RAG->>CO: 10. _rerank_with_cohere() (bỏ qua nếu đã tự tin hoặc chạm quota)
        CO-->>RAG: Top K chunks đã chấm lại điểm (0.75*cohere + 0.25*hybrid)
        RAG->>LLM: 11. llm_factory.generate() (Groq -> Gemini -> OpenAI -> Extractive)
        LLM-->>RAG: answer + provider_used + model_used
        RAG->>RAG: 12. Lưu cache (nếu cacheable & không phải extractive)
        RAG-->>RP: ChatResponse { answer, citations (raw), provider_used, model_used, latency_ms }
    end
    RP-->>BE: ragResult
    Note over BE: 13. sanitizeCitationsForClient(rawCitations)<br/>CHỈ giữ nguồn access_scope='public' & != 'mysql_sync'<br/>Ẩn vector_id, doc_key, điểm số kỹ thuật, tên DB/model
    BE->>MG: 14. Lưu assistant message + FULL rawCitations (phục vụ Admin audit)
    BE->>MG: 15. Cập nhật updated_at cho RagChatSession
    BE-->>FE: 200 OK { session_uuid, user_message_id, assistant_message_id, answer, citations }
    FE-->>U: Render Markdown + nguồn công khai + nút 👍 / 👎
```

### Trường hợp `Rag_Chat_AI (:8001)` bị sập hoặc timeout

Ở bước 7 trong `ragController.chat` (dòng 202–246):
- Backend bắt lỗi proxy (`ECONNREFUSED`, `ECONNABORTED`, HTTP error...).
- Nếu có `liveContext` từ MySQL → **vẫn trả dữ liệu thật** (`Dưới đây là thông tin tra cứu từ hệ thống SmartEdu:...`).
- Nếu không có → trả câu xin lỗi lịch sự, lưu MongoDB với `provider_used: 'offline-fallback'` để lần chat sau không nạp tin nhắn lỗi này vào lịch sử ngữ cảnh LLM.

### Công thức chấm điểm Hybrid Search (`vector_store.py`)

Điểm tổng hợp của mỗi chunk (lọc cứng theo `allowed_scopes` **trước khi** xếp hạng):

$$\text{Score} = \min\Big(1.0,\ w_{\text{sem}} \cdot S_{\text{semantic}} + w_{\text{lex}} \cdot S_{\text{lexical}} + B_{\text{compound}} + B_{\text{intent}} + B_{\text{year}}\Big)$$

Trong đó:
- Trọng số `(w_sem, w_lex)` = `(0.65, 0.35)` nếu dùng neural `sentence-transformer`, hoặc `(0.45, 0.55)` nếu dùng `vietnamese-hashing-384`.
- `S_lexical` = `0.70 × unigram_ratio + 0.30 × bigram_ratio` (bỏ dấu tiếng Việt + loại stopwords + nhân `1.5` cho token có chữ số như `IT301`, nhân `1.25` nếu khớp trong `section_heading`).
- `B_compound` ≤ `0.14` (từ ghép chuyên ngành NTU), `B_intent` = `0.15` (nếu `category` khớp intent), `B_year` = `0.05` (nếu khớp năm trong câu hỏi).

### Phân quyền ngữ cảnh `getAllowedScopesForRole(role)` (`ragLiveContextService.js`)

Khi `Backend_nodejs` gọi `Rag_Chat_AI`, nó quyết định luôn danh sách `allowed_scopes` được phép truy xuất:
- `guest` (mặc định) → `['public']` (và live context chỉ đọc danh mục công khai `khoa`, `nganh_hoc`).
- `student` → `['public', 'student']` (live context đọc dữ liệu **của chính sinh viên đó** trong MySQL: lịch học `buoi_hoc`, lịch thi/SBD `ca_thi`/`dang_ky_hoc_phan`, điểm số `tong_ket_hoc_ky` + `dang_ky_hoc_phan`, công nợ `cong_no_hoc_phi`, cảnh báo `canh_bao_hoc_vu`).
- `teacher` → `['public', 'teacher']` (live context đọc lịch dạy / coi thi của giảng viên).
- `faculty_manager` → `['public', 'faculty']` (live context đọc thống kê đúng phạm vi Khoa).
- `admin` → `['public', 'student', 'teacher', 'faculty', 'admin']` (xem toàn bộ scope & thống kê toàn trường).

---

## 3. Các luồng gọi chéo Quản trị Kho tri thức (Admin `/admin/rag-ai`)

Toàn bộ các endpoint `/api/rag/admin/*` được khóa bởi `authMiddleware` + `roleMiddleware('admin')` tại `ragRoutes.js`.

### 3.1. Luồng Upload tài liệu (`PDF / DOCX / MD / TXT / CSV`)

```mermaid
sequenceDiagram
    actor AD as Admin
    participant FE as AdminRagManagement.jsx
    participant BE as Backend (:5000)<br/>ragController.adminUploadDocument
    participant MG as MongoDB (:27017)
    participant RAG as Rag_Chat_AI (:8001)
    participant VS as ChromaDB / SQLite

    AD->>FE: Chọn tệp + tiêu đề + danh mục + access_scope
    FE->>BE: POST /api/rag/admin/documents/upload (multipart)
    BE->>BE: ragDocUpload lưu file vào src/uploads/rag_docs/
    BE->>MG: RagDocument.create({ status: 'processing', ... })
    BE->>RAG: ragProxy.ingestFile() -> POST /internal/ingest-file (timeout 60s)
    RAG->>RAG: parse_document_bytes() -> chunk_document()
    RAG->>VS: vector_store.upsert_document() (sinh vector 384d + lưu)
    RAG->>RAG: quota_guard.invalidate_cache()
    RAG-->>BE: { chunk_count, char_count, extracted_text, chunks[] }
    BE->>MG: RagDocumentChunk.insertMany(chunks)
    BE->>MG: RagDocument.updateOne({ status: 'indexed', content, chunk_count })
    BE-->>FE: 201 Created (thành công)
```

*(Nếu `Rag_Chat_AI` lỗi khi ingest → `RagDocument.status` được cập nhật thành `'failed'` kèm `error_message` để Admin dễ theo dõi/xử lý, trả `502`.)*

### 3.2. Luồng Đồng bộ dữ liệu học thuật thật từ MySQL sang RAG (`adminSyncMySqlCatalog`)

1. Admin bấm **Đồng bộ MySQL** → `POST /api/rag/admin/sync-mysql`.
2. `buildMySqlCatalogDocuments()` trong `ragLiveContextService.js` đọc dữ liệu thật từ MySQL:
   - Danh mục **Khoa & Ngành đào tạo** (`khoa`, `nganh_hoc`)
   - Danh mục **Học phần & Tín chỉ** (`mon_hoc`)
   - **Biểu định mức học phí theo Khoa** (đọc trực tiếp `don_gia_tin_chi`, `hoc_phi_ky_chuan`, `phi_bhyt` từ bảng `khoa`)
3. Với mỗi tài liệu (`source_type: 'mysql_sync'`):
   - Gọi `ragProxy.ingestText()` → `POST /internal/ingest-text` trên `Rag_Chat_AI` để chunk & nạp vào Vector Store.
   - Upsert `RagDocument` và thay thế toàn bộ `RagDocumentChunk` tương ứng trong **MongoDB**.
   - **Lưu ý bảo mật:** Vì có `source_type: 'mysql_sync'`, nội dung này **được AI dùng để trả lời chính xác**, nhưng `sanitizeCitationsForClient()` sẽ **không hiển thị nhãn nguồn kỹ thuật nội bộ** ra cửa sổ chat người dùng.

### 3.3. Luồng Bật/Tắt, Xóa và Re-index toàn bộ Vector Store

| Hành động Admin | Endpoint Backend | Phối hợp chéo `MongoDB ↔ Rag_Chat_AI ↔ Vector Store` |
| --- | --- | --- |
| **Bật / Tắt tài liệu** | `PATCH /api/rag/admin/documents/:id/toggle` | Tắt: `ragProxy.deleteDocument(doc_key)` (xóa khỏi vector store, vẫn giữ bản gốc trong MongoDB). Bật lại: đọc chunks từ `RagDocumentChunk` → `ragProxy.reindex(chunks, false)`. |
| **Xóa tài liệu** | `DELETE /api/rag/admin/documents/:id` | Xóa vector trong `Rag_Chat_AI` → xóa `RagDocumentChunk` & `RagDocument` trong MongoDB → xóa file vật lý trong `src/uploads/rag_docs/`. |
| **Dựng lại kho vector (Re-index)** | `POST /api/rag/admin/reindex` | Đọc toàn bộ tài liệu `is_active: true, status: 'indexed'` và chunks từ MongoDB → gọi `ragProxy.reindex(rows, true)` (`timeout: 90s`, xóa trắng vector store cũ rồi nạp lại từng batch `128` chunks). |
| **Áp dụng nóng cấu hình AI** | `PUT /api/rag/admin/config` | Lưu `ChatbotConfig` vào MongoDB → gọi `ragProxy.applyRuntimeConfig()` (`POST /internal/runtime-config`) để đổi provider/model/token/cache/cohere **ngay trên RAM mà không cần restart Python**. |
| **Giám sát Quota / Reset** | `GET /api/rag/admin/model-limits`<br/>`POST /api/rag/admin/quota/reset-cache`<br/>`POST /api/rag/admin/quota/clear-cooldowns` | Proxy trực tiếp sang các endpoint `/internal/model-limits`, `/internal/quota/reset-cache`, `/internal/quota/clear-cooldowns` của `QuotaGuard`. |
| **Thử nghiệm tìm kiếm** | `POST /api/rag/admin/search-preview` | Gọi `POST /internal/search-preview` trả kết quả phân tích từ ghép/intent tiếng Việt và điểm `semantic_score` vs `lexical_score` từng đoạn chunk. |

---

## 4. Tóm tắt chuỗi fallback đa tầng (không để chatbot chết)

1. **Tầng Cache (`QuotaGuard`):** Trúng cache RAM 5 phút → phản hồi vài mili-giây, tốn `0` quota API.
2. **Tầng Vector Backend:** `ChromaDB` lỗi DLL → tự chuyển `_SQLiteCosineBackend`.
3. **Tầng Embedding:** Không có model neural → tự dùng `VietnameseHashingEmbedder` 384 chiều (offline, ~1ms).
4. **Tầng Rerank:** Hybrid cục bộ đã tự tin (`Top 1 >= 0.72` & cách `Top 2 >= 0.15`), hoặc chạm giới hạn Cohere, hoặc lỗi 429/timeout → giữ nguyên kết quả Hybrid cục bộ.
5. **Tầng Sinh câu trả lời (LLM):** Ở chế độ `auto`, tự chuyển tiếp `Groq → Gemini → Gemini Fallback → OpenAI` (tự động trip Cooldown khi gặp 429/503/403/404) → cuối cùng rơi về **`_extractive_grounded_answer()`** (trích trung thực từ `live_context` + Top chunks, 0 API key, 0 ảo giác).
6. **Tầng Proxy (`Backend_nodejs`):** `Rag_Chat_AI (:8001)` tạm sập → retry 3 lần (`[1200, 2000, 2500]ms`) → nếu vẫn không phản hồi, trả trực tiếp `liveContext` từ MySQL (nếu có) hoặc thông báo tạm bận (`provider_used: 'offline-fallback'`).
