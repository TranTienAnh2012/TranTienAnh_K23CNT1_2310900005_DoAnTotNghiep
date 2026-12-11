import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Sparkles,
  Upload,
  X
} from 'lucide-react';
import toast from '../../utils/notify';
import { teacherService } from '../../services/teacherService';

const MAX_QUESTIONS = 500;
const PREVIEW_PAGE_SIZE = 15;

const SAMPLE_PASTE_TEXT = `Câu 1: Trong hệ quản trị CSDL MySQL, câu lệnh nào dùng để lấy dữ liệu từ bảng? (1 điểm)
*A. SELECT
B. UPDATE
C. DELETE
D. INSERT
Giải thích: Lệnh SELECT dùng để truy vấn dữ liệu.

Câu 2: Những công nghệ nào sau đây thuộc hệ sinh thái NoSQL?
A. MongoDB
B. Redis
C. MySQL
D. Oracle
Đáp án: A, B

Câu 3: [Tự luận] Trình bày ngắn gọn vai trò của khóa ngoại (Foreign Key) trong cơ sở dữ liệu quan hệ. (2 điểm)`;

const QUICK_TOPIC_SEEDS = [
  {
    q: 'Trong kiến trúc phân tầng SOLID, nguyên lý Single Responsibility Principle (SRP) yêu cầu mỗi module nên có:',
    opts: ['Một lý do duy nhất để thay đổi', 'Nhiều cơ sở dữ liệu cùng lúc', 'Ít nhất 5 hàm xử lý chung', 'Không cần viết unit test'],
    ans: ['A']
  },
  {
    q: 'Trong thiết kế hệ thống Polyglot Persistence, MongoDB thường được ưu tiên lưu loại dữ liệu nào?',
    opts: ['Dữ liệu tài chính cần khóa giao dịch ACID chặt', 'Log thời gian thực, nháp bài làm và tài liệu JSON linh hoạt', 'Bảng lương nhân sự cố định', 'Số dư ngân hàng'],
    ans: ['B']
  },
  {
    q: 'Giao thức HTTP trả về mã trạng thái nào khi người dùng chưa đăng nhập hoặc token hết hạn?',
    opts: ['200 OK', '201 Created', '401 Unauthorized', '404 Not Found'],
    ans: ['C']
  },
  {
    q: 'Thuật toán Cosine Similarity trong nhận diện khuôn mặt Face AI dùng để đo:',
    opts: ['Độ phân giải màn hình', 'Góc tương đồng giữa 2 vector đặc trưng khuôn mặt', 'Dung lượng ổ cứng máy chủ', 'Tốc độ đường truyền mạng'],
    ans: ['B']
  },
  {
    q: 'Chỉ mục (Index) trong MySQL và MongoDB giúp cải thiện chủ yếu thao tác nào?',
    opts: ['Tốc độ truy vấn tìm kiếm dữ liệu', 'Giảm dung lượng đĩa về 0', 'Mã hóa mật khẩu người dùng', 'Nén hình ảnh JPEG'],
    ans: ['A']
  }
];

function buildQuickBatchQuestions(count, prefix = 'Câu hỏi ngân hàng nhanh') {
  const safeCount = Math.max(1, Math.min(MAX_QUESTIONS, Number(count) || 50));
  const now = Date.now().toString(36);
  const items = [];
  for (let i = 0; i < safeCount; i++) {
    const seed = QUICK_TOPIC_SEEDS[i % QUICK_TOPIC_SEEDS.length];
    items.push({
      question_id: `fast_${now}_${i + 1}`,
      type: 'SingleChoice',
      content: `[${prefix} #${i + 1}] ${seed.q}`,
      options: seed.opts.map((txt, idx) => ({ key: String.fromCharCode(65 + idx), text: txt })),
      correct_answers: [...seed.ans],
      points: 1,
      explanation: '',
      order: i + 1
    });
  }
  return items;
}

