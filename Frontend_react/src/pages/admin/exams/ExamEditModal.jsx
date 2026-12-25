import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, AlertCircle, AlertTriangle } from 'lucide-react';
import { adminService } from '../../../services/adminService';
import {
  toLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel
} from '../../../utils/semesterUtils';

const EXAM_SHIFTS = [
  { id: 'ca1', name: 'Ca 1', start: '07:30', end: '09:00' },
  { id: 'ca2', name: 'Ca 2', start: '09:30', end: '11:00' },
  { id: 'ca3', name: 'Ca 3', start: '13:30', end: '15:00' },
  { id: 'ca4', name: 'Ca 4', start: '15:30', end: '17:00' },
  { id: 'ca5', name: 'Ca tối', start: '18:00', end: '19:30' }
];

const toTimeInput = (t, fallback = '07:30') => {
  if (!t) return fallback;
  const m = String(t).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
};

const toSqlTime = (t, fallback = '07:30:00') => {
  if (!t) return fallback;
  const m = String(t).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}:${m[3] || '00'}`;
};

const timeToMinutes = (t) => {
  if (!t) return 0;
  const parts = String(t).split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
};

export default function ExamEditModal({
  isOpen,
  onClose,
  exam,
  exams = [],
  subjects = [],
  semesters = [],
  teachers = [],
  onSuccess
}) {
  const [formData, setFormData] = useState({
    mon_hoc_id: '',
    hoc_ky_id: '',
    giang_vien_id: '',
    ngay_thi: '',
    gio_bat_dau: '07:30',
    gio_ket_thuc: '09:00',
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
        gio_bat_dau: toTimeInput(exam.gio_bat_dau, '07:30'),
        gio_ket_thuc: toTimeInput(exam.gio_ket_thuc, '09:00'),
        phong_thi: exam.phong_thi || '',
        is_active: typeof exam.is_active !== 'undefined' ? Boolean(exam.is_active) : true
      });
      setError('');
    }
  }, [exam, isOpen]);

  const conflicts = useMemo(() => {
    if (!exam || !formData.ngay_thi || !formData.gio_bat_dau || !formData.gio_ket_thuc) return [];
    const startA = timeToMinutes(formData.gio_bat_dau);
    const endA = timeToMinutes(formData.gio_ket_thuc);
    if (endA <= startA) return [];

    const roomA = String(formData.phong_thi || '').trim().toLowerCase();
    const teacherA = formData.giang_vien_id ? String(formData.giang_vien_id) : '';
    const list = [];

    exams.forEach((ex) => {
      if (ex.id === exam.id) return;
      if (toLocalYmd(ex.ngay_thi) !== formData.ngay_thi) return;
      const startB = timeToMinutes(ex.gio_bat_dau);
      const endB = timeToMinutes(ex.gio_ket_thuc);
      if (!(startA < endB && endA > startB)) return;

      const roomB = String(ex.phong_thi || '').trim().toLowerCase();
      if (roomA && roomB && roomA === roomB) {
        list.push(`Trùng phòng ${ex.phong_thi} với "${ex.ten_mon}" (${toTimeInput(ex.gio_bat_dau)} – ${toTimeInput(ex.gio_ket_thuc)})`);
      }
      if (teacherA && ex.giang_vien_id && String(ex.giang_vien_id) === teacherA) {
        list.push(`Trùng cán bộ coi thi ${ex.ten_giam_thi || ''} với "${ex.ten_mon}" tại ${ex.phong_thi}`);
      }
    });
    return list;
  }, [exam, exams, formData.ngay_thi, formData.gio_bat_dau, formData.gio_ket_thuc, formData.phong_thi, formData.giang_vien_id]);

  if (!isOpen || !exam) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.mon_hoc_id || !formData.hoc_ky_id || !formData.ngay_thi || !formData.phong_thi.trim()) {
      setError('Vui lòng điền đủ tất cả các trường bắt buộc.');
      return;
    }
    if (timeToMinutes(formData.gio_ket_thuc) <= timeToMinutes(formData.gio_bat_dau)) {
      setError('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await adminService.updateExam(exam.id, {
        ...formData,
        phong_thi: formData.phong_thi.trim(),
        gio_bat_dau: toSqlTime(formData.gio_bat_dau, '07:30:00'),
        gio_ket_thuc: toSqlTime(formData.gio_ket_thuc, '09:00:00')
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Có lỗi xảy ra khi cập nhật ca thi.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
          <div className="min-w-0">
            <h3 className="m-0 text-base sm:text-lg font-bold text-slate-900 truncate">
              Cập nhật Ca thi
            </h3>
            <p className="m-0 text-xs text-slate-500 font-mono">
              Ca thi ID #{exam.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto flex-1">
            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Môn thi <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.mon_hoc_id}
                  onChange={(e) => setFormData({ ...formData, mon_hoc_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ma_mon ? `[${s.ma_mon}] ` : ''}{s.ten_mon}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Học kỳ <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.hoc_ky_id}
                  onChange={(e) => setFormData({ ...formData, hoc_ky_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatSemesterOptionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(() => {
                const chosenSem = semesters.find((s) => String(s.id) === String(formData.hoc_ky_id));
                return (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Ngày thi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={chosenSem?.ngay_bat_dau ? toLocalYmd(chosenSem.ngay_bat_dau) : undefined}
                      max={chosenSem?.ngay_ket_thuc ? toLocalYmd(chosenSem.ngay_ket_thuc) : undefined}
                      value={formData.ngay_thi}
                      onChange={(e) => setFormData({ ...formData, ngay_thi: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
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
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Phòng thi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="vd: P.Thi 401 - Nhà B1"
                  value={formData.phong_thi}
                  onChange={(e) => setFormData({ ...formData, phong_thi: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                />
              </div>
            </div>

            {/* Shift presets + Time inputs */}
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Khung ca thi nhanh
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXAM_SHIFTS.map((sh) => {
                  const active = formData.gio_bat_dau === sh.start && formData.gio_ket_thuc === sh.end;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() =>
                        setFormData((p) => ({
                          ...p,
                          gio_bat_dau: sh.start,
                          gio_ket_thuc: sh.end
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${
                        active
                          ? 'bg-[#1B4498] text-white border-[#1B4498]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#1B4498]/50'
                      }`}
                    >
                      {sh.name} ({sh.start}–{sh.end})
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Giờ bắt đầu
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.gio_bat_dau}
                    onChange={(e) => setFormData({ ...formData, gio_bat_dau: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white font-mono font-semibold focus:outline-none focus:border-[#1B4498]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Giờ kết thúc
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.gio_ket_thuc}
                    onChange={(e) => setFormData({ ...formData, gio_ket_thuc: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white font-mono font-semibold focus:outline-none focus:border-[#1B4498]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Cán bộ coi thi / Điểm danh ca thi
                </label>
                <select
                  value={formData.giang_vien_id}
                  onChange={(e) => setFormData({ ...formData, giang_vien_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                >
                  <option value="">-- Chưa phân công --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.ho_ten} ({t.ma_gv})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Cổng Check-in Face AI
                </label>
                <select
                  value={formData.is_active ? '1' : '0'}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.value === '1' })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                >
                  <option value="1">Đang mở cho thí sinh Check-in</option>
                  <option value="0">Đã khóa / Đóng cổng check-in</option>
                </select>
              </div>
            </div>

            {conflicts.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-800">
                  <AlertTriangle size={14} /> Cảnh báo trùng lịch ({conflicts.length})
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {conflicts.map((txt, i) => (
                    <li key={i}>{txt}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              <Save size={16} />
              {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
