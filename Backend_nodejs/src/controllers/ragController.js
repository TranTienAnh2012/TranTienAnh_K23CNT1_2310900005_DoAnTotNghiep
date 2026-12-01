const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const { ensureRagTables } = require('../services/ragSetupService');
const ragProxy = require('../services/ragProxyService');
const {
  getAllowedScopesForRole,
  buildLiveContextForUser,
  buildMySqlCatalogDocuments
} = require('../services/ragLiveContextService');

function slugifyDocKey(title = 'doc') {
  const clean = String(title)
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  return `doc_${Date.now()}_${clean || 'tai_lieu'}`;
}

function getDisplayName(user) {
  if (!user) return null;
  if (user.studentProfile?.ho_ten) return user.studentProfile.ho_ten;
  if (user.teacherProfile?.ho_ten) return user.teacherProfile.ho_ten;
  if (user.facultyProfile?.ho_ten) return user.facultyProfile.ho_ten;
  return user.username || null;
}

const ROLE_SUGGESTIONS = {
  guest: [
    'Các phương thức xét tuyển Đại học Nguyễn Trãi 2026 gồm những gì?',
    'Trường có những Khoa và ngành đào tạo nào?',
    'Học phí theo tín chỉ và điều kiện nhận học bổng Xuất sắc?',
    'Làm sao để đăng ký tư vấn tuyển sinh trực tuyến?'
  ],
  student: [
    'Hôm nay và tuần này tôi có lịch học nào?',
    'Lịch thi sắp tới và số báo danh của tôi là gì?',
    'Tình hình công nợ học phí của tôi hiện tại ra sao?',
    'Quy định điểm danh Face AI + GPS đi muộn sau bao nhiêu phút?',
    'Điều kiện nhận học bổng khuyến khích và quy đổi điểm GPA?'
  ],
  teacher: [
    'Lịch giảng dạy từ hôm nay của tôi gồm những ca nào?',
    'Tôi được phân công coi thi những phòng nào sắp tới?',
    'Quy trình giảng viên mở ca điểm danh bằng khuôn mặt Face AI?'
  ],
  faculty_manager: [
    'Thống kê tổng quan sinh viên và cảnh báo học vụ của Khoa tôi?',
    'Quy định xét cảnh báo học vụ mức 1 và mức 2 của nhà trường?'
  ],
  admin: [
    'Thống kê tổng quan toàn hệ thống SmartEdu hôm nay?',
    'Quy chế đào tạo tín chỉ và điều kiện dự thi kết thúc học phần?',
    'Quy trình vận hành điểm danh Face AI + GPS và Check-in phòng thi?'
  ]
};