export default function QuestionBulkImportModal({ existingCount = 0, onClose, onApply }) {
  const [sourceTab, setSourceTab] = useState('text'); // 'text' | 'file' | 'preset'
  const [maxLimit, setMaxLimit] = useState(100);
  const [importMode, setImportMode] = useState(existingCount > 0 ? 'append' : 'replace');

  // Text input state
  const [rawText, setRawText] = useState('');

  // File input state
  const [selectedFile, setSelectedFile] = useState(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const fileInputRef = useRef(null);

  // Quick batch preset state
  const [presetCount, setPresetCount] = useState(50);
  const [presetPrefix, setPresetPrefix] = useState('Kiến thức chuyên ngành');

  // Parse result & preview state
  const [parsing, setParsing] = useState(false);
  const [report, setReport] = useState(null);
  const [excludedIds, setExcludedIds] = useState(new Set());
  const [previewPage, setPreviewPage] = useState(1);

  const parsedQuestions = report?.questions || [];
  const selectedQuestions = useMemo(
    () => parsedQuestions.filter((q) => !excludedIds.has(q.question_id)),
    [parsedQuestions, excludedIds]
  );

  const totalPreviewPages = Math.max(1, Math.ceil(parsedQuestions.length / PREVIEW_PAGE_SIZE));
  const pagedPreview = useMemo(() => {
    const start = (previewPage - 1) * PREVIEW_PAGE_SIZE;
    return parsedQuestions.slice(start, start + PREVIEW_PAGE_SIZE);
  }, [parsedQuestions, previewPage]);

  const handleParseText = async () => {
    if (!rawText.trim()) {
      toast.error('Vui lòng dán nội dung câu hỏi trước khi phân tích.');
      return;
    }
    setParsing(true);
    try {
      const fd = new FormData();
      fd.append('raw_text', rawText);
      fd.append('max_questions', String(maxLimit));
      const res = await teacherService.parseOnlineQuestions(fd);
      const data = res?.data;
      setReport(data || null);
      setExcludedIds(new Set());
      setPreviewPage(1);
      if (data?.questions?.length > 0) {
        toast.success(`Đã phân tích thành công ${data.questions.length} câu hỏi!`);
      } else {
        toast.error('Không tìm thấy câu hỏi hợp lệ. Hãy kiểm tra lại định dạng văn bản.');
      }
    } catch (err) {
      toast.error(err.message || 'Lỗi phân tích văn bản câu hỏi.');
    } finally {
      setParsing(false);
    }
  };

  const handleParseFile = async (fileObj) => {
    const targetFile = fileObj || selectedFile;
    if (!targetFile) {
      toast.error('Vui lòng chọn file Excel, PDF, Word hoặc TXT.');
      return;
    }
    setParsing(true);
    try {
      const fd = new FormData();
      fd.append('file', targetFile);
      fd.append('max_questions', String(maxLimit));
      const res = await teacherService.parseOnlineQuestions(fd);
      const data = res?.data;
      setReport(data || null);
      setExcludedIds(new Set());
      setPreviewPage(1);
      if (data?.questions?.length > 0) {
        toast.success(`Đã trích xuất ${data.questions.length} câu hỏi từ "${targetFile.name}"!`);
      } else {
        toast.error('Không trích xuất được câu hỏi từ file này.');
      }
    } catch (err) {
      toast.error(err.message || 'Lỗi đọc file câu hỏi.');
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSelectedFile(f);
    handleParseFile(f);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await teacherService.downloadQuestionTemplate();
      const url = window.URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Mau_Ngan_Hang_Cau_Hoi_SmartEdu.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã tải file Excel mẫu (hỗ trợ nhập tới 500 câu).');
    } catch (err) {
      toast.error(err.message || 'Không thể tải file Excel mẫu.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleGeneratePreset = (countOverride = presetCount) => {
    const safeCount = Math.max(1, Math.min(MAX_QUESTIONS, Number(countOverride) || 50));
    setPresetCount(safeCount);
    const qs = buildQuickBatchQuestions(safeCount, presetPrefix.trim() || 'Câu hỏi nhanh');
    setReport({
      questions: qs,
      source_type: 'preset',
      max_limit: MAX_QUESTIONS,
      stats: {
        total: qs.length,
        single_choice: qs.length,
        multiple_choice: 0,
        essay: 0,
        missing_answer_count: 0,
        truncated_count: 0
      },
      warnings: []
    });
    setExcludedIds(new Set());
    setPreviewPage(1);
    toast.success(`Đã tạo sẵn bộ ${qs.length} câu hỏi mẫu — bấm "Nạp vào đề" để áp dụng!`);
  };

  const toggleExclude = (qid) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      return next;
    });
  };

  const handleConfirmApply = () => {
    if (selectedQuestions.length === 0) {
      toast.error('Chưa có câu hỏi nào được chọn để nạp vào đề.');
      return;
    }

    if (importMode === 'append') {
      const remainingSlots = Math.max(0, MAX_QUESTIONS - existingCount);
      if (remainingSlots === 0) {
        toast.error(`Đề thi đã đạt giới hạn tối đa ${MAX_QUESTIONS} câu. Hãy chọn chế độ "Thay thế toàn bộ" hoặc xóa bớt câu cũ.`);
        return;
      }
      if (selectedQuestions.length > remainingSlots) {
        toast.info(`Đã tự động lấy ${remainingSlots} câu đầu tiên để không vượt giới hạn ${MAX_QUESTIONS} câu.`);
        onApply(selectedQuestions.slice(0, remainingSlots), 'append');
        onClose();
        return;
      }
    }

    onApply(selectedQuestions.slice(0, MAX_QUESTIONS), importMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">Nạp nhanh Ngân hàng Câu hỏi</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-[#1B4498] text-xs font-bold">
                Tối đa {MAX_QUESTIONS} câu
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Dán văn bản trực tiếp hoặc tải file Excel (.xlsx/.xls/.csv), PDF (.pdf), Word (.docx) — hiện đề có{' '}
              <strong>{existingCount}/{MAX_QUESTIONS}</strong> câu.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-slate-200">
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Top controls: Source Tabs + Limit Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSourceTab('text')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  sourceTab === 'text' ? 'bg-white text-[#1B4498] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-4 h-4" />
                Dán văn bản (Text)
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('file')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  sourceTab === 'file' ? 'bg-white text-[#1B4498] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                Tải File (Excel / PDF / Word)
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('preset')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  sourceTab === 'preset' ? 'bg-white text-[#1B4498] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-4 h-4" />
                Nạp nhanh 50–500 câu
              </button>
            </div>

            {sourceTab !== 'preset' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600 whitespace-nowrap">Giới hạn nạp:</span>
                {[50, 100, 200, 500].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMaxLimit(num)}
                    className={`px-2.5 py-1 rounded-lg font-bold border transition ${
                      maxLimit === num
                        ? 'bg-[#1B4498] text-white border-[#1B4498]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* TAB 1: PASTE TEXT */}
          {sourceTab === 'text' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
                <div>
                  <strong className="text-[#1B4498]">Hỗ trợ nhận diện thông minh:</strong> Dạng{' '}
                  <code className="bg-white px-1.5 py-0.5 rounded border">Câu 1: ...</code> /{' '}
                  <code className="bg-white px-1.5 py-0.5 rounded border">*A. Đáp án đúng</code> hoặc dòng{' '}
                  <code className="bg-white px-1.5 py-0.5 rounded border">Đáp án: A, B</code> hoặc{' '}
                  <code className="bg-white px-1.5 py-0.5 rounded border">BẢNG ĐÁP ÁN</code> ở cuối văn bản.
                </div>
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_PASTE_TEXT)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-[#1B4498] font-bold hover:bg-blue-50 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Chèn văn bản mẫu
                </button>
              </div>

              <textarea
                rows={9}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Dán toàn bộ danh sách câu hỏi từ Word, PDF hoặc Google Docs vào đây (hỗ trợ 50, 100 đến tối đa 500 câu)..."
                className="w-full rounded-xl border border-slate-300 p-3.5 text-sm font-mono text-slate-800 focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 focus:outline-none"
              />

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Độ dài văn bản: {rawText.length.toLocaleString('vi-VN')} ký tự • Giới hạn phân tích: tối đa {maxLimit} câu
                </span>
                <button
                  type="button"
                  onClick={handleParseText}
                  disabled={parsing || !rawText.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-bold hover:bg-[#15367a] disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  {parsing ? 'Đang phân tích...' : 'Phân tích câu hỏi'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: FILE UPLOAD (EXCEL / PDF / WORD / TXT) */}
          {sourceTab === 'file' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-700">
                  <strong className="text-emerald-800">Mẹo nhập 50–500 câu cực nhanh không sai định dạng:</strong> Tải file
                  Excel mẫu chuẩn SmartEdu, điền hoặc dán câu hỏi vào rồi tải lên. Hệ thống cũng đọc trực tiếp file{' '}
                  <strong>PDF (.pdf)</strong>, <strong>Word (.docx)</strong>, <strong>CSV (.csv)</strong> và{' '}
                  <strong>TXT</strong>.
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 shrink-0 disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingTemplate ? 'Đang tạo file...' : 'Tải Excel mẫu (.xlsx)'}
                </button>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#1B4498] bg-slate-50/70 hover:bg-blue-50/30 p-8 text-center cursor-pointer transition"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.xlsm,.csv,.pdf,.docx,.txt,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="w-10 h-10 text-[#1B4498] mx-auto mb-2.5" />
                <div className="text-sm font-bold text-slate-900">
                  {selectedFile ? `Đã chọn: ${selectedFile.name}` : 'Nhấn để chọn file Excel, PDF, Word hoặc TXT'}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Hỗ trợ .xlsx, .xls, .csv, .pdf, .docx, .txt, .json (tối đa 15MB • tối đa {maxLimit} câu)
                </p>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleParseFile(selectedFile);
                    }}
                    disabled={parsing}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4498] text-white text-xs font-bold hover:bg-[#15367a]"
                  >
                    {parsing ? 'Đang trích xuất file...' : `Phân tích lại (tối đa ${maxLimit} câu)`}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: QUICK BATCH GENERATOR (50 / 100 / 200 / 500) */}
          {sourceTab === 'preset' && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Tạo nhanh bộ câu hỏi hàng loạt (50 / 100 / đến 500 câu)</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Dùng để khởi tạo nhanh khung đề 50–500 câu hỏi (hoặc kiểm thử khả năng tải đề lớn) rồi chỉnh sửa từng câu trực tiếp.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nhãn chủ đề / Chương</label>
                  <input
                    type="text"
                    value={presetPrefix}
                    onChange={(e) => setPresetPrefix(e.target.value)}
                    placeholder="VD: Ôn tập Giữa kỳ CNTT"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số lượng câu muốn tạo (1 – {MAX_QUESTIONS})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={MAX_QUESTIONS}
                    value={presetCount}
                    onChange={(e) => setPresetCount(Math.max(1, Math.min(MAX_QUESTIONS, Number(e.target.value) || 1)))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-[#1B4498]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[50, 100, 200, 500].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleGeneratePreset(n)}
                    className="px-4 py-2 rounded-xl bg-white border border-blue-300 text-[#1B4498] text-xs font-bold hover:bg-[#1B4498] hover:text-white transition"
                  >
                    + Nạp nhanh {n} câu
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleGeneratePreset(presetCount)}
                  className="px-4 py-2 rounded-xl bg-[#1B4498] text-white text-xs font-bold hover:bg-[#15367a]"
                >
                  Tạo đúng {presetCount} câu
                </button>
              </div>
            </div>
          )}

          {/* PREVIEW PANEL */}
          {report && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-[#1B4498] font-bold">
                    Đã nhận diện: {report.stats?.total || 0} câu
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                    1 đáp án: {report.stats?.single_choice || 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold">
                    Nhiều đáp án: {report.stats?.multiple_choice || 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                    Tự luận: {report.stats?.essay || 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold">
                    Sẽ nạp: {selectedQuestions.length} câu
                  </span>
                </div>

                {/* Append vs Replace */}
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                    />
                    Thêm nối tiếp
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    Thay thế toàn bộ
                  </label>
                </div>
              </div>

              {report.warnings?.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-1 text-xs text-amber-800">
                  {report.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {parsedQuestions.length > 0 && (
                <>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {pagedPreview.map((q, idx) => {
                        const globalNum = (previewPage - 1) * PREVIEW_PAGE_SIZE + idx + 1;
                        const included = !excludedIds.has(q.question_id);
                        const missingAns = q.type !== 'Essay' && (!q.correct_answers || q.correct_answers.length === 0);
                        return (
                          <div
                            key={q.question_id}
                            className={`px-3.5 py-2.5 flex items-start gap-3 text-xs ${
                              included ? 'bg-white' : 'bg-slate-50 opacity-55'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={included}
                              onChange={() => toggleExclude(q.question_id)}
                              className="mt-1 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                <span className="font-bold text-[#1B4498]">Câu {globalNum}</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                                  {q.type === 'Essay' ? 'Tự luận' : q.type === 'MultipleChoice' ? 'Nhiều đáp án' : '1 đáp án'}
                                </span>
                                <span className="text-slate-400">• {q.points}đ</span>
                                {q.type !== 'Essay' &&
                                  (missingAns ? (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold">
                                      Thiếu đáp án đúng
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                      Đáp án: {q.correct_answers.join(', ')}
                                    </span>
                                  ))}
                              </div>
                              <div className="text-slate-800 font-medium line-clamp-2">{q.content}</div>
                              {q.options?.length > 0 && (
                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                  {q.options.map((o) => `${o.key}. ${o.text}`).join('   |   ')}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {totalPreviewPages > 1 && (
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>
                        Đang xem trang <strong>{previewPage}/{totalPreviewPages}</strong> ({parsedQuestions.length} câu)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={previewPage <= 1}
                          onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" /> Trước
                        </button>
                        <button
                          type="button"
                          disabled={previewPage >= totalPreviewPages}
                          onClick={() => setPreviewPage((p) => Math.min(totalPreviewPages, p + 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Sau <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Giới hạn toàn hệ thống: tối đa <strong>{MAX_QUESTIONS} câu hỏi</strong> / bài kiểm tra (lưu trên MongoDB).
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-100"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleConfirmApply}
              disabled={selectedQuestions.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1B4498] text-white text-sm font-bold hover:bg-[#15367a] disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              Nạp {selectedQuestions.length} câu vào đề
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
