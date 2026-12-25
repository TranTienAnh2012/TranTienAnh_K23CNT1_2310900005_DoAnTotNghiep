import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CalendarCheck,
  UserCheck,
  CalendarClock,
  History,
  ArrowRight
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { formatYmdVi, toLocalYmd } from '../../../utils/semesterUtils';

export default function ExamDetailModal({ isOpen, onClose, exam, onEdit, onReschedule }) {
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!isOpen || !exam?.id) {
      setHistory([]);
      return;
    }
    let active = true;
    setLoadingHistory(true);
    adminService
      .getExamRescheduleHistory(exam.id)
      .then((res) => {
        if (active && res?.success) {
          setHistory(res.data || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, exam?.id]);

  if (!isOpen || !exam) return null;

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1B4498] flex items-center justify-center shrink-0">
              <CalendarCheck size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="m-0 text-base sm:text-lg font-semibold text-slate-900 truncate">
                Chi tiết Ca thi
              </h3>
              <p className="m-0 text-xs text-slate-500 font-mono">
                Ca thi ID #{exam.id}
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

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <div className="text-lg sm:text-xl font-bold text-slate-900">
              {exam.ma_mon ? `[${exam.ma_mon}] ` : ''}{exam.ten_mon}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#1B4498]">
                {exam.ten_hoc_ky}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  exam.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {exam.is_active ? 'Cổng check-in: Đang mở' : 'Cổng check-in: Đã đóng'}
              </span>
              {Number(exam.reschedule_count || 0) > 0 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                  <CalendarClock size={12} /> Đã dời lịch ({exam.reschedule_count} lần)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Ngày thi</span>
              <span className="text-sm font-semibold text-slate-900">
                {formatYmdVi(toLocalYmd(exam.ngay_thi))}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Khung giờ thi</span>
              <span className="text-sm font-semibold text-slate-900 font-mono">
                {String(exam.gio_bat_dau || '').slice(0, 5)} → {String(exam.gio_ket_thuc || '').slice(0, 5)}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Phòng thi</span>
              <span className="text-sm font-semibold text-slate-900">{exam.phong_thi}</span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <UserCheck size={13} /> Cán bộ coi thi / Điểm danh
              </span>
              <span className="text-sm font-semibold text-slate-900 mt-0.5 block">
                {exam.ten_giam_thi || 'Chưa phân công'}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl sm:col-span-2">
              <span className="text-xs text-slate-500 block">Thí sinh đã check-in Face AI</span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-sm font-semibold text-[#1B4498]">
                  {exam.checked_in_count || 0} / {exam.total_candidates || 0} thí sinh
                </span>
                <span className="text-xs text-slate-500 font-semibold">
                  {exam.total_candidates > 0 ? Math.round(((exam.checked_in_count || 0) / exam.total_candidates) * 100) : 0}%
                </span>
              </div>
            </div>
          </div>

          {/* Reschedule History Timeline */}
          {(loadingHistory || history.length > 0) && (
            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                <History size={14} />
                Lịch sử dời lịch thi ({history.length})
              </div>
              {loadingHistory ? (
                <div className="text-xs text-slate-400">Đang tải lịch sử...</div>
              ) : (
                <div className="space-y-2">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-amber-50/60 border border-amber-200/70 p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-mono font-bold text-slate-800">
                        <span className="text-slate-500 line-through">
                          {formatYmdVi(item.ngay_thi_cu)} ({String(item.gio_bat_dau_cu || '').slice(0, 5)})
                        </span>
                        <ArrowRight size={12} className="text-amber-700" />
                        <span className="text-[#1B4498]">
                          {formatYmdVi(item.ngay_thi_moi)} ({String(item.gio_bat_dau_moi || '').slice(0, 5)})
                        </span>
                        {item.phong_thi_cu !== item.phong_thi_moi && (
                          <span className="text-[11px] text-slate-600 font-sans">
                            • Phòng: {item.phong_thi_cu} → {item.phong_thi_moi}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-700">
                        <strong>Lý do:</strong> {item.ly_do}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.loai_doi === 'bulk' ? 'Dời hàng loạt' : 'Dời đơn lẻ'}
                        {item.nguoi_thuc_hien ? ` • Thực hiện bởi @${item.nguoi_thuc_hien}` : ''}
                        {item.created_at ? ` • ${new Date(item.created_at).toLocaleString('vi-VN')}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-sm cursor-pointer"
          >
            Đóng
          </button>
          {onReschedule && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onReschedule(exam);
              }}
              className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-sm cursor-pointer inline-flex items-center gap-1.5"
            >
              <CalendarClock size={15} />
              Dời lịch thi
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onEdit) onEdit(exam);
            }}
            className="px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer shadow-sm"
          >
            Chỉnh sửa
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
