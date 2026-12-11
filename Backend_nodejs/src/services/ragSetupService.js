const fs = require('fs');
const path = require('path');
const { connectMongo } = require('../config/mongo');
const { RagDocument, RagDocumentChunk, ChatbotConfig } = require('../models/ragModels');

let initPromise = null;

/**
 * Đảm bảo kết nối MongoDB & khởi tạo 4 collection của hệ thống Hybrid RAG Chat AI:
 * 1. rag_documents       - Hồ sơ tài liệu gốc (PDF/DOCX/MD/TXT/MySQL Sync)
 * 2. rag_document_chunks - Từng đoạn văn bản đã cắt, khớp 1-1 với vector_id trong ChromaDB
 * 3. rag_chat_sessions   - Phiên hội thoại của khách / người dùng nội bộ
 * 4. rag_chat_messages   - Lịch sử tin nhắn, mảng trích dẫn nguồn BSON & phản hồi 👍/👎
 */
async function ensureRagCollections() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await connectMongo();
    await Promise.all([
      RagDocument.createIndexes().catch(() => {}),
      RagDocumentChunk.createIndexes().catch(() => {})
    ]);

    // Đảm bảo bản ghi cấu hình mặc định trong MongoDB (chatbot_configs)
    await ChatbotConfig.findOneAndUpdate(
      { key: 'default' },
      {
        $setOnInsert: {
          key: 'default',
          default_provider: (process.env.RAG_LLM_PROVIDER || 'auto').toLowerCase(),
          groq_model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
          gemini_model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
          gemini_fallback_model: process.env.GEMINI_FALLBACK_MODEL || 'gemini-flash-lite-latest',
          openai_model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          max_output_tokens: parseInt(process.env.RAG_MAX_OUTPUT_TOKENS, 10) || 650,
          cache_ttl_seconds: parseInt(process.env.RAG_CACHE_TTL_SECONDS, 10) || 300,
          cohere_max_per_min: parseInt(process.env.RAG_COHERE_MAX_PER_MIN, 10) || 8,
          cohere_max_per_day: parseInt(process.env.RAG_COHERE_MAX_PER_DAY, 10) || 30
        }
      },
      { upsert: true }
    );

    // Đảm bảo 4 tài liệu tri thức gốc của ĐH Nguyễn Trãi có hồ sơ trong MongoDB (rag_documents)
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

    const existing = await RagDocument.findOne({ doc_key: def.doc_key }).select('_id content').lean();
    const content = fs.readFileSync(fullPath, 'utf8');
    if (existing) {
      if (!existing.content) {
        await RagDocument.updateOne({ _id: existing._id }, { $set: { content } });
      }
      continue;
    }

    const stat = fs.statSync(fullPath);
    const sections = content
      .split(/\n(?=##\s+)/g)
      .map((s) => s.trim())
      .filter(Boolean);

    const doc = await RagDocument.create({
      doc_key: def.doc_key,
      title: def.title,
      content,
      file_name: def.file,
      file_path: fullPath,
      file_type: 'md',
      file_size: stat.size,
      category: def.category,
      access_scope: def.access_scope,
      source_type: 'seed',
      chunk_count: sections.length,
      char_count: content.length,
      is_active: true,
      status: 'indexed'
    });

    if (sections.length > 0) {
      await RagDocumentChunk.insertMany(
        sections.map((sectionText, i) => {
          const firstLine = sectionText.split('\n')[0].replace(/^#+\s*/, '').trim();
          return {
            document_id: doc._id,
            doc_key: def.doc_key,
            chunk_index: i,
            section_heading: firstLine.slice(0, 250) || def.title,
            content: sectionText,
            char_count: sectionText.length,
            vector_id: `${def.doc_key}_chunk_${i}`
          };
        })
      );
    }
  }
}

module.exports = {
  ensureRagCollections,
  // Giữ alias tương thích ngược với các điểm gọi hiện có
  ensureRagTables: ensureRagCollections
};
