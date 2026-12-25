import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CalendarClock,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  Clock,
  MapPin,
  CheckSquare,
  Square
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { toLocalYmd, formatYmdVi } from '../../../utils/semesterUtils';

const QUICK_SHIFTS = [
  { id: 'ca1', name: 'Ca 1', start: '07:30', end: '09:00' },
  { id: 'ca2', name: 'Ca 2', start: '09:30', end: '11:00' },
  { id: 'ca3', name: 'Ca 3', start: '13:30', end: '15:00' },
  { id: 'ca4', name: 'Ca 4', start: '15:30', end: '17:00' },
  { id: 'ca5', name: 'Ca tối', start: '18:00', end: '19:30' }
];

const QUICK_REASON_CHIPS = [
  'Trùng lịch sự kiện / hoạt động toàn trường',
  'Điều chỉnh theo lịch học bù của lớp học phần',
  'Sự cố phòng thi / thiết bị cơ sở vật chất',
  'Thời tiết xấu / lý do bất khả kháng'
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

const addDaysYmd = (ymd, days) => {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Number(days || 0));
  return toLocalYmd(dt);
};

export default function ExamRescheduleModal({
  isOpen,
  mode = 'single', // 'single' | 'bulk'
  exam = null,
  exams = [],
  semesters = [],
  teachers = [],
  selectedSemesterId = 'all',
  onClose,
  onSuccess
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Single-exam reschedule state
  const [singleForm, setSingleForm] = useState({
    ngay_thi_moi: '',
    gio_bat_dau_moi: '07:30',
    gio_ket_thuc_moi: '09:00',
    phong_thi_moi: '',
    giang_vien_id_moi: '',
    ly_do: ''
  });

  // Bulk reschedule state
  const [bulkScope, setBulkScope] = useState('by_date'); // 'by_date' | 'by_selection'
  const [bulkFromDate, setBulkFromDate] = useState('');
  const [bulkSelectedIds, setBulkSelectedIds] = useState([]);
  const [bulkTargetType, setBulkTargetType] = useState('shift_days'); // 'shift_days' | 'to_date'
  const [bulkShiftDays, setBulkShiftDays] = useState(1);
  const [bulkToDate, setBulkToDate] = useState('');
  const [bulkReason, setBulkReason] = useState('');

  // Available dates that currently have exams (for quick pick in bulk mode)
  const examDatesSummary = useMemo(() => {
    const map = new Map();
    exams.forEach((ex) => {
      if (selectedSemesterId !== 'all' && String(ex.hoc_ky_id) !== String(selectedSemesterId)) return;
      const ymd = toLocalYmd(ex.ngay_thi);
      if (!ymd) return;
      map.set(ymd, (map.get(ymd) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([ymd, count]) => ({ ymd, count }))
      .sort((a, b) => a.ymd.localeCompare(b.ymd));
  }, [exams, selectedSemesterId]);

  const scopedExams = useMemo(() => {
    return exams
      .filter((ex) => selectedSemesterId === 'all' || String(ex.hoc_ky_id) === String(selectedSemesterId))
      .sort((a, b) => toLocalYmd(a.ngay_thi).localeCompare(toLocalYmd(b.ngay_thi)));
  }, [exams, selectedSemesterId]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');

    if (mode === 'single' && exam) {
      const oldYmd = toLocalYmd(exam.ngay_thi);
      setSingleForm({
        ngay_thi_moi: addDaysYmd(oldYmd, 1),
        gio_bat_dau_moi: toTimeInput(exam.gio_bat_dau, '07:30'),
        gio_ket_thuc_moi: toTimeInput(exam.gio_ket_thuc, '09:00'),
        phong_thi_moi: exam.phong_thi || '',
        giang_vien_id_moi: exam.giang_vien_id || '',
        ly_do: ''
      });
    } else if (mode === 'bulk') {
      const defaultDate = examDatesSummary[0]?.ymd || '';
      setBulkScope('by_date');
      setBulkFromDate(defaultDate);
      setBulkSelectedIds([]);
      setBulkTargetType('shift_days');
      setBulkShiftDays(1);
      setBulkToDate(defaultDate ? addDaysYmd(defaultDate, 1) : '');
      setBulkReason('');
    }
  }, [isOpen, mode, exam]);

  // Conflict checker for Single mode
  const singleConflicts = useMemo(() => {
    if (mode !== 'single' || !exam || !singleForm.ngay_thi_moi) return [];
    const startA = timeToMinutes(singleForm.gio_bat_dau_moi);
    const endA = timeToMinutes(singleForm.gio_ket_thuc_moi);
    if (endA <= startA) return [];

    const roomA = String(singleForm.phong_thi_moi || '').trim().toLowerCase();
    const teacherA = singleForm.giang_vien_id_moi ? String(singleForm.giang_vien_id_moi) : '';
    const list = [];

    exams.forEach((other) => {
      if (other.id === exam.id) return;
      if (toLocalYmd(other.ngay_thi) !== singleForm.ngay_thi_moi) return;
      const startB = timeToMinutes(other.gio_bat_dau);
      const endB = timeToMinutes(other.gio_ket_thuc);
      if (!(startA < endB && endA > startB)) return;

      const roomB = String(other.phong_thi || '').trim().toLowerCase();
      if (roomA && roomB && roomA === roomB) {
        list.push(`Trùng phòng ${other.phong_thi} với môn "${other.ten_mon}" (${toTimeInput(other.gio_bat_dau)}–${toTimeInput(other.gio_ket_thuc)})`);
      }
      if (teacherA && other.giang_vien_id && String(other.giang_vien_id) === teacherA) {
        list.push(`Trùng cán bộ coi thi ${other.ten_giam_thi || ''} với môn "${other.ten_mon}" tại ${other.phong_thi}`);
      }
    });
    return list;
  }, [mode, exam, exams, singleForm]);

  // Preview list for Bulk mode
  const bulkPreviewItems = useMemo(() => {
    if (mode !== 'bulk') return [];
    const matched =
      bulkScope === 'by_date'
        ? scopedExams.filter((ex) => toLocalYmd(ex.ngay_thi) === bulkFromDate)
        : scopedExams.filter((ex) => bulkSelectedIds.includes(ex.id));

    return matched.map((ex) => {
      const oldYmd = toLocalYmd(ex.ngay_thi);
      const newYmd =
        bulkTargetType === 'to_date'
          ? bulkToDate
          : addDaysYmd(oldYmd, Number(bulkShiftDays || 0));
      return { ...ex, oldYmd, newYmd };
    });
  }, [mode, bulkScope, scopedExams, bulkFromDate, bulkSelectedIds, bulkTargetType, bulkToDate, bulkShiftDays]);

  if (!isOpen) return null;
  if (mode === 'single' && !exam) return null;

  const currentSem =
    mode === 'single' && exam
      ? semesters.find((s) => String(s.id) === String(exam.hoc_ky_id))
      : null;

  const toggleBulkExam = (id) => {
    setBulkSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'single') {
      if (!singleForm.ngay_thi_moi) {
        setError('Vui lòng chọn ngày thi mới.');
        return;
      }
      if (timeToMinutes(singleForm.gio_ket_thuc_moi) <= timeToMinutes(singleForm.gio_bat_dau_moi)) {
        setError('Giờ kết thúc mới phải lớn hơn giờ bắt đầu mới.');
        return;
      }
      if (singleForm.ly_do.trim().length < 5) {
        setError('Vui lòng nhập lý do dời lịch thi (tối thiểu 5 ký tự).');
        return;
      }

      try {
        setLoading(true);
        const res = await adminService.rescheduleExam(exam.id, {
          ngay_thi_moi: singleForm.ngay_thi_moi,
          gio_bat_dau_moi: toSqlTime(singleForm.gio_bat_dau_moi, '07:30:00'),
          gio_ket_thuc_moi: toSqlTime(singleForm.gio_ket_thuc_moi, '09:00:00'),
          phong_thi_moi: singleForm.phong_thi_moi.trim(),
          giang_vien_id_moi: singleForm.giang_vien_id_moi || null,
          ly_do: singleForm.ly_do.trim()
        });
        onSuccess?.(res.message, singleForm.ngay_thi_moi);
        onClose();
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Không thể dời lịch thi.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Bulk mode
    if (bulkPreviewItems.length === 0) {
      setError('Vui lòng chọn ít nhất 1 ca thi hoặc ngày thi có ca thi để dời lịch.');
      return;
    }
    if (bulkTargetType === 'to_date' && !bulkToDate) {
      setError('Vui lòng chọn ngày thi mới.');
      return;
    }
    if (bulkTargetType === 'shift_days' && (!Number(bulkShiftDays) || Number(bulkShiftDays) === 0)) {
      setError('Số ngày cần dời phải khác 0.');
      return;
    }
    if (bulkReason.trim().length < 5) {
      setError('Vui lòng nhập lý do dời lịch thi (tối thiểu 5 ký tự).');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        ly_do: bulkReason.trim(),
        hoc_ky_id: selectedSemesterId !== 'all' ? selectedSemesterId : undefined
      };
      if (bulkScope === 'by_date') {
        payload.from_date = bulkFromDate;
      } else {
        payload.exam_ids = bulkSelectedIds;
      }
      if (bulkTargetType === 'to_date') {
        payload.to_date = bulkToDate;
      } else {
        payload.shift_days = Number(bulkShiftDays);
      }

      const res = await adminService.bulkRescheduleExams(payload);
      const jumpDate = bulkPreviewItems[0]?.newYmd || null;
      onSuccess?.(res.message, jumpDate);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Không thể dời lịch thi hàng loạt.');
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
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
              <CalendarClock size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {mode === 'single' ? `Dời lịch thi: ${exam.ten_mon}` : 'Dời ngày / Dời lịch thi hàng loạt'}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'single'
                  ? `Ca thi #${exam.id} • Lưu lịch sử dời lịch và thông báo tự động qua Firebase`
                  : 'Dời toàn bộ ca thi của một ngày hoặc nhiều ca thi đã chọn sang lịch mới'}
              </p>
            </div>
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
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'single' ? (
              <>
                {/* Before -> After summary banner */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                  <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Lịch thi hiện tại
                    </div>
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Calendar size={12} className="text-slate-400" />
                      {formatYmdVi(toLocalYmd(exam.ngay_thi))}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <Clock size={11} />
                      {toTimeInput(exam.gio_bat_dau)} – {toTimeInput(exam.gio_ket_thuc)} • {exam.phong_thi}
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center justify-center text-[#1B4498]">
                    <ArrowRight size={18} />
                  </div>

                  <div className="bg-blue-50/70 rounded-lg p-2.5 border border-blue-200">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#1B4498] mb-1">
                      Lịch thi mới dự kiến
                    </div>
                    <div className="text-xs font-bold text-[#1B4498] flex items-center gap-1.5">
                      <Calendar size={12} />
                      {singleForm.ngay_thi_moi ? formatYmdVi(singleForm.ngay_thi_moi) : 'Chưa chọn'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-700 mt-0.5 flex items-center gap-1.5">
                      <Clock size={11} />
                      {singleForm.gio_bat_dau_moi} – {singleForm.gio_ket_thuc_moi} • {singleForm.phong_thi_moi || '---'}
                    </div>
                  </div>
                </div>

                {/* Quick Day Shift Buttons */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Dời nhanh từ ngày hiện tại ({formatYmdVi(toLocalYmd(exam.ngay_thi))})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 5, 7, 14].map((d) => {
                      const targetYmd = addDaysYmd(toLocalYmd(exam.ngay_thi), d);
                      const isActive = singleForm.ngay_thi_moi === targetYmd;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setSingleForm((p) => ({ ...p, ngay_thi_moi: targetYmd }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${
                            isActive
                              ? 'bg-[#1B4498] text-white border-[#1B4498] shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#1B4498]/50 hover:text-[#1B4498]'
                          }`}
                        >
                          +{d} ngày ({formatYmdVi(targetYmd).slice(0, 5)})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date + Room */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Ngày thi mới <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={currentSem?.ngay_bat_dau ? toLocalYmd(currentSem.ngay_bat_dau) : undefined}
                      max={currentSem?.ngay_ket_thuc ? toLocalYmd(currentSem.ngay_ket_thuc) : undefined}
                      value={singleForm.ngay_thi_moi}
                      onChange={(e) => setSingleForm((p) => ({ ...p, ngay_thi_moi: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                    />
                    {currentSem?.ngay_bat_dau && currentSem?.ngay_ket_thuc && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Khung {currentSem.ten_hoc_ky}: {formatYmdVi(currentSem.ngay_bat_dau)} – {formatYmdVi(currentSem.ngay_ket_thuc)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Phòng thi (giữ nguyên hoặc đổi)
                    </label>
                    <input
                      type="text"
                      required
                      value={singleForm.phong_thi_moi}
                      onChange={(e) => setSingleForm((p) => ({ ...p, phong_thi_moi: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                    />
                  </div>
                </div>

                {/* Shift presets + Time */}
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Khung giờ thi mới
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_SHIFTS.map((sh) => {
                      const active =
                        singleForm.gio_bat_dau_moi === sh.start && singleForm.gio_ket_thuc_moi === sh.end;
                      return (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() =>
                            setSingleForm((p) => ({
                              ...p,
                              gio_bat_dau_moi: sh.start,
                              gio_ket_thuc_moi: sh.end
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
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
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Giờ bắt đầu</label>
                      <input
                        type="time"
                        required
                        value={singleForm.gio_bat_dau_moi}
                        onChange={(e) => setSingleForm((p) => ({ ...p, gio_bat_dau_moi: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold focus:outline-none focus:border-[#1B4498]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Giờ kết thúc</label>
                      <input
                        type="time"
                        required
                        value={singleForm.gio_ket_thuc_moi}
                        onChange={(e) => setSingleForm((p) => ({ ...p, gio_ket_thuc_moi: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold focus:outline-none focus:border-[#1B4498]"
                      />
                    </div>
                  </div>
                </div>

                {/* Proctor */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Cán bộ coi thi / Điểm danh ca thi
                  </label>
                  <select
                    value={singleForm.giang_vien_id_moi}
                    onChange={(e) => setSingleForm((p) => ({ ...p, giang_vien_id_moi: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1B4498]"
                  >
                    <option value="">-- Chưa phân công --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.ho_ten} ({t.ma_gv})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Conflicts */}
                {singleConflicts.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800">
                      <AlertTriangle size={14} /> Cảnh báo trùng lịch tại thời điểm mới ({singleConflicts.length})
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {singleConflicts.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Reason */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Lý do dời lịch thi <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REASON_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setSingleForm((p) => ({ ...p, ly_do: chip }))}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-[#1B4498] text-[11px] font-medium text-slate-600 cursor-pointer transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    placeholder="Nhập lý do chi tiết để gửi kèm thông báo cho sinh viên và cán bộ coi thi..."
                    value={singleForm.ly_do}
                    onChange={(e) => setSingleForm((p) => ({ ...p, ly_do: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                  />
                </div>
              </>
            ) : (
              /* ==================== BULK MODE ==================== */
              <>
                <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setBulkScope('by_date')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      bulkScope === 'by_date' ? 'bg-white text-[#1B4498] shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Dời toàn bộ 1 ngày thi
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkScope('by_selection')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      bulkScope === 'by_selection' ? 'bg-white text-[#1B4498] shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Chọn từng ca thi ({bulkSelectedIds.length})
                  </button>
                </div>

                {bulkScope === 'by_date' ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Chọn ngày thi cần dời <span className="text-rose-500">*</span>
                    </label>
                    {examDatesSummary.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {examDatesSummary.slice(0, 10).map((d) => (
                          <button
                            key={d.ymd}
                            type="button"
                            onClick={() => {
                              setBulkFromDate(d.ymd);
                              setBulkToDate(addDaysYmd(d.ymd, Number(bulkShiftDays || 1)));
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              bulkFromDate === d.ymd
                                ? 'bg-[#1B4498] text-white border-[#1B4498]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#1B4498]/50'
                            }`}
                          >
                            {formatYmdVi(d.ymd)} ({d.count} ca)
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      type="date"
                      value={bulkFromDate}
                      onChange={(e) => setBulkFromDate(e.target.value)}
                      className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1B4498]"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Chọn các ca thi cần dời lịch
                    </label>
                    <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {scopedExams.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">Không có ca thi nào.</div>
                      ) : (
                        scopedExams.map((ex) => {
                          const checked = bulkSelectedIds.includes(ex.id);
                          return (
                            <button
                              key={ex.id}
                              type="button"
                              onClick={() => toggleBulkExam(ex.id)}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                                checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {checked ? (
                                  <CheckSquare size={15} className="text-[#1B4498] shrink-0" />
                                ) : (
                                  <Square size={15} className="text-slate-300 shrink-0" />
                                )}
                                <span className="font-bold text-slate-800 truncate">{ex.ten_mon}</span>
                                <span className="text-slate-400 shrink-0">• {ex.phong_thi}</span>
                              </div>
                              <span className="font-mono text-slate-600 shrink-0">
                                {formatYmdVi(toLocalYmd(ex.ngay_thi))} ({toTimeInput(ex.gio_bat_dau)})
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* How to move: Shift +N days OR Move to specific date */}
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkTargetType('shift_days')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        bulkTargetType === 'shift_days'
                          ? 'bg-[#1B4498] text-white border-[#1B4498]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Dời tiến / lùi số ngày (+/-)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkTargetType('to_date')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        bulkTargetType === 'to_date'
                          ? 'bg-[#1B4498] text-white border-[#1B4498]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Chuyển sang 1 ngày cố định
                    </button>
                  </div>

                  {bulkTargetType === 'shift_days' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {[1, 2, 3, 5, 7, 14].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBulkShiftDays(d)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            Number(bulkShiftDays) === d
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                          }`}
                        >
                          +{d} ngày
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5 ml-auto">
                        <span className="text-xs text-slate-500">Tùy chỉnh:</span>
                        <input
                          type="number"
                          value={bulkShiftDays}
                          onChange={(e) => setBulkShiftDays(e.target.value)}
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-center"
                        />
                        <span className="text-xs text-slate-500">ngày</span>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Ngày thi mới áp dụng cho tất cả ca đã chọn
                      </label>
                      <input
                        type="date"
                        value={bulkToDate}
                        onChange={(e) => setBulkToDate(e.target.value)}
                        className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:border-[#1B4498]"
                      />
                    </div>
                  )}
                </div>

                {/* Preview affected exams */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">
                    Xem trước ca thi sẽ dời ({bulkPreviewItems.length} ca)
                  </div>
                  {bulkPreviewItems.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400 text-center">
                      Chưa có ca thi nào khớp điều kiện chọn ở trên.
                    </div>
                  ) : (
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                      {bulkPreviewItems.map((item) => (
                        <div key={item.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-white">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800">{item.ten_mon}</span>
                            <span className="text-slate-400 ml-1.5">({item.phong_thi})</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono shrink-0">
                            <span className="text-slate-500 line-through">{formatYmdVi(item.oldYmd)}</span>
                            <ArrowRight size={12} className="text-[#1B4498]" />
                            <span className="font-bold text-[#1B4498]">
                              {item.newYmd ? formatYmdVi(item.newYmd) : '---'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bulk reason */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Lý do dời lịch thi <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REASON_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setBulkReason(chip)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-[#1B4498] text-[11px] font-medium text-slate-600 cursor-pointer transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    placeholder="Nhập lý do dời lịch thi hàng loạt..."
                    value={bulkReason}
                    onChange={(e) => setBulkReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
                  />
                </div>
              </>
            )}

            {/* Notification guarantee banner */}
            <div className="rounded-xl bg-blue-50/70 border border-blue-100 px-3.5 py-2.5 text-[11px] text-slate-600 flex items-start gap-2">
              <Bell size={14} className="text-[#1B4498] shrink-0 mt-0.5" />
              <span>
                Toàn bộ danh sách SBD & vị trí ngồi của thí sinh được giữ nguyên. Hệ thống sẽ ghi nhận vào <strong>Lịch sử dời lịch thi</strong> và tự động bắn thông báo Firebase tới thí sinh cùng cán bộ coi thi.
              </span>
            </div>
          </div>

          <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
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
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm cursor-pointer inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              <CalendarClock size={16} />
              {loading
                ? 'Đang xử lý...'
                : mode === 'single'
                  ? 'Xác nhận dời lịch thi'
                  : `Dời lịch ${bulkPreviewItems.length} ca thi`}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