const ragController = {
  // 1. Gợi ý câu hỏi theo vai trò hiện tại
  async getSuggestions(req, res) {
    const role = req.user?.role || 'guest';
    return res.status(200).json({
      success: true,
      data: {
        role,
        user_name: getDisplayName(req.user),
        suggestions: ROLE_SUGGESTIONS[role] || ROLE_SUGGESTIONS.guest
      }
    });
  },

  // 2. Gửi câu hỏi Hybrid RAG Chat
  async chat(req, res) {
    try {
      await ensureRagTables();
      const { message, session_uuid: incomingUuid, top_k = 4 } = req.body || {};
      const question = String(message || '').trim();

      if (!question) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung câu hỏi.' });
      }
      if (question.length > 2500) {
        return res.status(400).json({ success: false, message: 'Câu hỏi quá dài (tối đa 2500 ký tự).' });
      }

      const role = req.user?.role || 'guest';
      const userId = req.user?.id || null;
      const userName = getDisplayName(req.user);
      const allowedScopes = getAllowedScopesForRole(role);

      // Tạo hoặc lấy phiên hội thoại
      let sessionRow = null;
      if (incomingUuid) {
        const [found] = await pool.execute(
          'SELECT id, session_uuid, user_id, user_role FROM rag_chat_sessions WHERE session_uuid = ?',
          [incomingUuid]
        );
        if (found.length > 0) {
          // Bảo vệ: người dùng đã đăng nhập chỉ tiếp tục phiên của chính mình (hoặc phiên guest)
          if (!found[0].user_id || found[0].user_id === userId) {
            sessionRow = found[0];
          }
        }
      }

      if (!sessionRow) {
        const newUuid = crypto.randomUUID();
        const title = question.length > 90 ? `${question.slice(0, 90)}...` : question;
        const [ins] = await pool.execute(
          'INSERT INTO rag_chat_sessions (session_uuid, user_id, user_role, title) VALUES (?, ?, ?, ?)',
          [newUuid, userId, role, title]
        );
        sessionRow = { id: ins.insertId, session_uuid: newUuid, user_id: userId, user_role: role };
      }

      // Lấy lịch sử 6 tin nhắn gần nhất để AI hiểu mạch hội thoại
      const [histRows] = await pool.execute(
        'SELECT sender AS role, content FROM rag_chat_messages WHERE session_id = ? ORDER BY id DESC LIMIT 6',
        [sessionRow.id]
      );
      const history = histRows.reverse();

      // Lưu câu hỏi của người dùng
      const [userMsgRes] = await pool.execute(
        'INSERT INTO rag_chat_messages (session_id, sender, content) VALUES (?, "user", ?)',
        [sessionRow.id, question]
      );

      // Lấy dữ liệu sống MySQL đúng quyền RBAC
      const liveContext = await buildLiveContextForUser(req.user, question);

      // Gọi sang microservice Rag_Chat_AI (:8001)
      let ragResult;
      try {
        ragResult = await ragProxy.chat({
          question,
          role,
          allowed_scopes: allowedScopes,
          user_name: userName,
          live_context: liveContext || null,
          history,
          top_k: Math.min(Math.max(parseInt(top_k, 10) || 4, 1), 8)
        });
      } catch (proxyErr) {
        console.warn('[ragController.chat Proxy Error]:', proxyErr.message);
        const fallbackMsg = liveContext
          ? `Hiện dịch vụ AI phân tích tài liệu (**Rag_Chat_AI**) đang tạm ngắt kết nối, tuy nhiên đây là dữ liệu trực tiếp từ hệ thống SmartEdu của bạn:\n\n${liveContext}`
          : 'Dịch vụ Trợ lý AI (**Rag_Chat_AI cổng 8001**) hiện chưa được khởi động. Vui lòng khởi chạy `start_all_services.bat` hoặc thử lại sau ít phút.';

        const [asstRes] = await pool.execute(
          `INSERT INTO rag_chat_messages (session_id, sender, content, citations_json, used_live_context, provider_used, model_used, latency_ms)
           VALUES (?, 'assistant', ?, ?, ?, 'offline-fallback', 'backend-only', 0)`,
          [sessionRow.id, fallbackMsg, JSON.stringify([]), Boolean(liveContext)]
        );
        return res.status(200).json({
          success: true,
          data: {
            session_uuid: sessionRow.session_uuid,
            user_message_id: userMsgRes.insertId,
            assistant_message_id: asstRes.insertId,
            answer: fallbackMsg,
            citations: [],
            used_live_context: Boolean(liveContext),
            provider_used: 'offline-fallback',
            model_used: 'backend-only',
            latency_ms: 0
          }
        });
      }

      const [asstRes] = await pool.execute(
        `INSERT INTO rag_chat_messages
          (session_id, sender, content, citations_json, used_live_context, provider_used, model_used, latency_ms)
         VALUES (?, 'assistant', ?, ?, ?, ?, ?, ?)`,
        [
          sessionRow.id,
          ragResult.answer,
          JSON.stringify(ragResult.citations || []),
          Boolean(ragResult.used_live_context),
          ragResult.provider_used || 'extractive',
          ragResult.model_used || '',
          ragResult.latency_ms || 0
        ]
      );
      await pool.execute('UPDATE rag_chat_sessions SET updated_at = NOW() WHERE id = ?', [sessionRow.id]);

      return res.status(200).json({
        success: true,
        data: {
          session_uuid: sessionRow.session_uuid,
          user_message_id: userMsgRes.insertId,
          assistant_message_id: asstRes.insertId,
          answer: ragResult.answer,
          citations: ragResult.citations || [],
          used_live_context: Boolean(ragResult.used_live_context),
          provider_used: ragResult.provider_used,
          model_used: ragResult.model_used,
          latency_ms: ragResult.latency_ms || 0
        }
      });
    } catch (error) {
      console.error('[ragController.chat Error]:', error);
      return res.status(500).json({ success: false, message: 'Lỗi xử lý Trợ lý AI: ' + error.message });
    }
  },

  // 3. Lịch sử phiên chat của người dùng
  async getSessions(req, res) {
    try {
      await ensureRagTables();
      if (!req.user?.id) {
        return res.status(200).json({ success: true, data: [] });
      }
      const [rows] = await pool.execute(
        `SELECT s.id, s.session_uuid, s.title, s.user_role, s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM rag_chat_messages m WHERE m.session_id = s.id) AS message_count
         FROM rag_chat_sessions s
         WHERE s.user_id = ?
         ORDER BY s.updated_at DESC
         LIMIT 20`,
        [req.user.id]
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 4. Chi tiết tin nhắn 1 phiên chat
  async getSessionMessages(req, res) {
    try {
      await ensureRagTables();
      const { sessionUuid } = req.params;
      const [sessions] = await pool.execute(
        'SELECT id, session_uuid, user_id, title FROM rag_chat_sessions WHERE session_uuid = ?',
        [sessionUuid]
      );
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy phiên hội thoại.' });
      }
      const sess = sessions[0];
      if (sess.user_id && req.user?.role !== 'admin' && sess.user_id !== req.user?.id) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền xem phiên hội thoại này.' });
      }

      const [messages] = await pool.execute(
        `SELECT id, sender, content, citations_json, used_live_context, provider_used, model_used, latency_ms, feedback, created_at
         FROM rag_chat_messages
         WHERE session_id = ?
         ORDER BY id ASC`,
        [sess.id]
      );

      const formatted = messages.map((m) => {
        let citations = [];
        try {
          citations = typeof m.citations_json === 'string' ? JSON.parse(m.citations_json) : (m.citations_json || []);
        } catch (_) {}
        return { ...m, citations };
      });

      return res.status(200).json({
        success: true,
        data: { session: sess, messages: formatted }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 5. Gửi đánh giá 👍 / 👎 cho câu trả lời AI
  async submitFeedback(req, res) {
    try {
      await ensureRagTables();
      const { messageId } = req.params;
      const value = Number(req.body?.feedback);
      if (![1, -1].includes(value)) {
        return res.status(400).json({ success: false, message: 'Giá trị phản hồi phải là 1 (Hữu ích) hoặc -1 (Chưa đạt).' });
      }

      await pool.execute(
        'UPDATE rag_chat_messages SET feedback = ? WHERE id = ? AND sender = "assistant"',
        [value, messageId]
      );
      return res.status(200).json({ success: true, message: 'Đã ghi nhận đánh giá của bạn!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // =========================================================================
  // ADMIN KNOWLEDGE BASE MANAGEMENT (/api/rag/admin/*)
  // =========================================================================

  // 6. Tổng quan trạng thái RAG + KPIs
  async adminOverview(req, res) {
    try {
      await ensureRagTables();
      const health = await ragProxy.getHealth();
      let aiStats = null;
      if (health.online) {
        try {
          aiStats = await ragProxy.getStats();
        } catch (_) {}
      }

      const [[docStats]] = await pool.query(`
        SELECT
          COUNT(*) AS total_documents,
          SUM(CASE WHEN is_active = TRUE AND status = 'indexed' THEN 1 ELSE 0 END) AS active_documents,
          COALESCE(SUM(CASE WHEN is_active = TRUE THEN chunk_count ELSE 0 END), 0) AS total_db_chunks
        FROM rag_documents
      `);
      const [[chatStats]] = await pool.query(`
        SELECT
          COUNT(*) AS total_answers,
          SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS answers_today,
          SUM(CASE WHEN feedback = 1 THEN 1 ELSE 0 END) AS positive_feedback,
          SUM(CASE WHEN feedback = -1 THEN 1 ELSE 0 END) AS negative_feedback,
          ROUND(AVG(NULLIF(latency_ms, 0))) AS avg_latency_ms
        FROM rag_chat_messages
        WHERE sender = 'assistant'
      `);

      const totalRated = Number(chatStats.positive_feedback || 0) + Number(chatStats.negative_feedback || 0);
      const satisfactionRate =
        totalRated > 0 ? Math.round((Number(chatStats.positive_feedback || 0) / totalRated) * 100) : 100;

      return res.status(200).json({
        success: true,
        data: {
          service: health,
          vector_stats: aiStats,
          summary: {
            total_documents: Number(docStats.total_documents || 0),
            active_documents: Number(docStats.active_documents || 0),
            total_db_chunks: Number(docStats.total_db_chunks || 0),
            total_vector_chunks: aiStats?.total_chunks ?? 0,
            total_answers: Number(chatStats.total_answers || 0),
            answers_today: Number(chatStats.answers_today || 0),
            positive_feedback: Number(chatStats.positive_feedback || 0),
            negative_feedback: Number(chatStats.negative_feedback || 0),
            satisfaction_rate: satisfactionRate,
            avg_latency_ms: Number(chatStats.avg_latency_ms || 0)
          }
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 7. Danh sách tài liệu đã nạp (từ bảng rag_documents)
  async adminListDocuments(req, res) {
    try {
      await ensureRagTables();
      const [rows] = await pool.query(`
        SELECT d.*, u.username AS uploaded_by_username
        FROM rag_documents d
        LEFT JOIN users u ON d.uploaded_by = u.id
        ORDER BY d.updated_at DESC, d.id DESC
      `);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 8. Xem chi tiết toàn bộ chunks của 1 tài liệu (từ bảng rag_document_chunks)
  async adminGetDocumentChunks(req, res) {
    try {
      await ensureRagTables();
      const { id } = req.params;
      const [docs] = await pool.execute('SELECT * FROM rag_documents WHERE id = ?', [id]);
      if (docs.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }
      const [chunks] = await pool.execute(
        `SELECT id, chunk_index, section_heading, content, char_count, vector_id, created_at
         FROM rag_document_chunks
         WHERE document_id = ?
         ORDER BY chunk_index ASC`,
        [id]
      );
      return res.status(200).json({
        success: true,
        data: { document: docs[0], chunks }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 9. Upload tài liệu PDF/DOCX/TXT/MD -> lưu MySQL (rag_documents + rag_document_chunks) & đánh chỉ mục ChromaDB
  async adminUploadDocument(req, res) {
    try {
      await ensureRagTables();
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn tệp tài liệu (.pdf, .docx, .md, .txt).' });
      }

      const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      const title = String(req.body?.title || path.parse(originalName).name).trim();
      const category = String(req.body?.category || 'general').trim();
      const accessScope = String(req.body?.access_scope || 'public').trim();
      const ext = path.extname(originalName).toLowerCase().replace('.', '') || 'txt';
      const docKey = slugifyDocKey(title);

      // Tạo bản ghi tài liệu ở trạng thái 'processing'
      const [ins] = await pool.execute(
        `INSERT INTO rag_documents
          (doc_key, title, file_name, file_path, file_type, file_size, category, access_scope, source_type, status, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upload', 'processing', ?)`,
        [docKey, title, originalName, req.file.path, ext, req.file.size || 0, category, accessScope, req.user?.id || null]
      );
      const docId = ins.insertId;

      try {
        const ingestRes = await ragProxy.ingestFile(req.file.path, originalName, {
          doc_key: docKey,
          title,
          category,
          access_scope: accessScope,
          source_type: 'upload'
        });

        const chunks = ingestRes.chunks || [];
        for (const c of chunks) {
          await pool.execute(
            `INSERT INTO rag_document_chunks (document_id, chunk_index, section_heading, content, char_count, vector_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [docId, c.chunk_index, c.section_heading || title, c.content, c.char_count || c.content.length, c.vector_id]
          );
        }

        await pool.execute(
          `UPDATE rag_documents
           SET status = 'indexed', chunk_count = ?, char_count = ?, error_message = NULL
           WHERE id = ?`,
          [ingestRes.chunk_count || chunks.length, ingestRes.char_count || 0, docId]
        );

        return res.status(201).json({
          success: true,
          message: `Đã nạp tài liệu "${title}" thành công (${chunks.length} đoạn tri thức đã lưu vào MySQL & ChromaDB)!`,
          data: {
            id: docId,
            doc_key: docKey,
            title,
            chunk_count: chunks.length,
            char_count: ingestRes.char_count || 0
          }
        });
      } catch (err) {
        const errMsg = err.response?.data?.detail || err.message;
        await pool.execute(
          `UPDATE rag_documents SET status = 'failed', error_message = ? WHERE id = ?`,
          [String(errMsg).slice(0, 500), docId]
        );
        return res.status(502).json({
          success: false,
          message: `Lưu file thành công nhưng nạp vào Rag_Chat_AI thất bại: ${errMsg}`
        });
      }
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 10. Bật / Tắt trạng thái sử dụng tài liệu (đồng bộ ngay với ChromaDB)
  async adminToggleDocument(req, res) {
    try {
      await ensureRagTables();
      const { id } = req.params;
      const [docs] = await pool.execute('SELECT * FROM rag_documents WHERE id = ?', [id]);
      if (docs.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }
      const doc = docs[0];
      const nextActive = !doc.is_active;

      if (!nextActive) {
        await ragProxy.deleteDocument(doc.doc_key);
      } else {
        const [chunks] = await pool.execute(
          'SELECT chunk_index, section_heading, content, vector_id FROM rag_document_chunks WHERE document_id = ? ORDER BY chunk_index ASC',
          [doc.id]
        );
        if (chunks.length > 0) {
          await ragProxy.reindex(
            chunks.map((c) => ({
              doc_key: doc.doc_key,
              title: doc.title,
              category: doc.category,
              access_scope: doc.access_scope,
              source_type: doc.source_type,
              chunk_index: c.chunk_index,
              section_heading: c.section_heading || doc.title,
              content: c.content,
              vector_id: c.vector_id
            })),
            false
          );
        }
      }

      await pool.execute('UPDATE rag_documents SET is_active = ? WHERE id = ?', [nextActive, id]);
      return res.status(200).json({
        success: true,
        message: nextActive ? `Đã kích hoạt lại tài liệu "${doc.title}" trong AI.` : `Đã tạm ẩn tài liệu "${doc.title}" khỏi kho tìm kiếm AI.`,
        data: { is_active: nextActive }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 11. Đồng bộ dữ liệu học thuật thực từ MySQL (Khoa, Ngành, Môn học, Biểu phí) -> MySQL RAG + ChromaDB
  async adminSyncMySqlCatalog(req, res) {
    try {
      await ensureRagTables();
      const catalogDocs = await buildMySqlCatalogDocuments();
      if (catalogDocs.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'Không có dữ liệu danh mục mới trong MySQL để đồng bộ.',
          data: { synced_docs: 0, total_chunks: 0 }
        });
      }

      let totalChunks = 0;
      for (const item of catalogDocs) {
        const ingestRes = await ragProxy.ingestText({
          doc_key: item.doc_key,
          title: item.title,
          content: item.content,
          category: item.category,
          access_scope: item.access_scope,
          source_type: 'mysql_sync'
        });

        const [existing] = await pool.execute('SELECT id FROM rag_documents WHERE doc_key = ?', [item.doc_key]);
        let docId;
        if (existing.length > 0) {
          docId = existing[0].id;
          await pool.execute(
            `UPDATE rag_documents
             SET title = ?, category = ?, access_scope = ?, chunk_count = ?, char_count = ?, is_active = TRUE, status = 'indexed', error_message = NULL
             WHERE id = ?`,
            [item.title, item.category, item.access_scope, ingestRes.chunk_count, ingestRes.char_count, docId]
          );
          await pool.execute('DELETE FROM rag_document_chunks WHERE document_id = ?', [docId]);
        } else {
          const [ins] = await pool.execute(
            `INSERT INTO rag_documents
              (doc_key, title, file_name, file_type, category, access_scope, source_type, chunk_count, char_count, is_active, status, uploaded_by)
             VALUES (?, ?, ?, 'mysql_sync', ?, ?, 'mysql_sync', ?, ?, TRUE, 'indexed', ?)`,
            [item.doc_key, item.title, `${item.doc_key}.md`, item.category, item.access_scope, ingestRes.chunk_count, ingestRes.char_count, req.user?.id || null]
          );
          docId = ins.insertId;
        }

        for (const c of ingestRes.chunks || []) {
          await pool.execute(
            `INSERT INTO rag_document_chunks (document_id, chunk_index, section_heading, content, char_count, vector_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [docId, c.chunk_index, c.section_heading || item.title, c.content, c.char_count || c.content.length, c.vector_id]
          );
        }
        totalChunks += ingestRes.chunk_count || 0;
      }

      return res.status(200).json({
        success: true,
        message: `Đã đồng bộ thành công ${catalogDocs.length} bộ dữ liệu từ MySQL (${totalChunks} đoạn vector)!`,
        data: { synced_docs: catalogDocs.length, total_chunks: totalChunks }
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi đồng bộ MySQL sang Rag_Chat_AI: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 12. Dựng lại toàn bộ kho Vector ChromaDB từ bảng rag_document_chunks trong MySQL
  async adminReindexFromDb(req, res) {
    try {
      await ensureRagTables();
      const [rows] = await pool.query(`
        SELECT d.doc_key, d.title, d.category, d.access_scope, d.source_type,
               c.chunk_index, c.section_heading, c.content, c.vector_id
        FROM rag_document_chunks c
        JOIN rag_documents d ON c.document_id = d.id
        WHERE d.is_active = TRUE AND d.status = 'indexed'
        ORDER BY d.id ASC, c.chunk_index ASC
      `);

      const reindexRes = await ragProxy.reindex(rows, true);
      return res.status(200).json({
        success: true,
        message: `Đã dựng lại toàn bộ ${reindexRes.total_indexed_chunks} vector chunks trong ChromaDB từ MySQL!`,
        data: reindexRes
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi Re-index ChromaDB: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 13. Xóa tài liệu khỏi cả ChromaDB, MySQL (cascade chunks) và đĩa cứng
  async adminDeleteDocument(req, res) {
    try {
      await ensureRagTables();
      const { id } = req.params;
      const [docs] = await pool.execute('SELECT * FROM rag_documents WHERE id = ?', [id]);
      if (docs.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }
      const doc = docs[0];

      try {
        await ragProxy.deleteDocument(doc.doc_key);
      } catch (err) {
        console.warn('[adminDeleteDocument Chroma Warning]:', err.message);
      }

      if (doc.source_type === 'upload' && doc.file_path && fs.existsSync(doc.file_path)) {
        try {
          fs.unlinkSync(doc.file_path);
        } catch (_) {}
      }

      await pool.execute('DELETE FROM rag_documents WHERE id = ?', [id]);
      return res.status(200).json({
        success: true,
        message: `Đã xóa tài liệu "${doc.title}" khỏi MySQL và ChromaDB.`
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 14. Trạm Test thử tìm kiếm chunks RAG theo vai trò giả lập
  async adminSearchPreview(req, res) {
    try {
      const { query, simulate_role = 'guest', top_k = 5 } = req.body || {};
      if (!query || !String(query).trim()) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập câu hỏi cần kiểm thử.' });
      }
      const allowedScopes = getAllowedScopesForRole(simulate_role);
      const data = await ragProxy.searchPreview({
        query: String(query).trim(),
        allowed_scopes: allowedScopes,
        top_k: Number(top_k) || 5
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi kiểm thử tìm kiếm RAG: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 15. Lịch sử hỏi đáp & phản hồi toàn hệ thống
  async adminGetLogs(req, res) {
    try {
      await ensureRagTables();
      const { role = 'all', feedback = 'all', limit = 50 } = req.query;
      let sql = `
        SELECT
          m.id, m.content AS answer, m.citations_json, m.used_live_context,
          m.provider_used, m.model_used, m.latency_ms, m.feedback, m.created_at,
          s.session_uuid, s.user_role, s.title AS session_title,
          u.username,
          (SELECT um.content FROM rag_chat_messages um
           WHERE um.session_id = m.session_id AND um.sender = 'user' AND um.id < m.id
           ORDER BY um.id DESC LIMIT 1) AS question
        FROM rag_chat_messages m
        JOIN rag_chat_sessions s ON m.session_id = s.id
        LEFT JOIN users u ON s.user_id = u.id
        WHERE m.sender = 'assistant'
      `;
      const params = [];
      if (role && role !== 'all') {
        sql += ' AND s.user_role = ?';
        params.push(role);
      }
      if (feedback === '1' || feedback === '-1') {
        sql += ' AND m.feedback = ?';
        params.push(Number(feedback));
      }
      sql += ` ORDER BY m.id DESC LIMIT ${Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200)}`;

      const [rows] = await pool.execute(sql, params);
      const formatted = rows.map((r) => {
        let citations = [];
        try {
          citations = typeof r.citations_json === 'string' ? JSON.parse(r.citations_json) : (r.citations_json || []);
        } catch (_) {}
        return { ...r, citations };
      });
      return res.status(200).json({ success: true, data: formatted });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = ragController;
