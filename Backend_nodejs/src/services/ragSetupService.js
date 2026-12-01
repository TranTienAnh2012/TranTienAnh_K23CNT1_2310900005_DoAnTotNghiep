const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

let initPromise = null;

/**
 * Đảm bảo 4 bảng MySQL của hệ thống Hybrid RAG Chat AI tồn tại:
 * 1. rag_documents       - Hồ sơ tài liệu gốc (PDF/DOCX/MD/TXT/MySQL Sync)
 * 2. rag_document_chunks - Từng đoạn văn bản đã cắt, khớp 1-1 với vector_id trong ChromaDB
 * 3. rag_chat_sessions   - Phiên hội thoại của khách / người dùng nội bộ
 * 4. rag_chat_messages   - Lịch sử tin nhắn, trích dẫn nguồn & phản hồi 👍/👎
 */
async function ensureRagTables() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rag_documents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        doc_key VARCHAR(120) NOT NULL UNIQUE,
        title VARCHAR(255) NOT NULL,
        file_name VARCHAR(255) DEFAULT NULL,
        file_path VARCHAR(500) DEFAULT NULL,
        file_type VARCHAR(30) NOT NULL DEFAULT 'md',
        file_size BIGINT DEFAULT 0,
        category VARCHAR(60) NOT NULL DEFAULT 'general',
        access_scope VARCHAR(30) NOT NULL DEFAULT 'public',
        source_type VARCHAR(30) NOT NULL DEFAULT 'upload',
        chunk_count INT NOT NULL DEFAULT 0,
        char_count INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        status ENUM('processing', 'indexed', 'failed') NOT NULL DEFAULT 'indexed',
        error_message TEXT DEFAULT NULL,
        uploaded_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_rag_docs_scope (access_scope),
        INDEX idx_rag_docs_active (is_active),
        INDEX idx_rag_docs_category (category)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS rag_document_chunks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        document_id INT NOT NULL,
        chunk_index INT NOT NULL DEFAULT 0,
        section_heading VARCHAR(255) DEFAULT '',
        content LONGTEXT NOT NULL,
        char_count INT NOT NULL DEFAULT 0,
        vector_id VARCHAR(180) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_rag_chunks_doc (document_id),
        INDEX idx_rag_chunks_vec (vector_id),
        CONSTRAINT fk_rag_chunks_doc FOREIGN KEY (document_id)
          REFERENCES rag_documents(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS rag_chat_sessions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_uuid VARCHAR(64) NOT NULL UNIQUE,
        user_id INT DEFAULT NULL,
        user_role VARCHAR(30) NOT NULL DEFAULT 'guest',
        title VARCHAR(255) DEFAULT 'Cuộc trò chuyện mới',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_rag_sessions_user (user_id),
        INDEX idx_rag_sessions_role (user_role)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS rag_chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        sender ENUM('user', 'assistant') NOT NULL,
        content LONGTEXT NOT NULL,
        citations_json JSON DEFAULT NULL,
        used_live_context BOOLEAN NOT NULL DEFAULT FALSE,
        provider_used VARCHAR(50) DEFAULT NULL,
        model_used VARCHAR(120) DEFAULT NULL,
        latency_ms INT DEFAULT 0,
        feedback TINYINT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_rag_msgs_session (session_id),
        INDEX idx_rag_msgs_feedback (feedback),
        CONSTRAINT fk_rag_msgs_session FOREIGN KEY (session_id)
          REFERENCES rag_chat_sessions(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Đảm bảo 4 tài liệu tri thức gốc của ĐH Nguyễn Trãi có hồ sơ trong rag_documents
    await ensureSeedDocumentsCatalog();
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

async function ensureSeedDocumentsCatalog() {
  const seedDir = path.resolve(__dirname, '../../../Rag_Chat_AI/data/seed_docs');
  if (!fs.existsSync(seedDir)) return;

  const seedDefs = [
    {
      file: '01_thong_tin_tuyen_sinh_ntu_2026.md',
      doc_key: 'seed_01_thong_tin_tuyen_sinh_ntu_2026',
      title: 'Thông tin Tuyển sinh Đại học Nguyễn Trãi 2026',
      category: 'admissions',
      access_scope: 'public'
    },
    {
      file: '02_quy_che_dao_tao_tin_chi_va_diem.md',
      doc_key: 'seed_02_quy_che_dao_tao_tin_chi_va_diem',
      title: 'Quy chế Đào tạo Tín chỉ, Chấm điểm & Cảnh báo Học vụ NTU',
      category: 'regulation',
      access_scope: 'public'
    },
    {
      file: '03_huong_dan_diem_danh_face_ai_gps_va_phong_thi.md',
      doc_key: 'seed_03_huong_dan_diem_danh_face_ai_gps_va_phong_thi',
      title: 'Hướng dẫn Điểm danh Face AI + GPS & Check-in Phòng thi SmartEdu',
      category: 'attendance',
      access_scope: 'public'
    },
    {
      file: '04_chinh_sach_hoc_phi_hoc_bong_va_ho_tro_sv.md',
      doc_key: 'seed_04_chinh_sach_hoc_phi_hoc_bong_va_ho_tro_sv',
      title: 'Chính sách Học phí, Học bổng Khuyến khích & Hỗ trợ Sinh viên NTU',
      category: 'tuition',
      access_scope: 'public'
    }
  ];

  for (const def of seedDefs) {
    const fullPath = path.join(seedDir, def.file);
    if (!fs.existsSync(fullPath)) continue;

    const [existing] = await pool.execute('SELECT id FROM rag_documents WHERE doc_key = ?', [def.doc_key]);
    if (existing.length > 0) continue;

    const content = fs.readFileSync(fullPath, 'utf8');
    const stat = fs.statSync(fullPath);

    const [ins] = await pool.execute(
      `INSERT INTO rag_documents
        (doc_key, title, file_name, file_path, file_type, file_size, category, access_scope, source_type, chunk_count, char_count, is_active, status)
       VALUES (?, ?, ?, ?, 'md', ?, ?, ?, 'seed', 1, ?, TRUE, 'indexed')`,
      [def.doc_key, def.title, def.file, fullPath, stat.size, def.category, def.access_scope, content.length]
    );

    // Tách sơ bộ theo mục ## để Admin có thể xem trước chunks ngay cả khi chưa gọi re-index
    const sections = content.split(/\n(?=##\s+)/g).map((s) => s.trim()).filter(Boolean);
    const docId = ins.insertId;
    for (let i = 0; i < sections.length; i++) {
      const firstLine = sections[i].split('\n')[0].replace(/^#+\s*/, '').trim();
      await pool.execute(
        `INSERT INTO rag_document_chunks (document_id, chunk_index, section_heading, content, char_count, vector_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [docId, i, firstLine.slice(0, 250) || def.title, sections[i], sections[i].length, `${def.doc_key}_chunk_${i}`]
      );
    }
    await pool.execute('UPDATE rag_documents SET chunk_count = ? WHERE id = ?', [sections.length, docId]);
  }
}

module.exports = {
  ensureRagTables
};
