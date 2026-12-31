import React, { useState, useRef, useMemo, useEffect } from 'react';
import { facultyService } from '../../services/facultyService';
import toast from '../../utils/notify';
import {
  X,
  Upload,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Download,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Plus,
  Loader2,
  ArrowLeft,
  Search,
  Layers,
  Check
} from 'lucide-react';

const METHOD_LABELS = {
  spreadsheet: 'Đọc bảng Excel / CSV chuẩn',
  json: 'Đọc cấu trúc JSON',
  html_table: 'Trích xuất bảng từ trang Web (HTML)',
  pdf_table: 'Trích xuất bảng trực tiếp từ PDF',
  markdown_table: 'Đọc bảng Markdown',
  tsv_text: 'Đọc dữ liệu phân tách Tab',
  text_regex: 'Nhận diện dòng học phần văn bản',
  ai_groq: 'Trích xuất thông minh bằng AI (Groq)'
};

const KHOI_OPTIONS = [
  { value: 'DaiCuong', label: 'Đại cương' },
  { value: 'CoSoNganh', label: 'Cơ sở ngành' },
  { value: 'ChuyenNganh', label: 'Chuyên ngành' },
  { value: 'TotNghiep', label: 'Tốt nghiệp' }
];

export default function CurriculumFileImportModal({
  isOpen,
  onClose,
  onImported,
  defaultMode = 'create_new', // 'create_new' | 'append_existing'
  targetCurriculum = null,
  curriculums = [],
  majors = [],
  faculties = []
}) {
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1); // 1: Upload & Mode, 2: Preview & Edit & Commit
  const [mode, setMode] = useState(defaultMode);
  const [selectedTargetId, setSelectedTargetId] = useState(targetCurriculum?.id || '');
  const [dragActive, setDragActive] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Dữ liệu sau khi parse
  const [parseResult, setParseResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [searchRow, setSearchRow] = useState('');
  const [autoCreateSubjects, setAutoCreateSubjects] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(true);

  // Thông tin khung CTĐT mới (khi mode = create_new)
  const [metaForm, setMetaForm] = useState({
    khoa_id: '',
    nganh_hoc_id: '',
    chuyen_nganh: 'Chuyên Ngành Chính',
    he_dao_tao: 'Đại học chính quy 25',
    khoa_tuyen_sinh: '2024',
    nam_ban_hanh: new Date().getFullYear(),
    ma_ctdt: '',
    ten_ctdt: '',
    quyet_dinh_ban_hanh: '',
    tong_tin_chi_yeu_cau: 135
  });

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setMode(targetCurriculum ? 'append_existing' : defaultMode);
    setSelectedTargetId(targetCurriculum?.id || curriculums[0]?.id || '');
    setErrorMsg('');
    setParseResult(null);
    setRows([]);
    setSearchRow('');

    const firstMajor = majors[0];
    const firstFac = faculties[0];
    const defaultKhoa = firstMajor?.khoa_id || firstFac?.id || '';
    const majorCode = firstMajor?.ma_nganh || 'CNTT';
    const majorName = firstMajor?.ten_nganh || 'Công nghệ thông tin';
    const cohort = '2024';

    setMetaForm({
      khoa_id: defaultKhoa,
      nganh_hoc_id: firstMajor?.id || '',
      chuyen_nganh: 'Chuyên Ngành Chính',
      he_dao_tao: 'Đại học chính quy 25',
      khoa_tuyen_sinh: cohort,
      nam_ban_hanh: new Date().getFullYear(),
      ma_ctdt: `CTDT_${majorCode}_${cohort}`,
      ten_ctdt: `Chương trình Đào tạo Đại học Chính quy ngành ${majorName} Khóa ${cohort}`,
      quyet_dinh_ban_hanh: '',
      tong_tin_chi_yeu_cau: 135
    });
  }, [isOpen, defaultMode, targetCurriculum, majors, faculties, curriculums]);

  const selectedRows = useMemo(() => rows.filter((r) => r._selected !== false), [rows]);

  const filteredRows = useMemo(() => {
    if (!searchRow.trim()) return rows;
    const q = searchRow.trim().toLowerCase();
    return rows.filter(
      (r) =>
        String(r.ma_mon || '').toLowerCase().includes(q) ||
        String(r.ten_mon || '').toLowerCase().includes(q) ||
        String(r.dieu_kien_tien_quyet || '').toLowerCase().includes(q)
    );
  }, [rows, searchRow]);

  const stats = useMemo(() => {
    const active = selectedRows;
    return {
      total: active.length,
      existing: active.filter((r) => r.match_status === 'existing').length,
      autoCreate: active.filter((r) => r.match_status !== 'existing').length,
      mandatoryCredits: active
        .filter((r) => !r.khong_tinh_tbc && r.loai_hoc_phan === 'BatBuoc')
        .reduce((s, r) => s + (Number(r.so_tin_chi) || 0), 0)
    };
  }, [selectedRows]);

  if (!isOpen) return null;

  const handleDownloadTemplate = async () => {
    try {
      setDownloadingTpl(true);
      const blobData = await facultyService.downloadCurriculumTemplate();
      const blob = blobData instanceof Blob ? blobData : new Blob([blobData]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Mau_CTDT_Khung_NTU.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg('Không thể tải file Excel mẫu: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setDownloadingTpl(false);
    }
  };

  const handleProcessFile = async (file) => {
    if (!file) return;
    setErrorMsg('');
    setParsing(true);
    try {
      const res = await facultyService.parseCurriculumFile(file);
      const payload = res?.data || res;
      if (!res?.success && !payload?.courses) {
        throw new Error(res?.message || 'Không trích xuất được dữ liệu từ tệp này.');
      }

      const parsedCourses = (payload.courses || []).map((c, idx) => ({
        ...c,
        _uid: `row_${idx}_${Date.now()}`,
        _selected: true
      }));

      setParseResult(payload);
      setRows(parsedCourses);

      // Tự động điền metadata nếu file có chứa (Khóa, Hệ, Chuyên ngành, Tổng TC)
      const m = payload.metadata || {};
      if (m.khoa_tuyen_sinh || m.he_dao_tao || m.chuyen_nganh || m.tong_tin_chi_yeu_cau) {
        setMetaForm((prev) => {
          const nextCohort = m.khoa_tuyen_sinh || prev.khoa_tuyen_sinh;
          const matchedMajor =
            (m.chuyen_nganh &&
              majors.find((mj) =>
                mj.ten_nganh.toLowerCase().includes(String(m.chuyen_nganh).toLowerCase()) ||
                String(m.chuyen_nganh).toLowerCase().includes(mj.ten_nganh.toLowerCase())
              )) ||
            majors.find((mj) => String(mj.id) === String(prev.nganh_hoc_id)) ||
            majors[0];

          const majorCode = matchedMajor?.ma_nganh || 'CNTT';
          const majorName = matchedMajor?.ten_nganh || m.chuyen_nganh || 'Công nghệ thông tin';
          return {
            ...prev,
            khoa_id: matchedMajor?.khoa_id || prev.khoa_id,
            nganh_hoc_id: matchedMajor?.id || prev.nganh_hoc_id,
            khoa_tuyen_sinh: nextCohort,
            he_dao_tao: m.he_dao_tao || prev.he_dao_tao,
            chuyen_nganh: m.chuyen_nganh ? prev.chuyen_nganh : prev.chuyen_nganh,
            tong_tin_chi_yeu_cau: m.tong_tin_chi_yeu_cau || prev.tong_tin_chi_yeu_cau,
            ma_ctdt: `CTDT_${majorCode}_${nextCohort}`,
            ten_ctdt: `Chương trình Đào tạo Đại học Chính quy ngành ${majorName} Khóa ${nextCohort}`
          };
        });
      }

      setStep(2);
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể đọc tệp tải lên. Vui lòng thử lại hoặc dùng File Excel mẫu.');
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleProcessFile(file);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleProcessFile(file);
  };

  const handleRowFieldChange = (uid, field, value) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r._uid !== uid) return r;
        const updated = { ...r, [field]: value };
        if (field === 'loai_hoc_phan' && value === 'BatBuoc') {
          updated.nhom_tu_chon = '';
        }
        return updated;
      })
    );
  };

  const handleDeleteRow = (uid) => {
    setRows((prev) => prev.filter((r) => r._uid !== uid));
  };

  const handleAddBlankRow = () => {
    setRows((prev) => [
      {
        _uid: `new_${Date.now()}`,
        _selected: true,
        ma_mon: '',
        ten_mon: '',
        khoi_kien_thuc: 'CoSoNganh',
        hoc_ky_goi_y: 1,
        so_tin_chi: 3,
        so_tiet: 45,
        dieu_kien_tien_quyet: '',
        loai_hoc_phan: 'BatBuoc',
        nhom_tu_chon: '',
        ghi_chu: '',
        khong_tinh_tbc: false,
        match_status: 'new'
      },
      ...prev
    ]);
  };

  const handleMajorOrCohortChange = (newMajorId, newCohort) => {
    const mj = majors.find((m) => String(m.id) === String(newMajorId));
    const majorCode = mj?.ma_nganh || 'CNTT';
    const majorName = mj?.ten_nganh || 'Công nghệ thông tin';
    setMetaForm((prev) => ({
      ...prev,
      khoa_id: mj?.khoa_id || prev.khoa_id,
      nganh_hoc_id: newMajorId,
      khoa_tuyen_sinh: newCohort,
      ma_ctdt: `CTDT_${majorCode}_${newCohort}`,
      ten_ctdt: `Chương trình Đào tạo Đại học Chính quy ngành ${majorName} Khóa ${newCohort}`
    }));
  };

  const handleCommit = async () => {
    setErrorMsg('');
    const validCourses = selectedRows.filter((r) => String(r.ma_mon || '').trim() && String(r.ten_mon || '').trim());
    if (validCourses.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 học phần có đầy đủ Mã học phần và Tên học phần.');
      return;
    }

    if (mode === 'create_new') {
      if (!metaForm.nganh_hoc_id || !metaForm.ma_ctdt.trim() || !metaForm.ten_ctdt.trim() || !metaForm.khoa_tuyen_sinh.trim()) {
        setErrorMsg('Vui lòng điền đầy đủ Ngành đào tạo, Khóa tuyển sinh, Mã CTĐT và Tên CTĐT.');
        return;
      }
    } else if (!selectedTargetId) {
      setErrorMsg('Vui lòng chọn Khung CTĐT đích để nhập học phần.');
      return;
    }

    try {
      setSaving(true);
      const res = await facultyService.commitCurriculumImport({
        mode,
        curriculum_id: mode === 'append_existing' ? Number(selectedTargetId) : null,
        overwrite_existing: overwriteExisting,
        auto_create_subjects: autoCreateSubjects,
        curriculum: metaForm,
        courses: validCourses
      });

      if (res?.success) {
        toast.success(res.message || 'Nhập Chương trình Đào tạo từ tệp thành công!');
        if (onImported) await onImported(res.data);
        onClose();
      } else {
        setErrorMsg(res?.message || 'Không thể lưu dữ liệu CTĐT.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Lỗi khi lưu dữ liệu CTĐT vào hệ thống.');
    } finally {
      setSaving(false);
    }
  };

  const methodText = parseResult?.method?.startsWith('ai_gemini')
    ? 'Trích xuất thông minh bằng AI Vision (Gemini)'
    : METHOD_LABELS[parseResult?.method] || 'Bộ phân tích đa định dạng';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498] text-white flex items-center justify-center shadow-sm shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Nhập Chương trình Đào tạo theo Khóa từ Tệp
              </h2>
              <p className="text-xs text-slate-500">
                Hỗ trợ thông minh Excel, CSV, PDF (kể cả bản scan), Word (.docx), HTML, JSON &amp; Ảnh chụp bảng CTĐT
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: CHỌN CHẾ ĐỘ & UPLOAD FILE */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Chọn chế độ nhập */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('create_new')}
                  className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    mode === 'create_new'
                      ? 'border-[#1B4498] bg-blue-50/50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">Tạo mới Khung CTĐT theo Khóa</span>
                    {mode === 'create_new' && <CheckCircle2 className="w-4 h-4 text-[#1B4498]" />}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Ban hành 1 khung CTĐT hoàn chỉnh mới (tự đọc Khóa, Hệ, Chuyên ngành và toàn bộ học phần từ tệp).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('append_existing')}
                  className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    mode === 'append_existing'
                      ? 'border-[#1B4498] bg-blue-50/50 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">Nhập bổ sung vào Khung CTĐT hiện có</span>
                    {mode === 'append_existing' && <CheckCircle2 className="w-4 h-4 text-[#1B4498]" />}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Thêm hàng loạt hoặc cập nhật danh sách học phần từ tệp vào một khung CTĐT đã ban hành.
                  </p>
                </button>
              </div>

              {mode === 'append_existing' && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Chọn Khung CTĐT đích *</label>
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800 outline-none focus:border-[#1B4498]"
                  >
                    <option value="">-- Chọn khung CTĐT --</option>
                    {curriculums.map((c) => (
                      <option key={c.id} value={c.id}>
                        [{c.ma_ctdt}] {c.ten_ctdt} (Khóa {c.khoa_tuyen_sinh})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Vùng Kéo-Thả File */}
              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => !parsing && fileInputRef.current?.click()}
                className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all cursor-pointer ${
                  dragActive
                    ? 'border-[#1B4498] bg-blue-50/70 scale-[1.01]'
                    : 'border-slate-300 hover:border-[#1B4498] hover:bg-slate-50/80 bg-slate-50/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.pdf,.docx,.html,.htm,.json,.txt,.md,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                />

                {parsing ? (
                  <div className="flex flex-col items-center gap-3 py-4">
                    <Loader2 className="w-10 h-10 text-[#1B4498] animate-spin" />
                    <div className="font-bold text-slate-800 text-sm">
                      Đang phân tích cấu trúc tệp &amp; đối soát Danh mục Môn học...
                    </div>
                    <p className="text-xs text-slate-500 max-w-md">
                      Hệ thống tự nhận diện bảng 12 cột chuẩn NTU (và tự kích hoạt AI Vision nếu bạn tải lên PDF scan hoặc ảnh chụp).
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-blue-100/80 text-[#1B4498] flex items-center justify-center">
                      <Upload className="w-7 h-7" />
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-bold text-slate-900">
                        Kéo thả tệp vào đây hoặc <span className="text-[#1B4498] underline">bấm để chọn tệp</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Dung lượng tối đa 15MB • Tự động nhận diện tiêu đề tiếng Việt &amp; tiếng Anh
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx/.xls/.csv)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                        <FileText className="w-3.5 h-3.5" /> PDF (Bảng &amp; Scan)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-[#1B4498] border border-blue-200 text-[11px] font-semibold">
                        <FileText className="w-3.5 h-3.5" /> Word (.docx) / HTML
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-semibold">
                        <ImageIcon className="w-3.5 h-3.5" /> Ảnh chụp CTĐT (.png/.jpg)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold">
                        JSON / TXT / Markdown
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Thanh tải File Excel mẫu chuẩn NTU */}
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#1B4498] shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700">
                    <div className="font-bold text-[#1B4498]">Chưa có sẵn tệp CTĐT? Dùng ngay biểu mẫu chuẩn 12 cột NTU</div>
                    <p className="text-slate-600 mt-0.5">
                      Gồm sẵn các cột: Mã HP, Tên HP, Khối KT, Kỳ thứ, Tín chỉ, Số tiết, Tiên quyết, Bắt buộc, Tự chọn, Nhóm, Ghi chú, Đề cương. Các môn chưa có trong Danh mục sẽ được hệ thống <strong>tự động khởi tạo</strong>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTpl}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-white hover:bg-blue-50 text-[#1B4498] border border-[#1B4498]/30 font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  {downloadingTpl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Tải Excel mẫu chuẩn NTU</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: XEM TRƯỚC, CHỈNH SỬA INLINE & XÁC NHẬN */}
          {step === 2 && (
            <div className="space-y-4">
              {/* Banner thông tin tệp & thống kê đối soát */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500">Học phần được chọn</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{stats.total} <span className="text-xs font-medium text-slate-400">/ {rows.length}</span></div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="text-[11px] font-semibold text-emerald-700">Đã có trong DM Môn</div>
                  <div className="text-lg font-black text-emerald-700 mt-0.5">{stats.existing} môn</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
                  <div className="text-[11px] font-semibold text-[#1B4498]">Tự động tạo môn mới</div>
                  <div className="text-lg font-black text-[#1B4498] mt-0.5">{stats.autoCreate} môn</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500">Phương thức phân tích</div>
                  <div className="text-xs font-bold text-slate-800 mt-1 line-clamp-2">{methodText}</div>
                </div>
              </div>

              {parseResult?.warnings?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Lưu ý khi phân tích ({parseResult.warnings.length}):
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 max-h-20 overflow-y-auto">
                    {parseResult.warnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>
              )}

              {/* Form Metadata Khung CTĐT (khi tạo mới) */}
              {mode === 'create_new' && (
                <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#1B4498] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Thông tin Khung CTĐT theo Khóa (sẽ ban hành mới)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Ngành đào tạo *</label>
                      <select
                        value={metaForm.nganh_hoc_id}
                        onChange={(e) => handleMajorOrCohortChange(e.target.value, metaForm.khoa_tuyen_sinh)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium outline-none focus:border-[#1B4498]"
                      >
                        <option value="">-- Chọn ngành --</option>
                        {majors.map((m) => (
                          <option key={m.id} value={m.id}>{m.ten_nganh} ({m.ma_nganh})</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Khóa tuyển sinh *</label>
                      <input
                        type="text"
                        value={metaForm.khoa_tuyen_sinh}
                        onChange={(e) => handleMajorOrCohortChange(metaForm.nganh_hoc_id, e.target.value)}
                        placeholder="VD: 2024 hoặc K24"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium outline-none focus:border-[#1B4498]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Mã khung CTĐT *</label>
                      <input
                        type="text"
                        value={metaForm.ma_ctdt}
                        onChange={(e) => setMetaForm((p) => ({ ...p, ma_ctdt: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-[#1B4498] outline-none focus:border-[#1B4498]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Tổng TC yêu cầu</label>
                      <input
                        type="number"
                        min={30}
                        max={250}
                        value={metaForm.tong_tin_chi_yeu_cau}
                        onChange={(e) => setMetaForm((p) => ({ ...p, tong_tin_chi_yeu_cau: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold outline-none focus:border-[#1B4498]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-600 mb-1">Tên Khung CTĐT *</label>
                      <input
                        type="text"
                        value={metaForm.ten_ctdt}
                        onChange={(e) => setMetaForm((p) => ({ ...p, ten_ctdt: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium outline-none focus:border-[#1B4498]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Hệ đào tạo</label>
                      <input
                        type="text"
                        value={metaForm.he_dao_tao}
                        onChange={(e) => setMetaForm((p) => ({ ...p, he_dao_tao: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-[#1B4498]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Chuyên ngành</label>
                      <input
                        type="text"
                        value={metaForm.chuyen_nganh}
                        onChange={(e) => setMetaForm((p) => ({ ...p, chuyen_nganh: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-[#1B4498]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Thanh công cụ bảng xem trước */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Lọc nhanh mã môn hoặc tên học phần..."
                    value={searchRow}
                    onChange={(e) => setSearchRow(e.target.value)}
                    className="w-full bg-transparent text-xs outline-none text-slate-700"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoCreateSubjects}
                      onChange={(e) => setAutoCreateSubjects(e.target.checked)}
                      className="rounded accent-[#1B4498]"
                    />
                    <span>Tự tạo môn chưa có trong DM Môn</span>
                  </label>

                  {mode === 'append_existing' && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={overwriteExisting}
                        onChange={(e) => setOverwriteExisting(e.target.checked)}
                        className="rounded accent-[#1B4498]"
                      />
                      <span>Cập nhật nếu môn đã có trong khung</span>
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={handleAddBlankRow}
                    className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm dòng
                  </button>
                </div>
              </div>

              {/* Mobile: danh sách thẻ chỉnh sửa từng học phần */}
              <div className="md:hidden flex flex-col gap-3">
                <label className="flex items-center gap-3 min-h-[44px] px-1 text-[13px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rows.length > 0 && selectedRows.length === rows.length}
                    onChange={(e) => setRows((prev) => prev.map((r) => ({ ...r, _selected: e.target.checked })))}
                    className="w-5 h-5 accent-[#1B4498]"
                  />
                  <span>Chọn tất cả ({selectedRows.length}/{rows.length})</span>
                </label>
                {filteredRows.map((r) => (
                  <article
                    key={r._uid}
                    className={`m-card bg-white rounded-xl border border-slate-200 p-4 ${r._selected === false ? 'opacity-55' : ''}`}
                  >
                    <header className="flex items-start gap-3">
                      <label className="w-11 h-11 -ml-2 -mt-2 flex items-center justify-center shrink-0 cursor-pointer" aria-label="Chọn học phần">
                        <input
                          type="checkbox"
                          checked={r._selected !== false}
                          onChange={(e) => handleRowFieldChange(r._uid, '_selected', e.target.checked)}
                          className="w-5 h-5 accent-[#1B4498]"
                        />
                      </label>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <input
                          type="text"
                          value={r.ten_mon}
                          onChange={(e) => handleRowFieldChange(r._uid, 'ten_mon', e.target.value)}
                          placeholder="Tên học phần"
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-[15px] font-bold text-slate-900 outline-none focus:border-[#1B4498]"
                        />
                        <input
                          type="text"
                          value={r.ma_mon}
                          onChange={(e) => handleRowFieldChange(r._uid, 'ma_mon', e.target.value.toUpperCase())}
                          placeholder="Mã HP"
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-[13px] font-mono font-bold text-[#1B4498] outline-none focus:border-[#1B4498]"
                        />
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {r.match_status === 'existing' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                            Đã có DM
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200 whitespace-nowrap">
                            Tạo mới
                          </span>
                        )}
                        {r.khong_tinh_tbc && (
                          <span className="text-[11px] font-semibold px-1.5 rounded bg-slate-100 text-slate-500 whitespace-nowrap">
                            Không tính TBC
                          </span>
                        )}
                      </div>
                    </header>

                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2.5 text-[13px]">
                      <label className="col-span-3 block">
                        <span className="block text-slate-500 mb-1">Khối kiến thức</span>
                        <select
                          value={r.khoi_kien_thuc}
                          onChange={(e) => handleRowFieldChange(r._uid, 'khoi_kien_thuc', e.target.value)}
                          className="w-full h-11 px-2 rounded-lg border border-slate-200 bg-white text-slate-800 outline-none"
                        >
                          {KHOI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-slate-500 mb-1">Kỳ</span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={r.hoc_ky_goi_y}
                          onChange={(e) => handleRowFieldChange(r._uid, 'hoc_ky_goi_y', parseInt(e.target.value, 10) || 1)}
                          className="w-full h-11 text-center px-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-slate-500 mb-1">Tín chỉ</span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={r.so_tin_chi}
                          onChange={(e) => handleRowFieldChange(r._uid, 'so_tin_chi', parseInt(e.target.value, 10) || 0)}
                          className="w-full h-11 text-center px-1 rounded-lg border border-slate-200 bg-white font-bold text-[#1B4498] outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-slate-500 mb-1">Tiết</span>
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={r.so_tiet}
                          onChange={(e) => handleRowFieldChange(r._uid, 'so_tiet', parseInt(e.target.value, 10) || 0)}
                          className="w-full h-11 text-center px-1 rounded-lg border border-slate-200 bg-white text-slate-800 outline-none"
                        />
                      </label>
                      <label className="col-span-2 block">
                        <span className="block text-slate-500 mb-1">Loại HP</span>
                        <select
                          value={r.loai_hoc_phan}
                          onChange={(e) => handleRowFieldChange(r._uid, 'loai_hoc_phan', e.target.value)}
                          className="w-full h-11 px-2 rounded-lg border border-slate-200 bg-white text-slate-800 outline-none"
                        >
                          <option value="BatBuoc">Bắt buộc</option>
                          <option value="TuChon">Tự chọn</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-slate-500 mb-1">Nhóm</span>
                        <input
                          type="text"
                          value={r.nhom_tu_chon || ''}
                          disabled={r.loai_hoc_phan !== 'TuChon'}
                          onChange={(e) => handleRowFieldChange(r._uid, 'nhom_tu_chon', e.target.value)}
                          placeholder="-"
                          className="w-full h-11 text-center px-1 rounded-lg border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400 outline-none"
                        />
                      </label>
                      <label className="col-span-3 block">
                        <span className="block text-slate-500 mb-1">Tiên quyết</span>
                        <input
                          type="text"
                          value={r.dieu_kien_tien_quyet || ''}
                          onChange={(e) => handleRowFieldChange(r._uid, 'dieu_kien_tien_quyet', e.target.value)}
                          placeholder="—"
                          className="w-full h-11 px-2 rounded-lg border border-slate-200 bg-white text-slate-800 outline-none"
                        />
                      </label>
                    </div>

                    <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(r._uid)}
                        className="h-11 px-4 rounded-xl bg-rose-50 text-rose-700 active:bg-rose-100 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Xóa dòng</span>
                      </button>
                    </footer>
                  </article>
                ))}
              </div>

              {/* Bảng xem trước & chỉnh sửa trực tiếp */}
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[38vh]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-2 text-center w-8">
                          <input
                            type="checkbox"
                            checked={rows.length > 0 && selectedRows.length === rows.length}
                            onChange={(e) => setRows((prev) => prev.map((r) => ({ ...r, _selected: e.target.checked })))}
                            className="accent-[#1B4498]"
                          />
                        </th>
                        <th className="py-2.5 px-2 w-28">Mã HP</th>
                        <th className="py-2.5 px-2 min-w-[200px]">Tên học phần</th>
                        <th className="py-2.5 px-2 w-28">Khối KT</th>
                        <th className="py-2.5 px-1.5 text-center w-14">Kỳ</th>
                        <th className="py-2.5 px-1.5 text-center w-14">TC</th>
                        <th className="py-2.5 px-1.5 text-center w-16">Tiết</th>
                        <th className="py-2.5 px-2 w-24">Loại HP</th>
                        <th className="py-2.5 px-1.5 text-center w-16">Nhóm</th>
                        <th className="py-2.5 px-2 w-32">Tiên quyết</th>
                        <th className="py-2.5 px-2 text-center w-24">Trạng thái</th>
                        <th className="py-2.5 px-1.5 text-center w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRows.map((r) => (
                        <tr key={r._uid} className={`hover:bg-blue-50/30 ${r._selected === false ? 'opacity-45 bg-slate-50' : 'bg-white'}`}>
                          <td className="py-1.5 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={r._selected !== false}
                              onChange={(e) => handleRowFieldChange(r._uid, '_selected', e.target.checked)}
                              className="accent-[#1B4498]"
                            />
                          </td>
                          <td className="py-1.5 px-1.5">
                            <input
                              type="text"
                              value={r.ma_mon}
                              onChange={(e) => handleRowFieldChange(r._uid, 'ma_mon', e.target.value.toUpperCase())}
                              className="w-full px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-[#1B4498] font-mono font-bold text-[#1B4498] outline-none bg-transparent focus:bg-white"
                            />
                          </td>
                          <td className="py-1.5 px-1.5">
                            <input
                              type="text"
                              value={r.ten_mon}
                              onChange={(e) => handleRowFieldChange(r._uid, 'ten_mon', e.target.value)}
                              className="w-full px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-[#1B4498] font-medium text-slate-900 outline-none bg-transparent focus:bg-white"
                            />
                            {r.khong_tinh_tbc && (
                              <span className="inline-block ml-1.5 text-[10px] font-semibold px-1.5 rounded bg-slate-100 text-slate-500">
                                Không tính TBC
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-1.5">
                            <select
                              value={r.khoi_kien_thuc}
                              onChange={(e) => handleRowFieldChange(r._uid, 'khoi_kien_thuc', e.target.value)}
                              className="w-full px-1 py-1 rounded border border-slate-200 bg-white text-[11px] outline-none"
                            >
                              {KHOI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={r.hoc_ky_goi_y}
                              onChange={(e) => handleRowFieldChange(r._uid, 'hoc_ky_goi_y', parseInt(e.target.value, 10) || 1)}
                              className="w-12 text-center px-1 py-1 rounded border border-slate-200 bg-white font-semibold outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={r.so_tin_chi}
                              onChange={(e) => handleRowFieldChange(r._uid, 'so_tin_chi', parseInt(e.target.value, 10) || 0)}
                              className="w-12 text-center px-1 py-1 rounded border border-slate-200 bg-white font-bold text-[#1B4498] outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <input
                              type="number"
                              min={0}
                              max={300}
                              value={r.so_tiet}
                              onChange={(e) => handleRowFieldChange(r._uid, 'so_tiet', parseInt(e.target.value, 10) || 0)}
                              className="w-14 text-center px-1 py-1 rounded border border-slate-200 bg-white outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5">
                            <select
                              value={r.loai_hoc_phan}
                              onChange={(e) => handleRowFieldChange(r._uid, 'loai_hoc_phan', e.target.value)}
                              className="w-full px-1 py-1 rounded border border-slate-200 bg-white text-[11px] outline-none"
                            >
                              <option value="BatBuoc">Bắt buộc</option>
                              <option value="TuChon">Tự chọn</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <input
                              type="text"
                              value={r.nhom_tu_chon || ''}
                              disabled={r.loai_hoc_phan !== 'TuChon'}
                              onChange={(e) => handleRowFieldChange(r._uid, 'nhom_tu_chon', e.target.value)}
                              placeholder="-"
                              className="w-12 text-center px-1 py-1 rounded border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400 outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5">
                            <input
                              type="text"
                              value={r.dieu_kien_tien_quyet || ''}
                              onChange={(e) => handleRowFieldChange(r._uid, 'dieu_kien_tien_quyet', e.target.value)}
                              placeholder="—"
                              className="w-full px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-[#1B4498] text-[11px] text-slate-600 outline-none bg-transparent focus:bg-white"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-center whitespace-nowrap">
                            {r.match_status === 'existing' ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Đã có DM
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                                Tạo mới
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-1 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(r._uid)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              title="Xóa dòng"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {step === 2 ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Chọn tệp khác
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={saving || selectedRows.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2 min-h-[40px] rounded-xl bg-[#1B4498] hover:bg-[#153578] disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>
                    {mode === 'create_new'
                      ? `Ban hành Khung CTĐT (${stats.total} môn)`
                      : `Nhập ${stats.total} môn vào Khung CTĐT`}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
