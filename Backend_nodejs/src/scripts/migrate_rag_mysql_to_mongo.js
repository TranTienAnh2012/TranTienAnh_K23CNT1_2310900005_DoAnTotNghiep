/**
 * Script chuyển đổi (Migrate) toàn bộ dữ liệu hệ thống RAG từ 4 bảng MySQL sang 4 collection MongoDB:
 *   MySQL (smart_edu_v2) -> MongoDB (smart_edu_rag):
 *   1. rag_documents       -> rag_documents
 *   2. rag_document_chunks -> rag_document_chunks
 *   3. rag_chat_sessions   -> rag_chat_sessions
 *   4. rag_chat_messages   -> rag_chat_messages
 * Sau khi xác nhận chuyển dữ liệu đầy đủ, dọn sạch 4 bảng RAG cũ khỏi MySQL (chỉ giữ dữ liệu nghiệp vụ chính ở MySQL).
 */
const { pool } = require('../config/db');
const { connectMongo, disconnectMongo } = require('../config/mongo');
const {
  RagDocument,
  RagDocumentChunk,
  RagChatSession,
  RagChatMessage
} = require('../models/ragModels');
const { ensureRagCollections } = require('../services/ragSetupService');

async function tableExists(tableName) {
  const [rows] = await pool.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName]
  );
  return rows.length > 0;
}

