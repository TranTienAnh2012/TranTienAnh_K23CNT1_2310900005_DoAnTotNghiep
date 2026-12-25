# Backup CSDL MongoDB — `smart_edu_rag`

Thư mục này chứa bản export đầy đủ cơ sở dữ liệu MongoDB **`smart_edu_rag`** của hệ thống **SmartEdu** (định dạng MongoDB Extended JSON giữ nguyên kiểu dữ liệu `ObjectId`, `Date`, `Number` và toàn bộ indexes).

## Cấu trúc file

- `smart_edu_rag_full.json`: File tổng hợp duy nhất chứa toàn bộ **10 collections (102 documents)** và cấu trúc **indexes**.
- `collections/*.json`: 10 file JSON tách riêng theo từng collection (tương thích trực tiếp với **MongoDB Compass** và `mongoimport`):
  - `chatbot_configs.json` (1 doc)
  - `rag_documents.json` (4 docs)
  - `rag_document_chunks.json` (17 docs)
  - `rag_chat_sessions.json` (14 docs)
  - `rag_chat_messages.json` (46 docs)
  - `online_quiz_question_sets.json` (2 docs)
  - `online_proctor_event_logs.json` (18 docs)
  - `online_lessons.json` (0 docs)
  - `online_attempt_drafts.json` (0 docs)
  - `online_lesson_progress.json` (0 docs)
- `import_mongodb.py`: Script Python tự động khôi phục toàn bộ collections và indexes chỉ với 1 lệnh.

## Cách Import (Khôi phục)

### Cách 1: Dùng Script Python (Khuyên dùng — 1 lệnh duy nhất)
```bash
# Giữ dữ liệu hiện có và cập nhật/thêm mới (upsert):
python database/mongodb_smart_edu_rag/import_mongodb.py

# Hoặc xóa sạch dữ liệu cũ rồi nạp mới hoàn toàn:
python database/mongodb_smart_edu_rag/import_mongodb.py --drop
```

### Cách 2: Dùng MongoDB Compass (Giao diện đồ họa)
1. Mở **MongoDB Compass**, kết nối `mongodb://127.0.0.1:27017`.
2. Tạo database tên `smart_edu_rag`.
3. Tạo từng collection tương ứng → chọn **ADD DATA → Import JSON or CSV file** → chọn file trong `collections/*.json`.

### Cách 3: Dùng lệnh `mongoimport`
```bash
mongoimport --uri "mongodb://127.0.0.1:27017/smart_edu_rag" --collection rag_documents --file database/mongodb_smart_edu_rag/collections/rag_documents.json --jsonArray
```
