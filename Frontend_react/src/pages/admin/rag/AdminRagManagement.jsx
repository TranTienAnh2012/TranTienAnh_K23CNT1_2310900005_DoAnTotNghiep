import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Upload,
  Database,
  RefreshCw,
  FileText,
  Trash2,
  Eye,
  Power,
  Search,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  AlertCircle,
  Layers,
  Cpu,
  Shield,
  Loader2,
  X,
  Pencil,
  Gauge,
  FilePlus2,
  ListPlus,
  Save,
  Eraser,
  RotateCcw
} from 'lucide-react';
import { ragService } from '../../../services/ragService';
import Notification from '../../../components/common/Notification';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

const CATEGORY_OPTIONS = [
  { value: 'admissions', label: 'Tuyển sinh' },
  { value: 'regulation', label: 'Quy chế học vụ & Điểm' },
  { value: 'attendance', label: 'Điểm danh & Phòng thi' },
  { value: 'tuition', label: 'Học phí & Học bổng' },
  { value: 'catalog', label: 'Danh mục Đào tạo' },
  { value: 'general', label: 'Tài liệu chung' }
];

const SCOPE_OPTIONS = [
  { value: 'public', label: 'Công khai (Khách + Toàn trường)', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'student', label: 'Nội bộ Sinh viên', badge: 'bg-blue-50 text-[#1B4498] border-blue-200' },
  { value: 'teacher', label: 'Nội bộ Giảng viên', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'faculty', label: 'Nội bộ Quản lý Khoa', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'admin', label: 'Chỉ Quản trị viên (Admin)', badge: 'bg-rose-50 text-rose-700 border-rose-200' }
];

const ROLE_LABELS = {
  guest: 'Khách Landing',
  student: 'Sinh viên',
  teacher: 'Giảng viên',
  faculty_manager: 'Quản lý Khoa',
  admin: 'Admin'
};

function getScopeMeta(scope) {
  return SCOPE_OPTIONS.find((s) => s.value === scope) || SCOPE_OPTIONS[0];
}

function getCategoryLabel(cat) {
  return CATEGORY_OPTIONS.find((c) => c.value === cat)?.label || cat || 'Chung';
}

