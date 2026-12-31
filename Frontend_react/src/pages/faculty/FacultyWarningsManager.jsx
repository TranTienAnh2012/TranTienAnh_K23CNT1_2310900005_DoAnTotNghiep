import React, { useState, useEffect, useMemo } from 'react';
import { facultyService } from '../../services/facultyService';
import toast from '../../utils/notify';
import { parseCohortMeta } from '../../utils/semesterUtils';
import {
  AlertTriangle,
  Plus,
  ShieldAlert,
  CheckCircle2,
  Search,
  Filter,
  Trash2,
  X
} from 'lucide-react';

const LEVEL_META = {
  NhacNho: { label: 'Nhắc nhở học tập', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  CanhBao_Muc1: { label: 'Cảnh báo Mức 1', badge: 'bg-orange-50 text-orange-800 border-orange-200' },
  CanhBao_Muc2: { label: 'Cảnh báo Mức 2', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
  BuocThoiHoc: { label: 'Buộc thôi học', badge: 'bg-red-700 text-white border-red-800' }
};

const STATUS_META = {
  DangTheoDoi: { label: 'Đang theo dõi', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  DaKhacPhuc: { label: 'Đã khắc phục', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ThiHanhKyLuat: { label: 'Thi hành kỷ luật', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
};

export default function FacultyWarningsManager() {
  const [warnings, setWarnings] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [students, setStudents] = useState([]);
  const [filterFaculty, setFilterFaculty] = useState('all');
  const [filterCohort, setFilterCohort] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal tạo quyết định cảnh báo
  const [showModal, setShowModal] = useState(false);
  const [modalClassFilter, setModalClassFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [warningForm, setWarningForm] = useState({
    sinh_vien_id: '',
    hoc_ky_id: '',
    muc_canh_bao: 'CanhBao_Muc1',
    ly_do: '',
    so_quyet_dinh: '',
    ngay_ra_quyet_dinh: new Date().toISOString().slice(0, 10)
  });

  const fetchWarnings = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await facultyService.getAcademicWarnings();
      const payload = res?.data?.success ? res.data.data : (res?.success ? res.data : (res?.warnings ? res : null));
      if (payload) {
        setWarnings(payload.warnings || []);
        setSemesters(payload.semesters || []);
        setFaculties(payload.faculties || []);
        setStudents(payload.students || []);
        if (payload.semesters?.length > 0) {
          const activeSem = payload.semesters.find((s) => s.is_active) || payload.semesters[0];
          setWarningForm((prev) => ({ ...prev, hoc_ky_id: prev.hoc_ky_id || activeSem.id }));
        }
      }
    } catch (err) {
      console.error('Lỗi tải cảnh báo học vụ:', err);
      setErrorMsg(err?.message || 'Không thể tải danh sách cảnh báo học vụ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarnings();
  }, []);

  const handleCreateWarning = async (e) => {
    e.preventDefault();
    if (!warningForm.sinh_vien_id) {
      toast.warning('Vui lòng chọn sinh viên cần lập quyết định cảnh báo.');
      return;
    }
    try {
      setSaving(true);
      await facultyService.createAcademicWarning(warningForm);
      setShowModal(false);
      setWarningForm((prev) => ({
        ...prev,
        sinh_vien_id: '',
        ly_do: '',
        so_quyet_dinh: '',
        ngay_ra_quyet_dinh: new Date().toISOString().slice(0, 10)
      }));
      await fetchWarnings();
      toast.success('Đã ban hành quyết định cảnh báo học vụ & gửi thông báo tới sinh viên!');
    } catch (err) {
      toast.error('Lỗi tạo quyết định: ' + (err?.message || 'Vui lòng thử lại'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (warningId, nextStatus) => {
    try {
      await facultyService.updateAcademicWarning(warningId, { trang_thai_khac_phuc: nextStatus });
      setWarnings((prev) =>
        prev.map((w) => (w.id === warningId ? { ...w, trang_thai_khac_phuc: nextStatus } : w))
      );
    } catch (err) {
      toast.error('Lỗi cập nhật trạng thái: ' + (err?.message || 'Vui lòng thử lại'));
    }
  };

  const handleDeleteWarning = async (w) => {
    if (!window.confirm(`Xác nhận thu hồi quyết định cảnh báo của sinh viên ${w.ho_ten} (${w.ma_sv})?`)) return;
    try {
      await facultyService.deleteAcademicWarning(w.id);
      setWarnings((prev) => prev.filter((item) => item.id !== w.id));
    } catch (err) {
      toast.error('Lỗi thu hồi quyết định: ' + (err?.message || 'Vui lòng thử lại'));
    }
  };

  const availableCohorts = useMemo(() => {
    const map = new Map();
    [...warnings, ...students].forEach((w) => {
      if (!w.khoa_hoc) return;
      const meta = parseCohortMeta(w.khoa_hoc);
      if (!map.has(w.khoa_hoc)) map.set(w.khoa_hoc, { value: w.khoa_hoc, label: meta.label });
    });
    return Array.from(map.values()).sort((a, b) => String(b.value).localeCompare(String(a.value)));
  }, [warnings, students]);

  const modalClasses = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      if (s.lop_id && !map.has(s.lop_id)) {
        map.set(s.lop_id, { id: s.lop_id, ten_lop: s.ten_lop || s.ma_lop, ten_khoa: s.ten_khoa });
      }
    });
    return Array.from(map.values());
  }, [students]);

  const modalStudents = useMemo(() => {
    if (modalClassFilter === 'all') return students;
    return students.filter((s) => String(s.lop_id) === String(modalClassFilter));
  }, [students, modalClassFilter]);

  const filteredWarnings = useMemo(() => {
    return warnings.filter((w) => {
      if (filterFaculty !== 'all' && String(w.khoa_id || '') !== String(filterFaculty)) return false;
      if (filterCohort !== 'all' && String(w.khoa_hoc || '') !== String(filterCohort)) return false;
      if (filterSemester !== 'all' && String(w.hoc_ky_id) !== String(filterSemester)) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const hay = `${w.ho_ten || ''} ${w.ma_sv || ''} ${w.ma_lop || ''} ${w.ly_do || ''} ${w.so_quyet_dinh || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [warnings, filterFaculty, filterCohort, filterSemester, searchText]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium text-sm">Đang tải dữ liệu cảnh báo học vụ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Xử lý Quy chế &amp; Học vụ</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Danh sách Cảnh báo Học vụ</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi và ban hành các quyết định nhắc nhở, cảnh báo mức 1, mức 2 và buộc thôi học đối với sinh viên
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition-all shadow-md shadow-rose-500/20 active:scale-95 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Lập quyết định Cảnh báo</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Bộ lọc Tìm kiếm, Khoa, Khóa học & Học kỳ */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm MSSV, họ tên, số QĐ..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full h-11 md:h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium text-slate-700 outline-none focus:border-[#1B4498]"
            />
          </div>

          {faculties.length > 1 && (
            <select
              value={filterFaculty}
              onChange={(e) => setFilterFaculty(e.target.value)}
              className="w-full min-h-[44px] md:min-h-0 md:h-9 px-3 py-2 md:py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-sm md:text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1B4498] cursor-pointer"
            >
              <option value="all">Tất cả Khoa ({faculties.length})</option>
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.ten_khoa}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterCohort}
            onChange={(e) => setFilterCohort(e.target.value)}
            className="w-full min-h-[44px] md:min-h-0 md:h-9 px-3 py-2 md:py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-sm md:text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1B4498] cursor-pointer"
          >
            <option value="all">Tất cả Khóa ({availableCohorts.length})</option>
            {availableCohorts.map((co) => (
              <option key={co.value} value={co.value}>
                Khóa {co.label}
              </option>
            ))}
          </select>

          <select
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value)}
            className="w-full min-h-[44px] md:min-h-0 md:h-9 px-3 py-2 md:py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-sm md:text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1B4498] cursor-pointer"
          >
            <option value="all">Tất cả Học kỳ ({semesters.length})</option>
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.ten_hoc_ky} ({s.nam_hoc}){s.is_active ? ' • Hiện tại' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-500 pt-1 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Filter className="w-3.5 h-3.5 text-[#1B4498]" />
            Đang theo dõi: <strong className="text-amber-700">{warnings.filter((w) => w.trang_thai_khac_phuc === 'DangTheoDoi').length}</strong> • Đã khắc phục: <strong className="text-emerald-700">{warnings.filter((w) => w.trang_thai_khac_phuc === 'DaKhacPhuc').length}</strong>
          </span>
          <span className="font-semibold">
            Hiển thị {filteredWarnings.length} / {warnings.length} quyết định
          </span>
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden flex flex-col gap-3">
        {filteredWarnings.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-slate-400 border border-dashed border-slate-200 text-[13px]">
            Hiện không có sinh viên nào bị cảnh báo học vụ trong bộ lọc này.
          </div>
        ) : (
          filteredWarnings.map((w) => {
            const lvl = LEVEL_META[w.muc_canh_bao] || { label: w.muc_canh_bao, badge: 'bg-rose-100 text-rose-800 border-rose-200' };
            return (
              <article key={w.id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                <header className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">{w.ho_ten}</div>
                    <div className="text-[13px] text-slate-500">
                      <span className="font-mono">{w.ma_sv}</span> · Lớp <strong className="text-slate-700">{w.ma_lop}</strong>
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${lvl.badge}`}>
                    {lvl.label}
                  </span>
                </header>

                <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                  <dt className="text-slate-500 leading-5">Lý do</dt>
                  <dd className="text-slate-800 min-w-0 leading-5 whitespace-pre-wrap break-words">{w.ly_do || '—'}</dd>
                  <dt className="text-slate-500 leading-5">Học kỳ</dt>
                  <dd className="text-slate-800 min-w-0 leading-5">{w.ten_hoc_ky} ({w.nam_hoc})</dd>
                  <dt className="text-slate-500 leading-5">Số QĐ</dt>
                  <dd className="text-slate-800 min-w-0 font-mono leading-5 break-words">{w.so_quyet_dinh || '—'}</dd>
                </dl>

                <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <select
                    value={w.trang_thai_khac_phuc}
                    onChange={(e) => handleStatusChange(w.id, e.target.value)}
                    aria-label="Trạng thái khắc phục"
                    className={`flex-1 min-w-0 h-11 px-3 rounded-xl border text-sm font-semibold outline-none cursor-pointer ${STATUS_META[w.trang_thai_khac_phuc]?.cls || 'bg-slate-100'}`}
                  >
                    <option value="DangTheoDoi">Đang theo dõi</option>
                    <option value="DaKhacPhuc">Đã khắc phục</option>
                    <option value="ThiHanhKyLuat">Thi hành kỷ luật</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteWarning(w)}
                    className="w-11 h-11 shrink-0 rounded-xl bg-rose-50 text-rose-600 active:bg-rose-100 flex items-center justify-center cursor-pointer"
                    title="Thu hồi quyết định"
                    aria-label="Thu hồi quyết định"
                  >
                    <Trash2 className="w-[18px] h-[18px]" />
                  </button>
                </footer>
              </article>
            );
          })
        )}
      </div>

      {/* Desktop / Tablet Table (md+) */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-2.5 text-center w-10">STT</th>
                <th className="py-3 px-3">Sinh viên</th>
                <th className="py-3 px-3 whitespace-nowrap">Lớp / Khoa</th>
                <th className="py-3 px-3 whitespace-nowrap">Học kỳ</th>
                <th className="py-3 px-3 whitespace-nowrap">Mức cảnh báo</th>
                <th className="py-3 px-3">Lý do xử lý</th>
                <th className="py-3 px-3 whitespace-nowrap">Số QĐ / Ngày</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Trạng thái</th>
                <th className="py-3 px-2.5 text-center w-14">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredWarnings.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-10 text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    Hiện không có sinh viên nào bị cảnh báo học vụ.
                  </td>
                </tr>
              ) : (
                filteredWarnings.map((w, idx) => {
                  const lvl = LEVEL_META[w.muc_canh_bao] || { label: w.muc_canh_bao, badge: 'bg-rose-100 text-rose-800 border-rose-200' };
                  return (
                    <tr key={w.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-2.5 text-center text-xs text-slate-400 font-medium">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900">{w.ho_ten}</p>
                        <p className="text-[11px] text-slate-400 font-mono">{w.ma_sv}</p>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <p className="text-xs font-bold text-slate-700">{w.ten_lop || w.ma_lop}</p>
                        <p className="text-[10px] text-slate-400">{w.ten_khoa}</p>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        <div>{w.ten_hoc_ky}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{w.nam_hoc}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${lvl.badge}`}>
                          {lvl.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 max-w-xs" title={w.ly_do}>
                        <div className="line-clamp-2">{w.ly_do}</div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                        <div>{w.so_quyet_dinh || '—'}</div>
                        <div className="text-[10px] text-slate-400">{w.ngay_ra_quyet_dinh || ''}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <select
                          value={w.trang_thai_khac_phuc}
                          onChange={(e) => handleStatusChange(w.id, e.target.value)}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${STATUS_META[w.trang_thai_khac_phuc]?.cls || 'bg-slate-100'}`}
                        >
                          <option value="DangTheoDoi">Đang theo dõi</option>
                          <option value="DaKhacPhuc">Đã khắc phục</option>
                          <option value="ThiHanhKyLuat">Thi hành kỷ luật</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteWarning(w)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Thu hồi quyết định"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Lập Quyết định Cảnh báo */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 bg-slate-50/70">
              <h3 className="text-base font-bold text-slate-900">Lập Quyết định Cảnh báo Học vụ</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateWarning} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
                {modalClasses.length > 1 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Lọc theo Lớp sinh hoạt</label>
                    <select
                      value={modalClassFilter}
                      onChange={(e) => {
                        setModalClassFilter(e.target.value);
                        setWarningForm((prev) => ({ ...prev, sinh_vien_id: '' }));
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498] bg-slate-50"
                    >
                      <option value="all">Tất cả các Lớp ({students.length} SV)</option>
                      {modalClasses.map((cl) => (
                        <option key={cl.id} value={cl.id}>
                          Lớp {cl.ten_lop} {cl.ten_khoa ? `— ${cl.ten_khoa}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Sinh viên bị cảnh báo (*)</label>
                  <select
                    required
                    value={warningForm.sinh_vien_id}
                    onChange={(e) => setWarningForm({ ...warningForm, sinh_vien_id: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium outline-none focus:border-[#1B4498] bg-white"
                  >
                    <option value="">-- Chọn sinh viên --</option>
                    {modalStudents.map((sv) => (
                      <option key={sv.id} value={sv.id}>
                        [{sv.ma_sv}] {sv.ho_ten} — Lớp {sv.ten_lop || sv.ma_lop}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Học kỳ áp dụng (*)</label>
                    <select
                      required
                      value={warningForm.hoc_ky_id}
                      onChange={(e) => setWarningForm({ ...warningForm, hoc_ky_id: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498] bg-white"
                    >
                      {semesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.ten_hoc_ky} ({s.nam_hoc}){s.is_active ? ' • Hiện tại' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Mức độ cảnh báo (*)</label>
                    <select
                      value={warningForm.muc_canh_bao}
                      onChange={(e) => setWarningForm({ ...warningForm, muc_canh_bao: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498] bg-white"
                    >
                      <option value="NhacNho">Nhắc nhở học tập</option>
                      <option value="CanhBao_Muc1">Cảnh báo học vụ Mức 1</option>
                      <option value="CanhBao_Muc2">Cảnh báo học vụ Mức 2</option>
                      <option value="BuocThoiHoc">Buộc thôi học</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do xử lý (*)</label>
                  <textarea
                    required
                    rows="3"
                    placeholder="VD: GPA kỳ dưới 1.0; nợ quá 50% số tín chỉ đăng ký; vắng điểm danh Face AI quá 20% số buổi..."
                    value={warningForm.ly_do}
                    onChange={(e) => setWarningForm({ ...warningForm, ly_do: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Số quyết định</label>
                    <input
                      type="text"
                      placeholder="VD: QĐ-CBHV-2026/01"
                      value={warningForm.so_quyet_dinh}
                      onChange={(e) => setWarningForm({ ...warningForm, so_quyet_dinh: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Ngày ban hành</label>
                    <input
                      type="date"
                      value={warningForm.ngay_ra_quyet_dinh}
                      onChange={(e) => setWarningForm({ ...warningForm, ngay_ra_quyet_dinh: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1B4498]"
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 border border-slate-200 bg-white rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Đang ban hành...' : 'Ban hành quyết định'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
