const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { getMongoStatus } = require('../config/mongo');
const {
  RagDocument,
  RagDocumentChunk,
  RagChatSession,
  RagChatMessage,
  ChatbotConfig
} = require('../models/ragModels');
const { ensureRagCollections } = require('../services/ragSetupService');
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

function serializeDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    ...plain,
    id: String(plain._id)
  };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ''));
}

/**
 * Bảo mật trích dẫn nguồn trước khi trả về cho giao diện người dùng:
 * - CHỈ giữ lại các nguồn tài liệu có trạng thái công khai (`access_scope === 'public'`)
 *   và KHÔNG phải nguồn đồng bộ nội bộ từ CSDL (`source_type !== 'mysql_sync'`).
 * - Gỡ bỏ các trường kỹ thuật nội bộ (`vector_id`, `doc_key`, `access_scope`, `source_type`,
 *   `semantic_score`, `lexical_score`) để tránh lộ kiến trúc và chống khai thác/trinh sát.
 */
function sanitizeCitationsForClient(citations = []) {
  if (!Array.isArray(citations)) return [];
  return citations
    .filter((c) => {
      if (!c) return false;
      const scope = String(c.access_scope || '').toLowerCase();
      const sourceType = String(c.source_type || 'upload').toLowerCase();
      return scope === 'public' && sourceType !== 'mysql_sync';
    })
    .map((c) => ({
      title: c.title || 'Tài liệu công khai NTU',
      section_heading: c.section_heading || '',
      snippet: c.snippet || '',
      score: typeof c.score === 'number' ? c.score : 0
    }));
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

  // 2. Gửi câu hỏi Hybrid RAG Chat (Lưu phiên & tin nhắn vào MongoDB, tra dữ liệu sống từ MySQL)
  async chat(req, res) {
    try {
      await ensureRagCollections();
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
      const username = req.user?.username || null;
      const userName = getDisplayName(req.user);
      const allowedScopes = getAllowedScopesForRole(role);

      // Tạo hoặc lấy phiên hội thoại từ MongoDB (rag_chat_sessions)
      let sessionDoc = null;
      if (incomingUuid) {
        const found = await RagChatSession.findOne({ session_uuid: String(incomingUuid) });
        if (found && (!found.user_id || found.user_id === userId)) {
          sessionDoc = found;
        }
      }

      if (!sessionDoc) {
        const newUuid = crypto.randomUUID();
        const title = question.length > 90 ? `${question.slice(0, 90)}...` : question;
        sessionDoc = await RagChatSession.create({
          session_uuid: newUuid,
          user_id: userId,
          username,
          user_role: role,
          title
        });
      }

      // Lấy lịch sử 6 tin nhắn gần nhất từ MongoDB (bỏ qua tin nhắn báo lỗi offline tạm thời)
      const histRows = await RagChatMessage.find({
        session_id: sessionDoc._id,
        provider_used: { $ne: 'offline-fallback' }
      })
        .sort({ created_at: -1 })
        .limit(6)
        .select('sender content')
        .lean();

      const history = histRows.reverse().map((row) => ({
        role: row.sender,
        content: row.content
      }));

      // Lưu câu hỏi của người dùng vào MongoDB (rag_chat_messages)
      const userMsgDoc = await RagChatMessage.create({
        session_id: sessionDoc._id,
        session_uuid: sessionDoc.session_uuid,
        sender: 'user',
        content: question
      });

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
        const errCode = proxyErr?.code || '';
        const httpStatus = proxyErr?.response?.status;
        const isTimeout = errCode === 'ECONNABORTED' || String(proxyErr?.message || '').toLowerCase().includes('timeout');
        const isOffline = errCode === 'ECONNREFUSED' || errCode === 'ENOTFOUND' || errCode === 'ECONNRESET';
        console.warn('[ragController.chat Proxy Error]:', errCode || httpStatus, proxyErr.message);

        let fallbackMsg;
        if (liveContext) {
          fallbackMsg = `Dưới đây là thông tin tra cứu từ hệ thống SmartEdu:\n\n${liveContext}`;
        } else if (isTimeout) {
          fallbackMsg =
            'Trợ lý AI đang xử lý hơi chậm. Bạn vui lòng gửi lại câu hỏi sau ít giây nhé.';
        } else if (httpStatus || isOffline) {
          fallbackMsg =
            'Trợ lý AI hiện đang tạm bận. Bạn vui lòng thử lại sau ít phút nhé.';
        } else {
          fallbackMsg =
            'Hiện không thể xử lý yêu cầu của bạn. Vui lòng thử lại sau ít phút.';
        }

        const asstDoc = await RagChatMessage.create({
          session_id: sessionDoc._id,
          session_uuid: sessionDoc.session_uuid,
          sender: 'assistant',
          question,
          content: fallbackMsg,
          citations: [],
          used_live_context: Boolean(liveContext),
          provider_used: 'offline-fallback',
          model_used: 'backend-only',
          latency_ms: 0
        });

        return res.status(200).json({
          success: true,
          data: {
            session_uuid: sessionDoc.session_uuid,
            user_message_id: String(userMsgDoc._id),
            assistant_message_id: String(asstDoc._id),
            answer: fallbackMsg,
            citations: []
          }
        });
      }

      const rawCitations = Array.isArray(ragResult.citations) ? ragResult.citations : [];
      const publicCitations = sanitizeCitationsForClient(rawCitations);

      // Lưu đầy đủ rawCitations + metadata vào MongoDB để Admin kiểm toán trong /admin/rag-ai
      const asstDoc = await RagChatMessage.create({
        session_id: sessionDoc._id,
        session_uuid: sessionDoc.session_uuid,
        sender: 'assistant',
        question,
        content: ragResult.answer,
        citations: rawCitations,
        used_live_context: Boolean(ragResult.used_live_context),
        provider_used: ragResult.provider_used || 'extractive',
        model_used: ragResult.model_used || '',
        latency_ms: ragResult.latency_ms || 0
      });

      await RagChatSession.updateOne({ _id: sessionDoc._id }, { $set: { updated_at: new Date() } });

      // Chỉ trả ra nguồn tài liệu công khai (không lộ tên CSDL, nguồn nội bộ, LLM provider/model)
      return res.status(200).json({
        success: true,
        data: {
          session_uuid: sessionDoc.session_uuid,
          user_message_id: String(userMsgDoc._id),
          assistant_message_id: String(asstDoc._id),
          answer: ragResult.answer,
          citations: publicCitations
        }
      });
    } catch (error) {
      console.error('[ragController.chat Error]:', error);
      return res.status(500).json({ success: false, message: 'Lỗi xử lý Trợ lý AI: ' + error.message });
    }
  },

  // 3. Lịch sử phiên chat của người dùng (MongoDB)
  async getSessions(req, res) {
    try {
      await ensureRagCollections();
      if (!req.user?.id) {
        return res.status(200).json({ success: true, data: [] });
      }
      const sessions = await RagChatSession.find({ user_id: req.user.id })
        .sort({ updated_at: -1 })
        .limit(20)
        .lean();

      const sessionIds = sessions.map((s) => s._id);
      const counts = await RagChatMessage.aggregate([
        { $match: { session_id: { $in: sessionIds } } },
        { $group: { _id: '$session_id', count: { $sum: 1 } } }
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

      const rows = sessions.map((s) => ({
        ...serializeDoc(s),
        message_count: countMap.get(String(s._id)) || 0
      }));
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 4. Chi tiết tin nhắn 1 phiên chat (MongoDB)
  async getSessionMessages(req, res) {
    try {
      await ensureRagCollections();
      const { sessionUuid } = req.params;
      const sess = await RagChatSession.findOne({ session_uuid: sessionUuid }).lean();
      if (!sess) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy phiên hội thoại.' });
      }
      if (sess.user_id && req.user?.role !== 'admin' && sess.user_id !== req.user?.id) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền xem phiên hội thoại này.' });
      }

      const messages = await RagChatMessage.find({ session_id: sess._id })
        .sort({ created_at: 1 })
        .lean();

      const formatted = messages.map((m) => ({
        id: String(m._id),
        sender: m.sender,
        content: m.content,
        citations: sanitizeCitationsForClient(m.citations),
        feedback: m.feedback ?? null,
        created_at: m.created_at
      }));

      return res.status(200).json({
        success: true,
        data: { session: serializeDoc(sess), messages: formatted }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 5. Gửi đánh giá 👍 / 👎 cho câu trả lời AI (MongoDB)
  async submitFeedback(req, res) {
    try {
      await ensureRagCollections();
      const { messageId } = req.params;
      const value = Number(req.body?.feedback);
      if (![1, -1].includes(value)) {
        return res.status(400).json({ success: false, message: 'Giá trị phản hồi phải là 1 (Hữu ích) hoặc -1 (Chưa đạt).' });
      }
      if (!isValidObjectId(messageId)) {
        return res.status(400).json({ success: false, message: 'Mã tin nhắn không hợp lệ.' });
      }

      await RagChatMessage.updateOne(
        { _id: messageId, sender: 'assistant' },
        { $set: { feedback: value } }
      );
      return res.status(200).json({ success: true, message: 'Đã ghi nhận đánh giá của bạn!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // =========================================================================
  // ADMIN KNOWLEDGE BASE MANAGEMENT (/api/rag/admin/*) - MongoDB + ChromaDB
  // =========================================================================

  // 6. Tổng quan trạng thái RAG + MongoDB + KPIs
  async adminOverview(req, res) {
    try {
      await ensureRagCollections();
      const health = await ragProxy.getHealth();
      let aiStats = null;
      if (health.online) {
        try {
          aiStats = await ragProxy.getStats();
        } catch (_) {}
      }

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [docAgg, chatAgg] = await Promise.all([
        RagDocument.aggregate([
          {
            $group: {
              _id: null,
              total_documents: { $sum: 1 },
              active_documents: {
                $sum: {
                  $cond: [
                    { $and: [{ $eq: ['$is_active', true] }, { $eq: ['$status', 'indexed'] }] },
                    1,
                    0
                  ]
                }
              },
              total_db_chunks: {
                $sum: { $cond: [{ $eq: ['$is_active', true] }, '$chunk_count', 0] }
              }
            }
          }
        ]),
        RagChatMessage.aggregate([
          { $match: { sender: 'assistant' } },
          {
            $group: {
              _id: null,
              total_answers: { $sum: 1 },
              answers_today: {
                $sum: { $cond: [{ $gte: ['$created_at', todayStart] }, 1, 0] }
              },
              positive_feedback: {
                $sum: { $cond: [{ $eq: ['$feedback', 1] }, 1, 0] }
              },
              negative_feedback: {
                $sum: { $cond: [{ $eq: ['$feedback', -1] }, 1, 0] }
              },
              total_latency: {
                $sum: { $cond: [{ $gt: ['$latency_ms', 0] }, '$latency_ms', 0] }
              },
              latency_count: {
                $sum: { $cond: [{ $gt: ['$latency_ms', 0] }, 1, 0] }
              }
            }
          }
        ])
      ]);

      const docStats = docAgg[0] || {};
      const chatStats = chatAgg[0] || {};
      const positive = Number(chatStats.positive_feedback || 0);
      const negative = Number(chatStats.negative_feedback || 0);
      const totalRated = positive + negative;
      const satisfactionRate = totalRated > 0 ? Math.round((positive / totalRated) * 100) : 100;
      const avgLatency =
        chatStats.latency_count > 0 ? Math.round(chatStats.total_latency / chatStats.latency_count) : 0;

      return res.status(200).json({
        success: true,
        data: {
          database: getMongoStatus(),
          service: health,
          vector_stats: aiStats,
          summary: {
            total_documents: Number(docStats.total_documents || 0),
            active_documents: Number(docStats.active_documents || 0),
            total_db_chunks: Number(docStats.total_db_chunks || 0),
            total_vector_chunks: aiStats?.total_chunks ?? 0,
            total_answers: Number(chatStats.total_answers || 0),
            answers_today: Number(chatStats.answers_today || 0),
            positive_feedback: positive,
            negative_feedback: negative,
            satisfaction_rate: satisfactionRate,
            avg_latency_ms: avgLatency
          }
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 7. Danh sách tài liệu đã nạp (từ collection rag_documents trong MongoDB)
  async adminListDocuments(req, res) {
    try {
      await ensureRagCollections();
      const rows = await RagDocument.find({}).sort({ updated_at: -1, created_at: -1 }).lean();
      return res.status(200).json({ success: true, data: rows.map(serializeDoc) });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 8. Xem chi tiết toàn bộ chunks của 1 tài liệu (từ collection rag_document_chunks trong MongoDB)
  async adminGetDocumentChunks(req, res) {
    try {
      await ensureRagCollections();
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const doc = await RagDocument.findById(id).lean();
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const chunks = await RagDocumentChunk.find({ document_id: doc._id })
        .sort({ chunk_index: 1 })
        .select('chunk_index section_heading content char_count vector_id created_at')
        .lean();

      return res.status(200).json({
        success: true,
        data: { document: serializeDoc(doc), chunks: chunks.map(serializeDoc) }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 9. Upload tài liệu PDF/DOCX/TXT/MD -> lưu MongoDB (rag_documents + rag_document_chunks) & đánh chỉ mục ChromaDB
  async adminUploadDocument(req, res) {
    try {
      await ensureRagCollections();
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn tệp tài liệu (.pdf, .docx, .md, .txt).' });
      }

      const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      const title = String(req.body?.title || path.parse(originalName).name).trim();
      const category = String(req.body?.category || 'general').trim();
      const accessScope = String(req.body?.access_scope || 'public').trim();
      const ext = path.extname(originalName).toLowerCase().replace('.', '') || 'txt';
      const docKey = slugifyDocKey(title);

      // Tạo bản ghi tài liệu ở trạng thái 'processing' trong MongoDB
      const doc = await RagDocument.create({
        doc_key: docKey,
        title,
        file_name: originalName,
        file_path: req.file.path,
        file_type: ext,
        file_size: req.file.size || 0,
        category,
        access_scope: accessScope,
        source_type: 'upload',
        status: 'processing',
        uploaded_by: req.user?.id || null,
        uploaded_by_username: req.user?.username || null
      });

      try {
        const ingestRes = await ragProxy.ingestFile(req.file.path, originalName, {
          doc_key: docKey,
          title,
          category,
          access_scope: accessScope,
          source_type: 'upload'
        });

        const chunks = ingestRes.chunks || [];
        if (chunks.length > 0) {
          await RagDocumentChunk.insertMany(
            chunks.map((c) => ({
              document_id: doc._id,
              doc_key: docKey,
              chunk_index: c.chunk_index,
              section_heading: c.section_heading || title,
              content: c.content,
              char_count: c.char_count || c.content.length,
              vector_id: c.vector_id
            }))
          );
        }

        await RagDocument.updateOne(
          { _id: doc._id },
          {
            $set: {
              content: ingestRes.extracted_text || chunks.map((c) => c.content).join('\n\n'),
              status: 'indexed',
              chunk_count: ingestRes.chunk_count || chunks.length,
              char_count: ingestRes.char_count || 0,
              error_message: null
            }
          }
        );

        return res.status(201).json({
          success: true,
          message: `Đã nạp tài liệu "${title}" thành công (${chunks.length} đoạn tri thức đã lưu vào MongoDB & ChromaDB)!`,
          data: {
            id: String(doc._id),
            doc_key: docKey,
            title,
            chunk_count: chunks.length,
            char_count: ingestRes.char_count || 0
          }
        });
      } catch (err) {
        const errMsg = err.response?.data?.detail || err.message;
        await RagDocument.updateOne(
          { _id: doc._id },
          { $set: { status: 'failed', error_message: String(errMsg).slice(0, 500) } }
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

  // 10. Bật / Tắt trạng thái sử dụng tài liệu (đồng bộ giữa MongoDB & ChromaDB)
  async adminToggleDocument(req, res) {
    try {
      await ensureRagCollections();
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const doc = await RagDocument.findById(id).lean();
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }
      const nextActive = !doc.is_active;

      if (!nextActive) {
        await ragProxy.deleteDocument(doc.doc_key);
      } else {
        const chunks = await RagDocumentChunk.find({ document_id: doc._id })
          .sort({ chunk_index: 1 })
          .lean();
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

      await RagDocument.updateOne({ _id: doc._id }, { $set: { is_active: nextActive } });
      return res.status(200).json({
        success: true,
        message: nextActive
          ? `Đã kích hoạt lại tài liệu "${doc.title}" trong AI.`
          : `Đã tạm ẩn tài liệu "${doc.title}" khỏi kho tìm kiếm AI.`,
        data: { is_active: nextActive }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 11. Đồng bộ dữ liệu học thuật thực từ MySQL (Khoa, Ngành, Môn học, Biểu phí) -> MongoDB RAG + ChromaDB
  async adminSyncMySqlCatalog(req, res) {
    try {
      await ensureRagCollections();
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

        const doc = await RagDocument.findOneAndUpdate(
          { doc_key: item.doc_key },
          {
            $set: {
              title: item.title,
              content: item.content,
              file_name: `${item.doc_key}.md`,
              file_type: 'mysql_sync',
              category: item.category,
              access_scope: item.access_scope,
              source_type: 'mysql_sync',
              chunk_count: ingestRes.chunk_count,
              char_count: ingestRes.char_count,
              is_active: true,
              status: 'indexed',
              error_message: null,
              uploaded_by: req.user?.id || null,
              uploaded_by_username: req.user?.username || null
            }
          },
          { upsert: true, returnDocument: 'after' }
        );

        await RagDocumentChunk.deleteMany({ document_id: doc._id });
        const chunks = ingestRes.chunks || [];
        if (chunks.length > 0) {
          await RagDocumentChunk.insertMany(
            chunks.map((c) => ({
              document_id: doc._id,
              doc_key: item.doc_key,
              chunk_index: c.chunk_index,
              section_heading: c.section_heading || item.title,
              content: c.content,
              char_count: c.char_count || c.content.length,
              vector_id: c.vector_id
            }))
          );
        }
        totalChunks += ingestRes.chunk_count || 0;
      }

      return res.status(200).json({
        success: true,
        message: `Đã đồng bộ thành công ${catalogDocs.length} bộ dữ liệu từ MySQL sang MongoDB & ChromaDB (${totalChunks} đoạn vector)!`,
        data: { synced_docs: catalogDocs.length, total_chunks: totalChunks }
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi đồng bộ MySQL sang MongoDB/Rag_Chat_AI: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 12. Dựng lại toàn bộ kho Vector ChromaDB từ collection rag_document_chunks trong MongoDB
  async adminReindexFromDb(req, res) {
    try {
      await ensureRagCollections();
      const activeDocs = await RagDocument.find({ is_active: true, status: 'indexed' })
        .sort({ created_at: 1 })
        .lean();

      const docMap = new Map(activeDocs.map((d) => [String(d._id), d]));
      const activeIds = activeDocs.map((d) => d._id);

      const chunkDocs = await RagDocumentChunk.find({ document_id: { $in: activeIds } })
        .sort({ document_id: 1, chunk_index: 1 })
        .lean();

      const rows = chunkDocs
        .map((c) => {
          const doc = docMap.get(String(c.document_id));
          if (!doc) return null;
          return {
            doc_key: doc.doc_key,
            title: doc.title,
            category: doc.category,
            access_scope: doc.access_scope,
            source_type: doc.source_type,
            chunk_index: c.chunk_index,
            section_heading: c.section_heading || doc.title,
            content: c.content,
            vector_id: c.vector_id
          };
        })
        .filter(Boolean);

      const reindexRes = await ragProxy.reindex(rows, true);
      return res.status(200).json({
        success: true,
        message: `Đã dựng lại toàn bộ ${reindexRes.total_indexed_chunks} vector chunks trong ChromaDB từ MongoDB!`,
        data: reindexRes
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi Re-index ChromaDB: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 13. Xóa tài liệu khỏi ChromaDB, MongoDB (tài liệu + chunks) và đĩa cứng
  async adminDeleteDocument(req, res) {
    try {
      await ensureRagCollections();
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const doc = await RagDocument.findById(id).lean();
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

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

      await RagDocumentChunk.deleteMany({ document_id: doc._id });
      await RagDocument.deleteOne({ _id: doc._id });

      return res.status(200).json({
        success: true,
        message: `Đã xóa tài liệu "${doc.title}" khỏi MongoDB và ChromaDB.`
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

  // 15. Lịch sử hỏi đáp & phản hồi toàn hệ thống (MongoDB)
  async adminGetLogs(req, res) {
    try {
      await ensureRagCollections();
      const { role = 'all', feedback = 'all', limit = 50 } = req.query;
      const limitVal = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);

      const sessionMatch = {};
      if (role && role !== 'all') {
        sessionMatch.user_role = String(role);
      }

      let allowedSessionIds = null;
      if (Object.keys(sessionMatch).length > 0) {
        const matchedSessions = await RagChatSession.find(sessionMatch).select('_id').lean();
        allowedSessionIds = matchedSessions.map((s) => s._id);
        if (allowedSessionIds.length === 0) {
          return res.status(200).json({ success: true, data: [] });
        }
      }

      const msgQuery = { sender: 'assistant' };
      if (allowedSessionIds) {
        msgQuery.session_id = { $in: allowedSessionIds };
      }
      if (feedback === '1' || feedback === '-1') {
        msgQuery.feedback = Number(feedback);
      }

      const messages = await RagChatMessage.find(msgQuery)
        .sort({ created_at: -1 })
        .limit(limitVal)
        .lean();

      const sessionIds = [...new Set(messages.map((m) => String(m.session_id)))];
      const sessions = await RagChatSession.find({ _id: { $in: sessionIds } }).lean();
      const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));

      const formatted = messages.map((m) => {
        const sess = sessionMap.get(String(m.session_id)) || {};
        return {
          id: String(m._id),
          answer: m.content,
          citations: Array.isArray(m.citations) ? m.citations : [],
          used_live_context: Boolean(m.used_live_context),
          provider_used: m.provider_used,
          model_used: m.model_used,
          latency_ms: m.latency_ms || 0,
          feedback: m.feedback ?? null,
          created_at: m.created_at,
          session_uuid: sess.session_uuid || m.session_uuid || '',
          user_role: sess.user_role || 'guest',
          session_title: sess.title || '',
          username: sess.username || null,
          question: m.question || sess.title || ''
        };
      });

      return res.status(200).json({ success: true, data: formatted });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 16. Tạo mới 1 mục tri thức Text/Markdown trực tiếp trên Admin UI
  async adminCreateTextDocument(req, res) {
    try {
      await ensureRagCollections();
      const title = String(req.body?.title || '').trim();
      const content = String(req.body?.content || '').trim();
      const category = String(req.body?.category || 'general').trim();
      const accessScope = String(req.body?.access_scope || 'public').trim();

      if (!title || content.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng nhập tiêu đề và nội dung văn bản (tối thiểu 10 ký tự).'
        });
      }

      const docKey = slugifyDocKey(title);
      const ingestRes = await ragProxy.ingestText({
        doc_key: docKey,
        title,
        content,
        category,
        access_scope: accessScope,
        source_type: 'manual_text'
      });

      const doc = await RagDocument.create({
        doc_key: docKey,
        title,
        content,
        file_name: `${docKey}.md`,
        file_type: 'text',
        file_size: Buffer.byteLength(content, 'utf8'),
        category,
        access_scope: accessScope,
        source_type: 'manual_text',
        chunk_count: ingestRes.chunk_count || 0,
        char_count: ingestRes.char_count || content.length,
        is_active: true,
        status: 'indexed',
        uploaded_by: req.user?.id || null,
        uploaded_by_username: req.user?.username || null
      });

      const chunks = ingestRes.chunks || [];
      if (chunks.length > 0) {
        await RagDocumentChunk.insertMany(
          chunks.map((c) => ({
            document_id: doc._id,
            doc_key: docKey,
            chunk_index: c.chunk_index,
            section_heading: c.section_heading || title,
            content: c.content,
            char_count: c.char_count || c.content.length,
            vector_id: c.vector_id
          }))
        );
      }

      return res.status(201).json({
        success: true,
        message: `Đã thêm mục tri thức "${title}" (${chunks.length} đoạn vector) vào MongoDB & ChromaDB!`,
        data: serializeDoc(doc)
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi thêm văn bản tri thức: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 17. Nhập hàng loạt nhiều mục tri thức (Form nhiều mục hoặc dán nhanh ngăn cách bởi ===)
  async adminBulkCreateTextDocuments(req, res) {
    try {
      await ensureRagCollections();
      const defaultCategory = String(req.body?.category || 'general').trim();
      const defaultScope = String(req.body?.access_scope || 'public').trim();
      let items = Array.isArray(req.body?.items) ? req.body.items : [];

      // Hỗ trợ chế độ dán nhanh ngăn cách bởi dòng === (dòng đầu mỗi khối là tiêu đề)
      if (items.length === 0 && typeof req.body?.raw_bulk_text === 'string') {
        const blocks = req.body.raw_bulk_text
          .split(/\r?\n\s*={3,}\s*\r?\n/g)
          .map((b) => b.trim())
          .filter(Boolean);

        items = blocks
          .map((block, idx) => {
            const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            if (lines.length === 0) return null;
            const rawTitle = lines[0].replace(/^#+\s*/, '').trim();
            const body = lines.length > 1 ? lines.slice(1).join('\n') : rawTitle;
            return {
              title: rawTitle.slice(0, 200) || `Mục tri thức #${idx + 1}`,
              content: body,
              category: defaultCategory,
              access_scope: defaultScope
            };
          })
          .filter((it) => it && it.content.length >= 10);
      }

      if (items.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Không tìm thấy mục tri thức hợp lệ. Hãy nhập ít nhất 1 mục hoặc ngăn cách các khối bằng dòng ===.'
        });
      }
      if (items.length > 30) {
        return res.status(400).json({
          success: false,
          message: 'Mỗi lần nạp hàng loạt tối đa 30 mục để đảm bảo tốc độ xử lý.'
        });
      }

      const created = [];
      let totalChunks = 0;

      for (const rawItem of items) {
        const title = String(rawItem?.title || '').trim();
        const content = String(rawItem?.content || '').trim();
        if (!title || content.length < 10) continue;

        const category = String(rawItem?.category || defaultCategory).trim();
        const accessScope = String(rawItem?.access_scope || defaultScope).trim();
        const docKey = `${slugifyDocKey(title)}_${created.length + 1}`;

        const ingestRes = await ragProxy.ingestText({
          doc_key: docKey,
          title,
          content,
          category,
          access_scope: accessScope,
          source_type: 'bulk_text'
        });

        const doc = await RagDocument.create({
          doc_key: docKey,
          title,
          content,
          file_name: `${docKey}.md`,
          file_type: 'text',
          file_size: Buffer.byteLength(content, 'utf8'),
          category,
          access_scope: accessScope,
          source_type: 'bulk_text',
          chunk_count: ingestRes.chunk_count || 0,
          char_count: ingestRes.char_count || content.length,
          is_active: true,
          status: 'indexed',
          uploaded_by: req.user?.id || null,
          uploaded_by_username: req.user?.username || null
        });

        const chunks = ingestRes.chunks || [];
        if (chunks.length > 0) {
          await RagDocumentChunk.insertMany(
            chunks.map((c) => ({
              document_id: doc._id,
              doc_key: docKey,
              chunk_index: c.chunk_index,
              section_heading: c.section_heading || title,
              content: c.content,
              char_count: c.char_count || c.content.length,
              vector_id: c.vector_id
            }))
          );
        }
        totalChunks += chunks.length;
        created.push(serializeDoc(doc));
      }

      return res.status(201).json({
        success: true,
        message: `Đã nạp hàng loạt thành công ${created.length} mục tri thức (${totalChunks} đoạn vector)!`,
        data: { created_count: created.length, total_chunks: totalChunks, documents: created }
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi nạp hàng loạt tri thức: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 18. Chỉnh sửa trực tiếp nội dung văn bản của bất kỳ tài liệu nào (kể cả đã bóc từ PDF/DOCX) & re-index
  async adminUpdateDocument(req, res) {
    try {
      await ensureRagCollections();
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const doc = await RagDocument.findById(id);
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy tài liệu.' });
      }

      const nextTitle = String(req.body?.title ?? doc.title).trim();
      const nextCategory = String(req.body?.category ?? doc.category).trim();
      const nextScope = String(req.body?.access_scope ?? doc.access_scope).trim();
      const nextContent = String(req.body?.content ?? doc.content ?? '').trim();

      if (!nextTitle || nextContent.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Tiêu đề và nội dung văn bản không được để trống (tối thiểu 10 ký tự).'
        });
      }

      // Đánh chỉ mục lại qua Rag_Chat_AI (nếu tài liệu đang kích hoạt)
      let chunks = [];
      let charCount = nextContent.length;
      if (doc.is_active) {
        const ingestRes = await ragProxy.ingestText({
          doc_key: doc.doc_key,
          title: nextTitle,
          content: nextContent,
          category: nextCategory,
          access_scope: nextScope,
          source_type: doc.source_type || 'manual_text'
        });
        chunks = ingestRes.chunks || [];
        charCount = ingestRes.char_count || nextContent.length;
      }

      doc.title = nextTitle;
      doc.category = nextCategory;
      doc.access_scope = nextScope;
      doc.content = nextContent;
      doc.char_count = charCount;
      doc.file_size = Buffer.byteLength(nextContent, 'utf8');
      if (chunks.length > 0) {
        doc.chunk_count = chunks.length;
        doc.status = 'indexed';
        doc.error_message = null;
      }
      await doc.save();

      if (chunks.length > 0) {
        await RagDocumentChunk.deleteMany({ document_id: doc._id });
        await RagDocumentChunk.insertMany(
          chunks.map((c) => ({
            document_id: doc._id,
            doc_key: doc.doc_key,
            chunk_index: c.chunk_index,
            section_heading: c.section_heading || nextTitle,
            content: c.content,
            char_count: c.char_count || c.content.length,
            vector_id: c.vector_id
          }))
        );
      }

      return res.status(200).json({
        success: true,
        message: `Đã cập nhật và đánh chỉ mục lại "${nextTitle}" (${chunks.length || doc.chunk_count} chunks)!`,
        data: serializeDoc(doc)
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi cập nhật tài liệu: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 19. Giám sát giới hạn RPM / RPD / Cooldown / Cache từng Model AI
  async adminGetModelLimits(req, res) {
    try {
      const data = await ragProxy.getModelLimits();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Không thể lấy trạng thái hạn mức Model AI: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 20. Xóa thủ công RAM Cache của QuotaGuard
  async adminResetQuotaCache(req, res) {
    try {
      const data = await ragProxy.resetCache();
      return res.status(200).json({
        success: true,
        message: data.message || 'Đã xóa sạch RAM Cache.',
        data
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi xóa RAM Cache: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 21. Gỡ toàn bộ trạng thái Cooldown các Model AI
  async adminClearQuotaCooldowns(req, res) {
    try {
      const data = await ragProxy.clearCooldowns();
      return res.status(200).json({
        success: true,
        message: data.message || 'Đã gỡ toàn bộ Cooldown.',
        data
      });
    } catch (error) {
      return res.status(502).json({
        success: false,
        message: 'Lỗi gỡ Cooldown: ' + (error.response?.data?.detail || error.message)
      });
    }
  },

  // 22. Đọc cấu hình AI lưu trong MongoDB (chatbot_configs)
  async adminGetConfig(req, res) {
    try {
      await ensureRagCollections();
      const cfg = await ChatbotConfig.findOne({ key: 'default' }).lean();
      return res.status(200).json({ success: true, data: cfg ? serializeDoc(cfg) : null });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 23. Cập nhật cấu hình AI vào MongoDB & áp dụng nóng sang Rag_Chat_AI
  async adminUpdateConfig(req, res) {
    try {
      await ensureRagCollections();
      const body = req.body || {};
      const allowedProviders = ['auto', 'groq', 'gemini', 'openai', 'extractive'];
      const updateFields = {
        updated_by_username: req.user?.username || 'admin'
      };

      if (allowedProviders.includes(body.default_provider)) {
        updateFields.default_provider = body.default_provider;
      }
      if (typeof body.groq_model === 'string' && body.groq_model.trim()) {
        updateFields.groq_model = body.groq_model.trim();
      }
      if (typeof body.gemini_model === 'string' && body.gemini_model.trim()) {
        updateFields.gemini_model = body.gemini_model.trim();
      }
      if (typeof body.gemini_fallback_model === 'string' && body.gemini_fallback_model.trim()) {
        updateFields.gemini_fallback_model = body.gemini_fallback_model.trim();
      }
      if (typeof body.openai_model === 'string' && body.openai_model.trim()) {
        updateFields.openai_model = body.openai_model.trim();
      }
      if (body.max_output_tokens !== undefined) {
        updateFields.max_output_tokens = Math.min(Math.max(Number(body.max_output_tokens) || 650, 128), 2048);
      }
      if (body.cache_ttl_seconds !== undefined) {
        updateFields.cache_ttl_seconds = Math.min(Math.max(Number(body.cache_ttl_seconds) || 0, 0), 3600);
      }
      if (body.cohere_max_per_min !== undefined) {
        updateFields.cohere_max_per_min = Math.min(Math.max(Number(body.cohere_max_per_min) || 0, 0), 60);
      }
      if (body.cohere_max_per_day !== undefined) {
        updateFields.cohere_max_per_day = Math.min(Math.max(Number(body.cohere_max_per_day) || 0, 0), 1000);
      }

      const saved = await ChatbotConfig.findOneAndUpdate(
        { key: 'default' },
        { $set: updateFields },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      let runtimeApplied = false;
      try {
        await ragProxy.applyRuntimeConfig({
          default_provider: saved.default_provider,
          groq_model: saved.groq_model,
          gemini_model: saved.gemini_model,
          gemini_fallback_model: saved.gemini_fallback_model,
          openai_model: saved.openai_model,
          max_output_tokens: saved.max_output_tokens,
          cache_ttl_seconds: saved.cache_ttl_seconds,
          cohere_max_per_min: saved.cohere_max_per_min,
          cohere_max_per_day: saved.cohere_max_per_day
        });
        runtimeApplied = true;
      } catch (err) {
        console.warn('[adminUpdateConfig Runtime Sync Warning]:', err.message);
      }

      return res.status(200).json({
        success: true,
        message: runtimeApplied
          ? 'Đã lưu cấu hình AI vào MongoDB và áp dụng nóng ngay lập tức!'
          : 'Đã lưu cấu hình AI vào MongoDB (sẽ áp dụng khi dịch vụ AI trực tuyến).',
        data: { ...serializeDoc(saved), runtime_applied: runtimeApplied }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = ragController;