export default function AdminRagManagement() {
  const [activeTab, setActiveTab] = useState('documents'); // documents | quota | sandbox | logs
  const [ingestMode, setIngestMode] = useState('file'); // file | text | bulk
  const [overview, setOverview] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  // Upload / Text / Bulk form state
  const [selectedFile, setSelectedFile] = useState(null);
  const [title, setTitle] = useState('');
  const [textContent, setTextContent] = useState('');
  const [bulkRawText, setBulkRawText] = useState('');
  const [category, setCategory] = useState('regulation');
  const [accessScope, setAccessScope] = useState('public');
  const [uploading, setUploading] = useState(false);

  // Edit document modal state
  const [editModal, setEditModal] = useState({
    open: false,
    saving: false,
    id: null,
    title: '',
    category: 'general',
    access_scope: 'public',
    content: ''
  });

  // Quota limits & ChatbotConfig tab state
  const [modelLimits, setModelLimits] = useState(null);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [aiConfig, setAiConfig] = useState({
    default_provider: 'auto',
    groq_model: 'openai/gpt-oss-20b',
    gemini_model: 'gemini-flash-latest',
    gemini_fallback_model: 'gemini-flash-lite-latest',
    openai_model: 'gpt-4o-mini',
    max_output_tokens: 650,
    cache_ttl_seconds: 300,
    cohere_max_per_min: 8,
    cohere_max_per_day: 30
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Sync / Reindex states
  const [syncingMySql, setSyncingMySql] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  // Chunk preview modal state
  const [chunkModal, setChunkModal] = useState({ open: false, loading: false, doc: null, chunks: [] });

  // Sandbox search test state
  const [testQuery, setTestQuery] = useState('Điều kiện nhận học bổng Xuất sắc là GPA bao nhiêu?');
  const [testRole, setTestRole] = useState('student');
  const [testingSearch, setTestingSearch] = useState(false);
  const [testResults, setTestResults] = useState(null);

  // Logs filter
  const [logRoleFilter, setLogRoleFilter] = useState('all');
  const [logFeedbackFilter, setLogFeedbackFilter] = useState('all');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, docRes] = await Promise.all([
        ragService.adminGetOverview(),
        ragService.adminGetDocuments()
      ]);
      const ovPayload = ovRes?.success ? ovRes : ovRes?.data;
      const docPayload = docRes?.success ? docRes : docRes?.data;
      if (ovPayload?.success) setOverview(ovPayload.data);
      if (docPayload?.success) setDocuments(docPayload.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Không thể tải dữ liệu quản trị RAG AI.' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    try {
      const res = await ragService.adminGetLogs({
        role: logRoleFilter,
        feedback: logFeedbackFilter,
        limit: 60
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) setLogs(payload.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi tải lịch sử hỏi đáp.' });
    }
  }, [logRoleFilter, logFeedbackFilter]);

  const loadQuotaAndConfig = useCallback(async () => {
    setLoadingQuota(true);
    try {
      const [limRes, cfgRes] = await Promise.all([
        ragService.adminGetModelLimits().catch(() => null),
        ragService.adminGetConfig().catch(() => null)
      ]);
      const limPayload = limRes?.success ? limRes : limRes?.data;
      const cfgPayload = cfgRes?.success ? cfgRes : cfgRes?.data;
      if (limPayload?.success) setModelLimits(limPayload.data);
      if (cfgPayload?.success && cfgPayload.data) {
        setAiConfig((prev) => ({ ...prev, ...cfgPayload.data }));
      }
    } finally {
      setLoadingQuota(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeTab === 'logs') loadLogs();
    if (activeTab === 'quota') loadQuotaAndConfig();
  }, [activeTab, loadLogs, loadQuotaAndConfig]);

  const handleCreateTextSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || textContent.trim().length < 10) {
      setNotice({ type: 'error', message: 'Vui lòng nhập tiêu đề và nội dung tối thiểu 10 ký tự.' });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      const res = await ragService.adminCreateTextDocument({
        title: title.trim(),
        content: textContent.trim(),
        category,
        access_scope: accessScope
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setNotice({ type: 'success', message: payload.message || 'Đã thêm mục tri thức thành công!' });
        setTitle('');
        setTextContent('');
        await loadAll();
      } else {
        setNotice({ type: 'error', message: payload?.message || 'Thêm mục tri thức thất bại.' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi thêm văn bản tri thức.' });
    } finally {
      setUploading(false);
    }
  };

  const handleBulkTextSubmit = async (e) => {
    e.preventDefault();
    if (bulkRawText.trim().length < 15) {
      setNotice({ type: 'error', message: 'Vui lòng dán nội dung các mục tri thức (ngăn cách nhau bởi dòng ===).' });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      const res = await ragService.adminBulkCreateTextDocuments({
        raw_bulk_text: bulkRawText,
        category,
        access_scope: accessScope
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setNotice({ type: 'success', message: payload.message || 'Đã nạp hàng loạt mục tri thức thành công!' });
        setBulkRawText('');
        await loadAll();
      } else {
        setNotice({ type: 'error', message: payload?.message || 'Nạp hàng loạt thất bại.' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi nạp hàng loạt tri thức.' });
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEditModal = async (doc) => {
    // Nếu document chưa có trường content (tài liệu cũ), tải ghép từ chunks
    let initialContent = doc.content || '';
    if (!initialContent) {
      try {
        const res = await ragService.adminGetDocumentChunks(doc.id);
        const payload = res?.success ? res : res?.data;
        initialContent =
          payload?.data?.document?.content ||
          (payload?.data?.chunks || []).map((c) => c.content).join('\n\n');
      } catch {}
    }
    setEditModal({
      open: true,
      saving: false,
      id: doc.id,
      title: doc.title || '',
      category: doc.category || 'general',
      access_scope: doc.access_scope || 'public',
      content: initialContent
    });
  };

  const handleSaveEditDoc = async (e) => {
    e.preventDefault();
    if (!editModal.title.trim() || editModal.content.trim().length < 10) {
      setNotice({ type: 'error', message: 'Tiêu đề và nội dung không được để trống (tối thiểu 10 ký tự).' });
      return;
    }
    setEditModal((prev) => ({ ...prev, saving: true }));
    try {
      const res = await ragService.adminUpdateDocument(editModal.id, {
        title: editModal.title.trim(),
        category: editModal.category,
        access_scope: editModal.access_scope,
        content: editModal.content.trim()
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setNotice({ type: 'success', message: payload.message || 'Đã cập nhật & đánh chỉ mục lại tài liệu!' });
        setEditModal({ open: false, saving: false, id: null, title: '', category: 'general', access_scope: 'public', content: '' });
        await loadAll();
      } else {
        setNotice({ type: 'error', message: payload?.message || 'Không thể lưu thay đổi.' });
        setEditModal((prev) => ({ ...prev, saving: false }));
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi cập nhật tài liệu.' });
      setEditModal((prev) => ({ ...prev, saving: false }));
    }
  };

  const handleResetCache = async () => {
    try {
      const res = await ragService.adminResetQuotaCache();
      const payload = res?.success ? res : res?.data;
      setNotice({ type: 'success', message: payload?.message || 'Đã xóa sạch RAM Cache.' });
      await loadQuotaAndConfig();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi xóa RAM Cache.' });
    }
  };

  const handleClearCooldowns = async () => {
    try {
      const res = await ragService.adminClearQuotaCooldowns();
      const payload = res?.success ? res : res?.data;
      setNotice({ type: 'success', message: payload?.message || 'Đã gỡ toàn bộ Cooldown.' });
      await loadQuotaAndConfig();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi gỡ Cooldown.' });
    }
  };

  const handleSaveAiConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    setNotice(null);
    try {
      const res = await ragService.adminUpdateConfig(aiConfig);
      const payload = res?.success ? res : res?.data;
      setNotice({
        type: payload?.success ? 'success' : 'error',
        message: payload?.message || 'Đã lưu cấu hình AI.'
      });
      await Promise.all([loadAll(), loadQuotaAndConfig()]);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi lưu cấu hình AI.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setNotice({ type: 'error', message: 'Vui lòng chọn file tài liệu (.pdf, .docx, .md, .txt).' });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('document', selectedFile);
      formData.append('title', title.trim() || selectedFile.name.replace(/\.[^.]+$/, ''));
      formData.append('category', category);
      formData.append('access_scope', accessScope);

      const res = await ragService.adminUploadDocument(formData);
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setNotice({ type: 'success', message: payload.message || 'Nạp tài liệu thành công!' });
        setSelectedFile(null);
        setTitle('');
        const fileInput = document.getElementById('rag-doc-file-input');
        if (fileInput) fileInput.value = '';
        await loadAll();
      } else {
        setNotice({ type: 'error', message: payload?.message || 'Nạp tài liệu thất bại.' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi tải lên tài liệu RAG.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSyncMySql = async () => {
    setSyncingMySql(true);
    setNotice(null);
    try {
      const res = await ragService.adminSyncMySql();
      const payload = res?.success ? res : res?.data;
      setNotice({
        type: payload?.success ? 'success' : 'error',
        message: payload?.message || 'Đã hoàn tất đồng bộ MySQL.'
      });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi đồng bộ dữ liệu MySQL.' });
    } finally {
      setSyncingMySql(false);
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    setNotice(null);
    try {
      const res = await ragService.adminReindexFromDb();
      const payload = res?.success ? res : res?.data;
      setNotice({
        type: payload?.success ? 'success' : 'error',
        message: payload?.message || 'Đã dựng lại chỉ mục ChromaDB.'
      });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi Re-index ChromaDB.' });
    } finally {
      setReindexing(false);
    }
  };

  const handleToggleDoc = async (doc) => {
    try {
      const res = await ragService.adminToggleDocument(doc.id);
      const payload = res?.success ? res : res?.data;
      setNotice({ type: 'success', message: payload?.message || 'Đã cập nhật trạng thái tài liệu.' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Không thể đổi trạng thái tài liệu.' });
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Xóa vĩnh viễn tài liệu "${doc.title}" khỏi MongoDB và ChromaDB?`)) return;
    try {
      const res = await ragService.adminDeleteDocument(doc.id);
      const payload = res?.success ? res : res?.data;
      setNotice({ type: 'success', message: payload?.message || 'Đã xóa tài liệu.' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Không thể xóa tài liệu.' });
    }
  };

  const handleViewChunks = async (doc) => {
    setChunkModal({ open: true, loading: true, doc, chunks: [] });
    try {
      const res = await ragService.adminGetDocumentChunks(doc.id);
      const payload = res?.success ? res : res?.data;
      setChunkModal({
        open: true,
        loading: false,
        doc: payload?.data?.document || doc,
        chunks: payload?.data?.chunks || []
      });
    } catch (err) {
      setChunkModal({ open: false, loading: false, doc: null, chunks: [] });
      setNotice({ type: 'error', message: err.message || 'Không thể tải danh sách chunks.' });
    }
  };

  const handleTestSearch = async (e) => {
    e.preventDefault();
    if (!testQuery.trim()) return;
    setTestingSearch(true);
    setTestResults(null);
    try {
      const res = await ragService.adminSearchPreview({
        query: testQuery.trim(),
        simulate_role: testRole,
        top_k: 5
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setTestResults(payload.data);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi kiểm thử tìm kiếm RAG.' });
    } finally {
      setTestingSearch(false);
    }
  };

  const serviceOnline = Boolean(overview?.service?.online);
  const mongoConnected = Boolean(overview?.database?.connected);
  const mongoDbName = overview?.database?.db_name || 'smart_edu_rag';
  const summary = overview?.summary || {};
  const llmInfo = overview?.service?.llm || {};
  const vecInfo = overview?.service?.vector_store || {};

  // Cấu hình thẻ hiển thị trên điện thoại (< md) — chỉ trình bày, dùng lại handler sẵn có
  const docMobileColumns = [
    {
      header: 'Tài liệu',
      mobile: 'title',
      mobileRender: (doc) => doc.title
    },
    {
      header: 'Tệp nguồn',
      mobile: 'subtitle',
      mobileRender: (doc) => (
        <span>
          {doc.file_name || doc.doc_key}
          {doc.file_type ? <> • <span className="uppercase">{doc.file_type}</span></> : null}
        </span>
      )
    },
    {
      header: 'Trạng thái',
      mobile: 'badge',
      mobileRender: (doc) =>
        doc.status === 'failed' ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
            <AlertCircle className="w-3 h-3" /> Lỗi nạp
          </span>
        ) : doc.is_active ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" /> Đang bật
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
            Đã tắt
          </span>
        )
    },
    {
      header: 'Danh mục',
      mobile: 'meta',
      mobileRender: (doc) => getCategoryLabel(doc.category)
    },
    {
      header: 'Phạm vi',
      mobile: 'meta',
      mobileRender: (doc) => {
        const scopeMeta = getScopeMeta(doc.access_scope);
        return (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${scopeMeta.badge}`}>
            <Shield className="w-3 h-3 shrink-0" />
            {scopeMeta.label}
          </span>
        );
      }
    },
    {
      header: 'Số đoạn',
      mobile: 'meta',
      mobileRender: (doc) => <span className="font-mono font-bold text-[#1B4498]">{doc.chunk_count}</span>
    },
    {
      header: 'Ký tự',
      mobile: 'meta',
      mobileRender: (doc) => (doc.char_count || 0).toLocaleString('vi-VN')
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (doc) => [
        { label: 'Sửa nội dung', icon: Pencil, onClick: () => handleOpenEditModal(doc), primary: true },
        { label: 'Xem các đoạn (Chunks)', icon: Eye, onClick: () => handleViewChunks(doc) },
        { label: doc.is_active ? 'Tắt khỏi AI' : 'Bật lại trong AI', icon: Power, onClick: () => handleToggleDoc(doc) },
        { label: 'Xóa tài liệu', icon: Trash2, onClick: () => handleDeleteDoc(doc), tone: 'danger' }
      ]
    }
  ];

  const modelMobileColumns = [
    {
      header: 'Nhà cung cấp',
      mobile: 'title',
      mobileRender: (m) => <span className="uppercase">{m.provider}</span>
    },
    {
      header: 'Model',
      mobile: 'subtitle',
      mobileRender: (m) => <span className="font-mono">{m.model}</span>
    },
    {
      header: 'Trạng thái',
      mobile: 'badge',
      mobileRender: (m) =>
        m.status === 'cooldown' ? (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            Cooldown {m.cooldown_remaining_sec}s
          </span>
        ) : m.status === 'ready' ? (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
            Sẵn sàng
          </span>
        ) : (
          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 text-right">
            Chưa cấu hình key
          </span>
        )
    },
    {
      header: 'RPM (Phút)',
      mobile: 'meta',
      mobileRender: (m) => <span className="font-mono font-bold">{m.rpm_used} / {m.rpm_limit ?? '∞'}</span>
    },
    {
      header: 'RPD (Ngày)',
      mobile: 'meta',
      mobileRender: (m) => <span className="font-mono font-bold text-[#1B4498]">{m.rpd_used} / {m.rpd_limit ?? '∞'}</span>
    },
    {
      header: 'Tổng lượt',
      mobile: 'meta',
      mobileRender: (m) => <span className="font-mono">{m.total_calls}</span>
    },
    {
      header: 'Lỗi 429',
      mobile: 'meta',
      mobileRender: (m) => <span className="font-mono font-bold text-rose-600">{m.rate_limit_errors}</span>
    }
  ];

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      {notice && (
        <Notification type={notice.type} message={notice.message} onClose={() => setNotice(null)} />
      )}

      {/* Header + Nút đồng bộ */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1B4498] border border-blue-100 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Quản trị Kho Tri thức &amp; Trợ lý AI (Hybrid RAG)
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  serviceOnline
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${serviceOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                {serviceOnline ? 'Rag_Chat_AI (:8001) Trực tuyến' : 'Rag_Chat_AI (:8001) Ngoại tuyến'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  mongoConnected
                    ? 'bg-blue-50 text-[#1B4498] border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Database className="w-3 h-3" />
                {mongoConnected ? `MongoDB (${mongoDbName})` : 'MongoDB chưa kết nối'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Nạp tài liệu PDF/DOCX/MD/TXT vào MongoDB &amp; ChromaDB, đồng bộ danh mục đào tạo từ MySQL và kiểm soát phân quyền truy xuất AI.
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSyncMySql}
            disabled={syncingMySql || !serviceOnline}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            {syncingMySql ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            <span>Đồng bộ từ MySQL</span>
          </button>

          <button
            type="button"
            onClick={handleReindex}
            disabled={reindexing || !serviceOnline}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 disabled:opacity-55 text-[#1B4498] border border-blue-200 text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            title="Dựng lại 100% vector ChromaDB từ collection rag_document_chunks trong MongoDB"
          >
            {reindexing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>Re-index ChromaDB</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tài liệu đang kích hoạt</span>
            <FileText className="w-4 h-4 text-[#1B4498] shrink-0" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.active_documents ?? 0}
            <span className="text-xs font-semibold text-slate-400 ml-1">/ {summary.total_documents ?? 0}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">MongoDB: `rag_documents`</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Vector Chunks</span>
            <Layers className="w-4 h-4 text-[#1B4498] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#1B4498] mt-1.5">
            {summary.total_vector_chunks ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">
            MongoDB chunks: {summary.total_db_chunks ?? 0} • {vecInfo.embedding_backend || 'auto'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Lượt hỏi đáp AI</span>
            <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.total_answers ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Hôm nay: <b className="text-emerald-700">{summary.answers_today ?? 0}</b> • TB {summary.avg_latency_ms || 0}ms
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Mô hình &amp; Hài lòng</span>
            <Cpu className="w-4 h-4 text-[#E85A2A] shrink-0" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1.5">
            {summary.satisfaction_rate ?? 100}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">
            LLM: <b className="text-slate-700">{llmInfo.provider || 'extractive'}</b> ({llmInfo.model || 'offline'})
          </div>
        </div>
      </div>

      {/* Navigation Tabs (4 Tabs chuẩn Unified RAG v2.0) */}
      <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'documents', label: 'Kho tài liệu & Nhập tri thức', icon: FileText },
          { id: 'quota', label: 'Giám sát Limit & Cấu hình AI', icon: Gauge },
          { id: 'sandbox', label: 'Trạm Test thử RAG', icon: Search },
          { id: 'logs', label: 'Lịch sử hỏi đáp & Đánh giá', icon: MessageSquare }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] max-md:min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[#1B4498] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50 hover:text-[#1B4498]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: UPLOAD FILE + NHẬP TEXT ĐƠN/HÀNG LOẠT & DANH SÁCH TÀI LIỆU */}
      {activeTab === 'documents' && (
        <div className="space-y-5">
          {/* Thanh chọn kênh nạp tri thức đa nguồn */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Upload className="w-4 h-4 text-[#1B4498]" />
                <span>Nạp tri thức đa kênh vào MongoDB &amp; Kho Vector</span>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 w-fit max-md:max-w-full max-md:overflow-x-auto no-scrollbar">
                {[
                  { id: 'file', label: 'Upload File', icon: Upload },
                  { id: 'text', label: 'Nhập Text', icon: FilePlus2 },
                  { id: 'bulk', label: 'Hàng loạt (===)', icon: ListPlus }
                ].map((m) => {
                  const Icon = m.icon;
                  const active = ingestMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setIngestMode(m.id)}
                      className={`px-3 py-1.5 max-md:min-h-[44px] max-md:shrink-0 max-md:whitespace-nowrap rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        active ? 'bg-white text-[#1B4498] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {ingestMode === 'file' && (
              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tệp tài liệu (PDF, DOCX, MD, TXT, CSV ≤ 20MB)</label>
                    <input
                      id="rag-doc-file-input"
                      type="file"
                      accept=".pdf,.docx,.md,.markdown,.txt,.csv"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setSelectedFile(f);
                        if (f && !title) {
                          setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                        }
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-700 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-50 file:text-[#1B4498] file:font-bold cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề hiển thị khi trích dẫn</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Quy định học bổng NTU 2026"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Danh mục tri thức</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phạm vi quyền truy cập (RBAC)</label>
                    <select
                      value={accessScope}
                      onChange={(e) => setAccessScope(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {SCOPE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500">
                    Văn bản bóc tách từ PDF/DOCX được lưu trực tiếp vào MongoDB (<code className="px-1 py-0.5 rounded bg-slate-100 text-slate-700">rag_documents</code> &amp; <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-700">rag_document_chunks</code>) nên bạn có thể bấm <b>Sửa</b> trực tiếp bất kỳ lúc nào.
                  </p>
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile || !serviceOnline}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    <span>{uploading ? 'Đang trích xuất & đánh chỉ mục...' : 'Nạp File vào Kho AI'}</span>
                  </button>
                </div>
              </form>
            )}

            {ingestMode === 'text' && (
              <form onSubmit={handleCreateTextSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề mục tri thức *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Thông báo nghỉ lễ & lịch học bù"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Danh mục tri thức</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phạm vi quyền truy cập (RBAC)</label>
                    <select
                      value={accessScope}
                      onChange={(e) => setAccessScope(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {SCOPE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nội dung chi tiết (hỗ trợ Markdown tiêu đề <code>##</code> để tự chia chunk theo từng mục) *
                  </label>
                  <textarea
                    rows={5}
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="## Quy định chung&#10;Nhập nội dung quy định, FAQ, thông báo..."
                    className="w-full p-3.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498] font-mono"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={uploading || !title.trim() || textContent.trim().length < 10 || !serviceOnline}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />}
                    <span>{uploading ? 'Đang lưu & đánh chỉ mục...' : 'Lưu mục tri thức Text'}</span>
                  </button>
                </div>
              </form>
            )}

            {ingestMode === 'bulk' && (
              <form onSubmit={handleBulkTextSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Danh mục áp dụng cho cả đợt</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phạm vi quyền truy cập (RBAC)</label>
                    <select
                      value={accessScope}
                      onChange={(e) => setAccessScope(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {SCOPE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Dán nhanh nhiều mục FAQ/Quy định — ngăn cách mỗi mục bằng một dòng <code>===</code> (dòng đầu mỗi khối là Tiêu đề)
                  </label>
                  <textarea
                    rows={6}
                    value={bulkRawText}
                    onChange={(e) => setBulkRawText(e.target.value)}
                    placeholder={`Quy định cấp lại thẻ sinh viên\nSinh viên mất thẻ liên hệ Phòng CTSV mang theo CCCD và nộp lệ phí 50.000đ.\n===\nThủ tục bảo lưu kết quả học tập\nSinh viên nộp đơn xin bảo lưu trước tuần học thứ 3 của học kỳ tại Phòng Đào tạo.`}
                    className="w-full p-3.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498] font-mono"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Tối đa 30 mục / lần nạp. Hệ thống tự động tách từng mục thành bản ghi riêng trong MongoDB.
                  </span>
                  <button
                    type="submit"
                    disabled={uploading || bulkRawText.trim().length < 15 || !serviceOnline}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListPlus className="w-4 h-4" />}
                    <span>{uploading ? 'Đang nạp hàng loạt...' : 'Nạp hàng loạt vào Kho AI'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Danh sách tài liệu (Dual-View: Cards trên Mobile, Table trên Desktop) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                Danh sách tài liệu trong MongoDB ({documents.length})
              </h2>
              <button
                type="button"
                onClick={loadAll}
                className="p-2 max-md:w-11 max-md:h-11 max-md:inline-flex max-md:items-center max-md:justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Làm mới"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#1B4498]' : ''}`} />
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#1B4498]" />
                Đang tải kho tài liệu RAG...
              </div>
            ) : documents.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Chưa có tài liệu nào được nạp vào kho tri thức.
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden p-3 bg-slate-50/70">
                  <MobileCardList columns={docMobileColumns} data={documents} keyField="id" />
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                        <th className="py-3 px-4">Tài liệu</th>
                        <th className="py-3 px-3">Danh mục</th>
                        <th className="py-3 px-3">Phạm vi (RBAC)</th>
                        <th className="py-3 px-3 text-center">Số đoạn (Chunks)</th>
                        <th className="py-3 px-3 text-center">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {documents.map((doc) => {
                        const scopeMeta = getScopeMeta(doc.access_scope);
                        return (
                          <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-4 max-w-xs">
                              <div className="font-bold text-slate-900">{doc.title}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {doc.file_name || doc.doc_key} • <span className="uppercase">{doc.file_type}</span> • {(doc.char_count || 0).toLocaleString('vi-VN')} ký tự
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                                {getCategoryLabel(doc.category)}
                              </span>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${scopeMeta.badge}`}>
                                <Shield className="w-3 h-3" />
                                {scopeMeta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center font-mono font-bold text-[#1B4498]">
                              {doc.chunk_count}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {doc.status === 'failed' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  <AlertCircle className="w-3 h-3" /> Lỗi nạp
                                </span>
                              ) : doc.is_active ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3" /> Đang hoạt động
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                                  Đang tạm tắt
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(doc)}
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Chỉnh sửa trực tiếp nội dung văn bản & re-index"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleViewChunks(doc)}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title="Xem các đoạn văn bản đã cắt trong MongoDB"
                                >
                                  <Eye className="w-3.5 h-3.5" /> Chunks
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleDoc(doc)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                  title={doc.is_active ? 'Tạm ẩn khỏi AI' : 'Kích hoạt lại trong AI'}
                                >
                                  <Power className="w-3.5 h-3.5" /> {doc.is_active ? 'Tắt' : 'Bật'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDoc(doc)}
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                  title="Xóa tài liệu"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GIÁM SÁT LIMIT & CẤU HÌNH AI (QuotaGuard + ChatbotConfig MongoDB) */}
      {activeTab === 'quota' && (
        <div className="space-y-5">
          {/* Bảng giám sát RPM / RPD / Cooldown theo Model */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Giám sát Hạn mức Model AI &amp; QuotaGuard (Thời gian thực)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Theo dõi RPM, RPD, lỗi 429, RAM Cache ({modelLimits?.summary?.cache_size ?? 0} mục • {modelLimits?.summary?.cache_hits ?? 0} cache hits) và Cooldown.
                </p>
              </div>
              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResetCache}
                  disabled={!serviceOnline}
                  className="min-h-[38px] max-md:min-h-[44px] px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-[#1B4498] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" /> Xóa RAM Cache
                </button>
                <button
                  type="button"
                  onClick={handleClearCooldowns}
                  disabled={!serviceOnline}
                  className="min-h-[38px] max-md:min-h-[44px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Gỡ Cooldown
                </button>
                <button
                  type="button"
                  onClick={loadQuotaAndConfig}
                  className="min-h-[38px] max-md:min-h-[44px] max-md:min-w-[44px] max-md:inline-flex max-md:items-center max-md:justify-center px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Làm mới"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingQuota ? 'animate-spin text-[#1B4498]' : ''}`} />
                </button>
              </div>
            </div>

            {/* Mobile Cards (< md) */}
            <div className="md:hidden p-3 bg-slate-50/70">
              {(modelLimits?.models || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {loadingQuota ? 'Đang tải thông số hạn mức...' : 'Chưa kết nối được dịch vụ AI để đọc Quota.'}
                </div>
              ) : (
                <MobileCardList columns={modelMobileColumns} data={modelLimits.models} keyField="key" />
              )}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                    <th className="py-3 px-4">Nhà cung cấp &amp; Model</th>
                    <th className="py-3 px-3 text-center">RPM (Phút)</th>
                    <th className="py-3 px-3 text-center">RPD (Ngày)</th>
                    <th className="py-3 px-3 text-center">Tổng lượt</th>
                    <th className="py-3 px-3 text-center">Lỗi 429</th>
                    <th className="py-3 px-4 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(modelLimits?.models || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        {loadingQuota ? 'Đang tải thông số hạn mức...' : 'Chưa kết nối được dịch vụ AI để đọc Quota.'}
                      </td>
                    </tr>
                  ) : (
                    modelLimits.models.map((m) => (
                      <tr key={m.key} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 uppercase">{m.provider}</div>
                          <div className="text-[11px] font-mono text-slate-500">{m.model}</div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                          {m.rpm_used} / {m.rpm_limit ?? '∞'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-[#1B4498]">
                          {m.rpd_used} / {m.rpd_limit ?? '∞'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-slate-700">{m.total_calls}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-rose-600">{m.rate_limit_errors}</td>
                        <td className="py-3 px-4 text-right">
                          {m.status === 'cooldown' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Cooldown {m.cooldown_remaining_sec}s
                            </span>
                          ) : m.status === 'ready' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Sẵn sàng
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                              Chưa cấu hình key
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Form Cấu hình AI động (Lưu trong MongoDB chatbot_configs & áp dụng nóng) */}
          <form onSubmit={handleSaveAiConfig} className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Cấu hình Vận hành AI (MongoDB <code>chatbot_configs</code>)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thay đổi nhà cung cấp ưu tiên, model, giới hạn token và thời gian cache trực tiếp mà không cần khởi động lại máy chủ.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Chế độ chọn LLM ưu tiên</label>
                <select
                  value={aiConfig.default_provider}
                  onChange={(e) => setAiConfig((p) => ({ ...p, default_provider: e.target.value }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800"
                >
                  <option value="auto">Tự động (Groq → Gemini → OpenAI → Extractive)</option>
                  <option value="groq">Ưu tiên Groq</option>
                  <option value="gemini">Ưu tiên Google Gemini</option>
                  <option value="openai">Ưu tiên OpenAI</option>
                  <option value="extractive">Chế độ trích xuất cục bộ (0 API)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Model Groq</label>
                <input
                  type="text"
                  value={aiConfig.groq_model || ''}
                  onChange={(e) => setAiConfig((p) => ({ ...p, groq_model: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Model Gemini chính</label>
                <input
                  type="text"
                  value={aiConfig.gemini_model || ''}
                  onChange={(e) => setAiConfig((p) => ({ ...p, gemini_model: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Max Output Tokens (128–2048)</label>
                <input
                  type="number"
                  min={128}
                  max={2048}
                  value={aiConfig.max_output_tokens ?? 650}
                  onChange={(e) => setAiConfig((p) => ({ ...p, max_output_tokens: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Thời gian RAM Cache (giây)</label>
                <input
                  type="number"
                  min={0}
                  max={3600}
                  value={aiConfig.cache_ttl_seconds ?? 300}
                  onChange={(e) => setAiConfig((p) => ({ ...p, cache_ttl_seconds: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Giới hạn Cohere Rerank / ngày</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={aiConfig.cohere_max_per_day ?? 30}
                  onChange={(e) => setAiConfig((p) => ({ ...p, cohere_max_per_day: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingConfig}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingConfig ? 'Đang lưu & áp dụng...' : 'Lưu cấu hình & Áp dụng nóng'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: TRẠM TEST THỬ RAG */}
      {activeTab === 'sandbox' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Trạm Kiểm thử Truy xuất Vector + Từ khóa theo Vai trò (RBAC Sandbox)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Giả lập câu hỏi ở từng vai trò để kiểm tra chính xác đoạn tài liệu nào được truy xuất từ ChromaDB và xác minh không rò rỉ tài liệu nội bộ.
            </p>
          </div>

          <form onSubmit={handleTestSearch} className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={testRole}
              onChange={(e) => setTestRole(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm font-semibold text-slate-800 sm:w-48"
            >
              {Object.entries(ROLE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>Vai trò: {label}</option>
              ))}
            </select>
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="Nhập câu hỏi cần kiểm tra đoạn tài liệu khớp..."
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
            />
            <button
              type="submit"
              disabled={testingSearch || !serviceOnline}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              {testingSearch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Kiểm thử truy xuất</span>
            </button>
          </form>

          {testResults && (
            <div className="space-y-3 pt-2">
              {testResults.nlp_analysis && (
                <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 text-xs flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1B4498]">Phân tích Tiếng Việt:</span>
                  {(testResults.nlp_analysis.detected_intents || []).map((intent) => (
                    <span key={intent} className="px-2 py-0.5 rounded-md bg-[#1B4498] text-white font-bold text-[10px]">
                      Intent: {getCategoryLabel(intent)}
                    </span>
                  ))}
                  {(testResults.nlp_analysis.compounds || []).map((tok, i) => (
                    <span key={`${tok}-${i}`} className="px-2 py-0.5 rounded-md bg-white border border-blue-200 text-slate-700 font-mono text-[10px]">
                      {tok}
                    </span>
                  ))}
                  {testResults.nlp_analysis.year && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[10px]">
                      Năm: {testResults.nlp_analysis.year}
                    </span>
                  )}
                </div>
              )}

              <div className="text-xs font-semibold text-slate-600 flex items-center flex-wrap gap-2">
                <span>Phạm vi được phép đọc:</span>
                {(testResults.allowed_scopes || []).map((sc) => (
                  <span key={sc} className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1B4498] font-bold text-[11px] border border-blue-200">
                    {sc}
                  </span>
                ))}
                <span className="ml-auto text-slate-500">Tìm thấy <b>{(testResults.results || []).length}</b> đoạn</span>
              </div>

              {(testResults.results || []).length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                  Không tìm thấy đoạn văn bản nào phù hợp trong phạm vi quyền của vai trò này.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {testResults.results.map((item, idx) => (
                    <div key={`${item.vector_id}-${idx}`} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="font-bold text-xs sm:text-sm text-[#1B4498]">
                          #{idx + 1} • {item.title}
                        </div>
                        <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-mono">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            Tổng: {Math.round(item.score * 100)}%
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            Semantic: {Math.round(item.semantic_score * 100)}%
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            Keyword: {Math.round(item.lexical_score * 100)}%
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1B4498] font-bold">
                            scope: {item.access_scope}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Mục: {item.section_heading} • Vector ID: <code>{item.vector_id}</code>
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-lg border border-slate-200/80">
                        {item.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LỊCH SỬ HỎI ĐÁP & PHẢN HỒI */}
      {activeTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Nhật ký Hỏi đáp Toàn hệ thống ({logs.length})
            </h2>
            <div className="flex items-center flex-wrap gap-2">
              <select
                value={logRoleFilter}
                onChange={(e) => setLogRoleFilter(e.target.value)}
                className="min-h-[38px] max-md:min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <option value="all">Mọi vai trò</option>
                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
              <select
                value={logFeedbackFilter}
                onChange={(e) => setLogFeedbackFilter(e.target.value)}
                className="min-h-[38px] max-md:min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <option value="all">Mọi đánh giá</option>
                <option value="1">Hữu ích (👍)</option>
                <option value="-1">Chưa đạt (👎)</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Chưa có lịch sử hỏi đáp nào phù hợp bộ lọc.
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="p-4 space-y-2 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-center justify-between flex-wrap gap-2 text-[11px]">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1B4498] font-bold border border-blue-200">
                        {ROLE_LABELS[log.user_role] || log.user_role}
                      </span>
                      {log.username && <span className="font-mono text-slate-500">@{log.username}</span>}
                      {log.used_live_context ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                          + Live MySQL
                        </span>
                      ) : null}
                      <span className="text-slate-400">
                        • {log.provider_used || 'extractive'} • {log.latency_ms || 0}ms
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {log.feedback === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                          <ThumbsUp className="w-3 h-3" /> Hữu ích
                        </span>
                      )}
                      {log.feedback === -1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                          <ThumbsDown className="w-3 h-3" /> Cần cải thiện
                        </span>
                      )}
                      <span className="text-slate-400">
                        {log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : ''}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-slate-900">
                    Q: {log.question || log.session_title}
                  </div>
                  <div className="text-xs text-slate-600 line-clamp-3 whitespace-pre-wrap bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    {log.answer}
                  </div>
                  {log.citations?.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5">
                      {log.citations.map((c, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                          📄 {c.title} ({Math.round((c.score || 0) * 100)}%)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modal Xem chi tiết các Chunks lưu trong bảng rag_document_chunks */}
      {chunkModal.open && (
        <div
          onClick={() => setChunkModal({ open: false, loading: false, doc: null, chunks: [] })}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Các đoạn văn bản (Chunks): {chunkModal.doc?.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đọc trực tiếp từ MongoDB collection <code>rag_document_chunks</code> ({chunkModal.chunks.length} đoạn)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChunkModal({ open: false, loading: false, doc: null, chunks: [] })}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3">
              {chunkModal.loading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#1B4498]" />
                  Đang nạp danh sách đoạn văn bản...
                </div>
              ) : chunkModal.chunks.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">Không có đoạn văn bản nào.</div>
              ) : (
                chunkModal.chunks.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-1.5">
                    <div className="flex items-center justify-between flex-wrap gap-2 text-[11px]">
                      <span className="font-bold text-[#1B4498]">
                        Đoạn #{c.chunk_index + 1} • {c.section_heading || 'Nội dung chung'}
                      </span>
                      <span className="font-mono text-slate-500">
                        {c.char_count} ký tự • {c.vector_id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-xl border border-slate-100">
                      {c.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Chỉnh sửa trực tiếp nội dung văn bản (kể cả văn bản đã bóc từ PDF/DOCX) */}
      {editModal.open && (
        <div
          onClick={() => !editModal.saving && setEditModal((p) => ({ ...p, open: false }))}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in"
        >
          <form
            onSubmit={handleSaveEditDoc}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Chỉnh sửa trực tiếp mục tri thức
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sau khi lưu, hệ thống tự cập nhật MongoDB và cắt đoạn đánh chỉ mục lại kho Vector ngay lập tức.
                </p>
              </div>
              <button
                type="button"
                disabled={editModal.saving}
                onClick={() => setEditModal((p) => ({ ...p, open: false }))}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề hiển thị *</label>
                  <input
                    type="text"
                    value={editModal.title}
                    onChange={(e) => setEditModal((p) => ({ ...p, title: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Danh mục</label>
                  <select
                    value={editModal.category}
                    onChange={(e) => setEditModal((p) => ({ ...p, category: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phạm vi quyền truy cập (RBAC)</label>
                  <select
                    value={editModal.access_scope}
                    onChange={(e) => setEditModal((p) => ({ ...p, access_scope: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800"
                  >
                    {SCOPE_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung văn bản ({(editModal.content || '').length.toLocaleString('vi-VN')} ký tự) *
                </label>
                <textarea
                  rows={12}
                  value={editModal.content}
                  onChange={(e) => setEditModal((p) => ({ ...p, content: e.target.value }))}
                  className="w-full p-3.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono text-slate-800 leading-relaxed focus:outline-none focus:border-[#1B4498]"
                />
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={editModal.saving}
                onClick={() => setEditModal((p) => ({ ...p, open: false }))}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={editModal.saving}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                {editModal.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{editModal.saving ? 'Đang lưu & re-index...' : 'Lưu & Đánh chỉ mục lại'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
