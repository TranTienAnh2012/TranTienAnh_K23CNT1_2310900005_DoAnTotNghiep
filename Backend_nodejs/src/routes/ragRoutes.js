const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const router = express.Router();

const optionalAuthMiddleware = require('../middlewares/optionalAuthMiddleware');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const ragController = require('../controllers/ragController');

// Cấu hình Multer riêng cho tải lên tài liệu Kho tri thức RAG (PDF, DOCX, MD, TXT)
const ragUploadsDir = path.resolve(__dirname, '../uploads/rag_docs');
if (!fs.existsSync(ragUploadsDir)) {
  fs.mkdirSync(ragUploadsDir, { recursive: true });
}

const ragDocStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, ragUploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.txt').toLowerCase();
    cb(null, `rag_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
  }
});

const ragDocUpload = multer({
  storage: ragDocStorage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (_req, file, cb) => {
    const allowedExts = ['.pdf', '.docx', '.md', '.markdown', '.txt', '.csv'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận tài liệu định dạng PDF, DOCX, MD, TXT hoặc CSV!'), false);
    }
  }
});

// Rate Limiter chống spam câu hỏi trên /api/rag/chat (tối đa 12 câu / phút / user hoặc IP)
const chatRateBuckets = new Map();
const CHAT_MAX_PER_MIN = parseInt(process.env.RAG_CHAT_MAX_PER_MIN, 10) || 12;

function ragChatRateLimiter(req, res, next) {
  const key = req.user?.id ? `u:${req.user.id}` : `ip:${req.ip || req.connection?.remoteAddress || 'unknown'}`;
  const now = Date.now();
  const windowStart = now - 60 * 1000;
  const timestamps = (chatRateBuckets.get(key) || []).filter((ts) => ts > windowStart);

  if (timestamps.length >= CHAT_MAX_PER_MIN) {
    const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + 60 * 1000 - now) / 1000));
    return res.status(429).json({
      success: false,
      message: `Bạn đang gửi câu hỏi quá nhanh (tối đa ${CHAT_MAX_PER_MIN} câu/phút để bảo vệ hạn mức AI). Vui lòng thử lại sau ${retryAfterSec} giây.`
    });
  }

  timestamps.push(now);
  chatRateBuckets.set(key, timestamps);
  // Dọn rác map nếu quá lớn
  if (chatRateBuckets.size > 1000) {
    for (const [k, arr] of chatRateBuckets.entries()) {
      if (!arr.some((ts) => ts > windowStart)) chatRateBuckets.delete(k);
    }
  }
  return next();
}

// =========================================================================
// 1. Nhánh Chat công khai & nội bộ (tự động nhận diện JWT nếu có)
// =========================================================================
router.get('/suggestions', optionalAuthMiddleware, ragController.getSuggestions);
router.post('/chat', optionalAuthMiddleware, ragChatRateLimiter, ragController.chat);
router.get('/sessions', optionalAuthMiddleware, ragController.getSessions);
router.get('/sessions/:sessionUuid/messages', optionalAuthMiddleware, ragController.getSessionMessages);
router.post('/messages/:messageId/feedback', optionalAuthMiddleware, ragController.submitFeedback);

// =========================================================================
// 2. Nhánh Quản trị Kho tri thức RAG (chỉ Quản trị viên - role 'admin')
// =========================================================================
router.get('/admin/overview', authMiddleware, roleMiddleware('admin'), ragController.adminOverview);
router.get('/admin/documents', authMiddleware, roleMiddleware('admin'), ragController.adminListDocuments);
router.get('/admin/documents/:id/chunks', authMiddleware, roleMiddleware('admin'), ragController.adminGetDocumentChunks);
router.post(
  '/admin/documents/upload',
  authMiddleware,
  roleMiddleware('admin'),
  ragDocUpload.single('document'),
  ragController.adminUploadDocument
);
router.post('/admin/documents/text', authMiddleware, roleMiddleware('admin'), ragController.adminCreateTextDocument);
router.post('/admin/documents/bulk-text', authMiddleware, roleMiddleware('admin'), ragController.adminBulkCreateTextDocuments);
router.put('/admin/documents/:id', authMiddleware, roleMiddleware('admin'), ragController.adminUpdateDocument);
router.patch('/admin/documents/:id/toggle', authMiddleware, roleMiddleware('admin'), ragController.adminToggleDocument);
router.post('/admin/sync-mysql', authMiddleware, roleMiddleware('admin'), ragController.adminSyncMySqlCatalog);
router.post('/admin/reindex', authMiddleware, roleMiddleware('admin'), ragController.adminReindexFromDb);
router.post('/admin/search-preview', authMiddleware, roleMiddleware('admin'), ragController.adminSearchPreview);
router.delete('/admin/documents/:id', authMiddleware, roleMiddleware('admin'), ragController.adminDeleteDocument);
router.get('/admin/logs', authMiddleware, roleMiddleware('admin'), ragController.adminGetLogs);
router.get('/admin/model-limits', authMiddleware, roleMiddleware('admin'), ragController.adminGetModelLimits);
router.post('/admin/quota/reset-cache', authMiddleware, roleMiddleware('admin'), ragController.adminResetQuotaCache);
router.post('/admin/quota/clear-cooldowns', authMiddleware, roleMiddleware('admin'), ragController.adminClearQuotaCooldowns);
router.get('/admin/config', authMiddleware, roleMiddleware('admin'), ragController.adminGetConfig);
router.put('/admin/config', authMiddleware, roleMiddleware('admin'), ragController.adminUpdateConfig);

module.exports = router;