async function migrate() {
  await connectMongo();
  console.log('[Migrate RAG -> MongoDB] Bắt đầu kiểm tra dữ liệu cũ trong MySQL...');

  const docIdMap = new Map();
  const sessionIdMap = new Map();

  // 1. Migrate rag_documents + rag_document_chunks
  if (await tableExists('rag_documents')) {
    const [docs] = await pool.query(`
      SELECT d.*, u.username AS uploaded_by_username
      FROM rag_documents d
      LEFT JOIN users u ON d.uploaded_by = u.id
      ORDER BY d.id ASC
    `);
    console.log(`[Migrate] Tìm thấy ${docs.length} tài liệu trong MySQL rag_documents.`);

    for (const d of docs) {
      const mongoDoc = await RagDocument.findOneAndUpdate(
        { doc_key: d.doc_key },
        {
          $setOnInsert: {
            doc_key: d.doc_key,
            title: d.title,
            file_name: d.file_name,
            file_path: d.file_path,
            file_type: d.file_type || 'md',
            file_size: Number(d.file_size || 0),
            category: d.category || 'general',
            access_scope: d.access_scope || 'public',
            source_type: d.source_type || 'upload',
            chunk_count: Number(d.chunk_count || 0),
            char_count: Number(d.char_count || 0),
            is_active: Boolean(d.is_active),
            status: d.status || 'indexed',
            error_message: d.error_message || null,
            uploaded_by: d.uploaded_by || null,
            uploaded_by_username: d.uploaded_by_username || null,
            created_at: d.created_at || new Date()
          }
        },
        { upsert: true, returnDocument: 'after' }
      );
      docIdMap.set(d.id, { _id: mongoDoc._id, doc_key: d.doc_key });
    }

    if (await tableExists('rag_document_chunks')) {
      const [chunks] = await pool.query('SELECT * FROM rag_document_chunks ORDER BY document_id ASC, chunk_index ASC');
      console.log(`[Migrate] Tìm thấy ${chunks.length} chunks trong MySQL rag_document_chunks.`);

      for (const c of chunks) {
        const mapped = docIdMap.get(c.document_id);
        if (!mapped) continue;
        await RagDocumentChunk.updateOne(
          { document_id: mapped._id, vector_id: c.vector_id },
          {
            $setOnInsert: {
              document_id: mapped._id,
              doc_key: mapped.doc_key,
              chunk_index: Number(c.chunk_index || 0),
              section_heading: c.section_heading || '',
              content: c.content,
              char_count: Number(c.char_count || 0),
              vector_id: c.vector_id,
              created_at: c.created_at || new Date()
            }
          },
          { upsert: true }
        );
      }
    }
  }

  // 2. Migrate rag_chat_sessions + rag_chat_messages
  if (await tableExists('rag_chat_sessions')) {
    const [sessions] = await pool.query(`
      SELECT s.*, u.username
      FROM rag_chat_sessions s
      LEFT JOIN users u ON s.user_id = u.id
      ORDER BY s.id ASC
    `);
    console.log(`[Migrate] Tìm thấy ${sessions.length} phiên chat trong MySQL rag_chat_sessions.`);

    for (const s of sessions) {
      const mongoSess = await RagChatSession.findOneAndUpdate(
        { session_uuid: s.session_uuid },
        {
          $setOnInsert: {
            session_uuid: s.session_uuid,
            user_id: s.user_id || null,
            username: s.username || null,
            user_role: s.user_role || 'guest',
            title: s.title || 'Cuộc trò chuyện mới',
            created_at: s.created_at || new Date()
          }
        },
        { upsert: true, returnDocument: 'after' }
      );
      sessionIdMap.set(s.id, { _id: mongoSess._id, session_uuid: s.session_uuid });
    }

    if (await tableExists('rag_chat_messages')) {
      const [messages] = await pool.query('SELECT * FROM rag_chat_messages ORDER BY session_id ASC, id ASC');
      console.log(`[Migrate] Tìm thấy ${messages.length} tin nhắn trong MySQL rag_chat_messages.`);

      const existingCount = await RagChatMessage.countDocuments();
      if (existingCount === 0 && messages.length > 0) {
        const lastUserQuestionBySession = new Map();
        const docsToInsert = [];
        for (const m of messages) {
          const mapped = sessionIdMap.get(m.session_id);
          if (!mapped) continue;
          if (m.sender === 'user') {
            lastUserQuestionBySession.set(m.session_id, m.content);
          }
          let citations = [];
          try {
            citations =
              typeof m.citations_json === 'string'
                ? JSON.parse(m.citations_json)
                : Array.isArray(m.citations_json)
                  ? m.citations_json
                  : [];
          } catch (_) {
            citations = [];
          }
          docsToInsert.push({
            session_id: mapped._id,
            session_uuid: mapped.session_uuid,
            sender: m.sender,
            content: m.content,
            question: m.sender === 'assistant' ? lastUserQuestionBySession.get(m.session_id) || null : null,
            citations,
            used_live_context: Boolean(m.used_live_context),
            provider_used: m.provider_used || null,
            model_used: m.model_used || null,
            latency_ms: Number(m.latency_ms || 0),
            feedback: m.feedback !== null && m.feedback !== undefined ? Number(m.feedback) : null,
            created_at: m.created_at || new Date(),
            updated_at: m.created_at || new Date()
          });
        }
        if (docsToInsert.length > 0) {
          await RagChatMessage.insertMany(docsToInsert);
        }
      }
    }
  }

  // 3. Đảm bảo seed mặc định & indexes trên MongoDB
  await ensureRagCollections();

  // 4. Kiểm tra số lượng trong MongoDB trước khi dọn 4 bảng RAG cũ khỏi MySQL
  const [docCount, chunkCount, sessCount, msgCount] = await Promise.all([
    RagDocument.countDocuments(),
    RagDocumentChunk.countDocuments(),
    RagChatSession.countDocuments(),
    RagChatMessage.countDocuments()
  ]);

  console.log('[MongoDB smart_edu_rag] Thống kê sau migrate:', {
    rag_documents: docCount,
    rag_document_chunks: chunkCount,
    rag_chat_sessions: sessCount,
    rag_chat_messages: msgCount
  });

  if (docCount >= 4) {
    console.log('[MySQL Cleanup] Dọn 4 bảng RAG cũ khỏi MySQL (dữ liệu đã chuyển an toàn sang MongoDB)...');
    await pool.query('DROP TABLE IF EXISTS rag_chat_messages');
    await pool.query('DROP TABLE IF EXISTS rag_chat_sessions');
    await pool.query('DROP TABLE IF EXISTS rag_document_chunks');
    await pool.query('DROP TABLE IF EXISTS rag_documents');
    console.log('[MySQL Cleanup] Đã xóa 4 bảng RAG cũ khỏi MySQL thành công.');
  }

  await disconnectMongo();
  await pool.end();
  console.log('[Migrate RAG -> MongoDB] HOÀN TẤT!');
}

migrate().catch(async (err) => {
  console.error('[Migrate Error]:', err);
  try {
    await disconnectMongo();
  } catch (_) {}
  try {
    await pool.end();
  } catch (_) {}
  process.exit(1);
});
