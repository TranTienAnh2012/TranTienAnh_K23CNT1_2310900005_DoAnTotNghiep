import React, { useState, useEffect } from 'react';
import { facultyService } from '../../services/facultyService';
import { AlertTriangle, Plus, ShieldAlert, CheckCircle2, Search, Filter } from 'lucide-react';

export default function FacultyWarningsManager() {
  const [warnings, setWarnings] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal tạo quyết định cảnh báo
  const [showModal, setShowModal] = useState(false);
  const [warningForm, setWarningForm] = useState({
    sinh_vien_id: '',
    hoc_ky_id: '',
    muc_canh_bao: 'CanhBao_Muc1',
    ly_do: '',
    so_quyet_dinh: ''
  });

  const fetchWarnings = async () => {
    try {
      setLoading(true);
      const res = await facultyService.getAcademicWarnings();
      const payload = res?.data?.success ? res.data.data : (res?.success ? res.data : (res?.warnings ? res : null));
      if (payload) {
        setWarnings(payload.warnings || []);
        setSemesters(payload.semesters || []);
        if (payload.semesters?.length > 0) {
          setWarningForm((prev) => ({ ...prev, hoc_ky_id: payload.semesters[0].id }));
        }
      }
    } catch (err) {
      console.error('Lỗi tải cảnh báo học vụ:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarnings();
  }, []);

  const handleCreateWarning = async (e) => {
    e.preventDefault();
    try {
      await facultyService.createAcademicWarning(warningForm);
      setShowModal(false);
      fetchWarnings();
      alert('Đã ban hành quyết định cảnh báo học vụ!');
    } catch (err) {
      alert('Lỗi tạo quyết định: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium">Đang tải dữ liệu cảnh báo học vụ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Xử lý Quy chế & Học vụ Khoa</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Danh sách Cảnh báo Học vụ</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi các quyết định nhắc nhở, cảnh báo mức 1, mức 2 và buộc thôi học đối với sinh viên trong Khoa
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm transition-all shadow-md shadow-rose-500/20 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Lập quyết định Cảnh báo</span>
        </button>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-3">
        {warnings.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-100 shadow-sm text-sm">
            Khoa hiện không có sinh viên nào bị cảnh báo học vụ.
          </div>
        ) : (
          warnings.map((w, idx) => (
            <div key={w.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-sm">{w.ho_ten}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {w.ma_sv} · Lớp <strong className="text-slate-700">{w.ma_lop}</strong> · #{idx + 1}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 shrink-0">
                  {w.muc_canh_bao}
                </span>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2 text-xs">
                <div>
                  <span className="text-[11px] font-semibold text-slate-400 uppercase block mb-0.5">Lý do xử lý</span>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap break-words">{w.ly_do || '—'}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Học kỳ</span>
                    <span className="font-medium text-slate-700">{w.ten_hoc_ky || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Số quyết định</span>
                    <span className="font-mono text-slate-700">{w.so_quyet_dinh || '—'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">Trạng thái</span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 shrink-0">
                  {w.trang_thai_khac_phuc}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop / Tablet Table (md+) */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-2.5 text-center w-10">STT</th>
                <th className="py-2.5 px-3">Sinh viên</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Lớp</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Học kỳ</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Mức cảnh báo</th>
                <th className="py-2.5 px-3">Lý do xử lý</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Số QĐ</th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {warnings.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-slate-400">
                    Khoa hiện không có sinh viên nào bị cảnh báo học vụ.
                  </td>
                </tr>
              ) : (
                warnings.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2 px-2.5 text-center text-xs text-slate-400 font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3">
                      <p className="font-semibold text-slate-900 truncate max-w-[150px]">{w.ho_ten}</p>
                      <p className="text-[11px] text-slate-400 font-mono">{w.ma_sv}</p>
                    </td>
                    <td className="py-2 px-3 text-xs font-bold text-slate-700 whitespace-nowrap">
                      {w.ma_lop}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {w.ten_hoc_ky}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                        {w.muc_canh_bao}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600 max-w-xs truncate" title={w.ly_do}>
                      {w.ly_do}
                    </td>
                    <td className="py-2 px-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                      {w.so_quyet_dinh || '—'}
                    </td>
                    <td className="py-2 px-3 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                        {w.trang_thai_khac_phuc}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Lập Quyết định Cảnh báo */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Lập Quyết định Cảnh báo Học vụ</h3>
            </div>
            <form onSubmit={handleCreateWarning} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-3 flex-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mã ID Sinh viên (*)</label>
                  <input
                    type="number"
                    required
                    placeholder="ID Sinh viên trong CSDL"
                    value={warningForm.sinh_vien_id}
                    onChange={(e) => setWarningForm({ ...warningForm, sinh_vien_id: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm outline-none focus:border-[#1B4498]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Học kỳ áp dụng</label>
                  <select
                    value={warningForm.hoc_ky_id}
                    onChange={(e) => setWarningForm({ ...warningForm, hoc_ky_id: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm outline-none focus:border-[#1B4498] bg-white"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>{s.ten_hoc_ky} - {s.nam_hoc}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mức độ cảnh báo (*)</label>
                  <select
                    value={warningForm.muc_canh_bao}
                    onChange={(e) => setWarningForm({ ...warningForm, muc_canh_bao: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm outline-none focus:border-[#1B4498] bg-white"
                  >
                    <option value="NhacNho">Nhắc nhở học tập</option>
                    <option value="CanhBao_Muc1">Cảnh báo học vụ Mức 1</option>
                    <option value="CanhBao_Muc2">Cảnh báo học vụ Mức 2</option>
                    <option value="BuocThoiHoc">Buộc thôi học</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do xử lý (*)</label>
                  <textarea
                    required
                    rows="3"
                    placeholder="VD: GPA kỳ 1 dưới 1.0; vắng điểm danh Face AI quá 25% tổng số buổi..."
                    value={warningForm.ly_do}
                    onChange={(e) => setWarningForm({ ...warningForm, ly_do: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm outline-none focus:border-[#1B4498]"
                  ></textarea>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số quyết định</label>
                  <input
                    type="text"
                    placeholder="VD: QĐ-CBHV-2026/01"
                    value={warningForm.so_quyet_dinh}
                    onChange={(e) => setWarningForm({ ...warningForm, so_quyet_dinh: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm outline-none focus:border-[#1B4498]"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 border border-slate-200 bg-white rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold"
                >
                  Ban hành quyết định
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
