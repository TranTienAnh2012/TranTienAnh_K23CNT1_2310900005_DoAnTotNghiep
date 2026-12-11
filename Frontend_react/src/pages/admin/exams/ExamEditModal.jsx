import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { adminService } from '../../../services/adminService';
import {
  toLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel
} from '../../../utils/semesterUtils';

export default function ExamEditModal({ isOpen, onClose, exam, subjects = [], semesters = [], teachers = [], onSuccess }) {
  const [formData, setFormData] = useState({
    mon_hoc_id: '',
    hoc_ky_id: '',
    giang_vien_id: '',
    ngay_thi: '',
    gio_bat_dau: '08:00:00',
    gio_ket_thuc: '10:00:00',
    phong_thi: '',
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (exam) {
      setFormData({
        mon_hoc_id: exam.mon_hoc_id || '',
        hoc_ky_id: exam.hoc_ky_id || '',
        giang_vien_id: exam.giang_vien_id || '',
        ngay_thi: toLocalYmd(exam.ngay_thi),
        gio_bat_dau: exam.gio_bat_dau || '08:00:00',
        gio_ket_thuc: exam.gio_ket_thuc || '10:00:00',
        phong_thi: exam.phong_thi || '',
        is_active: typeof exam.is_active !== 'undefined' ? Boolean(exam.is_active) : true
      });
      setError('');
    }
  }, [exam, isOpen]);

  if (!isOpen || !exam) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.mon_hoc_id || !formData.hoc_ky_id || !formData.ngay_thi || !formData.phong_thi) {
      setError('Vui lòng điền đủ tất cả các trường.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await adminService.updateExam(exam.id, formData);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật ca thi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
          <div className="min-w-0">
            <h3 className="m-0 text-base sm:text-lg font-semibold text-slate-900 truncate">
              Cập nhật Ca thi
            </h3>
            <p className="m-0 text-xs text-slate-500 font-mono">
              Ca thi ID #{exam.id}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-6 flex flex-col gap-3.5 overflow-y-auto flex-1">
            {error && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Môn thi <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.mon_hoc_id}
                  onChange={(e) => setFormData({ ...formData, mon_hoc_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ten_mon}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Học kỳ <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.hoc_ky_id}
                  onChange={(e) => setFormData({ ...formData, hoc_ky_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatSemesterOptionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cán bộ coi thi / Giám thị
              </label>
              <select
                value={formData.giang_vien_id}
                onChange={(e) => setFormData({ ...formData, giang_vien_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="">-- Chưa phân công giám thị --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ho_ten} ({t.ma_gv})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(() => {
                const chosenSem = semesters.find((s) => String(s.id) === String(formData.hoc_ky_id));
                return (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ngày thi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={chosenSem?.ngay_bat_dau || undefined}
                      max={chosenSem?.ngay_ket_thuc || undefined}
                      value={formData.ngay_thi}
                      onChange={(e) => setFormData({ ...formData, ngay_thi: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    {chosenSem?.ngay_bat_dau && chosenSem?.ngay_ket_thuc && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Khung {chosenSem.ten_hoc_ky}: {formatYmdVi(chosenSem.ngay_bat_dau)} – {formatYmdVi(chosenSem.ngay_ket_thuc)}
                      </p>
                    )}
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phòng thi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="vd: P.Thi 401 - Nhà B1"
                  value={formData.phong_thi}
                  onChange={(e) => setFormData({ ...formData, phong_thi: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Giờ bắt đầu
                </label>
                <input
                  type="text"
                  required
                  placeholder="08:00:00"
                  value={formData.gio_bat_dau}
                  onChange={(e) => setFormData({ ...formData, gio_bat_dau: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Giờ kết thúc
                </label>
                <input
                  type="text"
                  required
                  placeholder="10:00:00"
                  value={formData.gio_ket_thuc}
                  onChange={(e) => setFormData({ ...formData, gio_ket_thuc: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cổng Check-in nhận diện FaceAI
              </label>
              <select
                value={formData.is_active ? '1' : '0'}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.value === '1' })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="1">Đang mở cho thí sinh Check-in</option>
                <option value="0">Đã khóa / Đóng cổng check-in</option>
              </select>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              <Save size={16} />
              {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
