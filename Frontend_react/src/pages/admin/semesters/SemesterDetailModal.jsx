import React from 'react';
import { X, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { formatYmdVi, getSemesterTimeMeta } from '../../../utils/semesterUtils';

export default function SemesterDetailModal({ isOpen, onClose, semester, onEdit }) {
  if (!isOpen || !semester) return null;
  const timeMeta = getSemesterTimeMeta(semester);

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center border border-[#1B4498]/15 shrink-0">
              <Calendar size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-800 truncate">
                Chi tiết Học kỳ & Niên khóa
              </h3>
              <p className="text-xs text-slate-500">
                Năm học {semester.nam_hoc}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="pb-5 border-b border-slate-100 mb-5">
            <div className="text-lg font-bold text-slate-900 break-words">
              {semester.ten_hoc_ky}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {semester.is_active && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
                  <CheckCircle2 size={12} />
                  Học kỳ hiện hành
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  timeMeta.status === 'ongoing'
                    ? 'bg-blue-50 text-[#1B4498] border-blue-200'
                    : timeMeta.status === 'upcoming'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <Clock size={12} />
                {timeMeta.label}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Năm học</span>
              <span className="text-sm font-semibold text-slate-800">{semester.nam_hoc}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Mã định danh ID</span>
              <span className="text-sm font-semibold text-slate-800 font-mono">#{semester.id}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Ngày bắt đầu</span>
              <span className="text-sm font-semibold text-slate-800">
                {formatYmdVi(semester.ngay_bat_dau)}
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Ngày kết thúc</span>
              <span className="text-sm font-semibold text-slate-800">
                {formatYmdVi(semester.ngay_ket_thuc)}
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Số lớp học phần</span>
              <span className="text-sm font-semibold text-slate-800">{semester.total_courses ?? 0} lớp</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Tổng buổi học / Ca thi</span>
              <span className="text-sm font-semibold text-slate-800">
                {semester.total_sessions ?? 0} buổi • {semester.total_exams ?? 0} ca thi
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm hover:bg-slate-100 hover:text-slate-800 transition-colors shadow-sm"
          >
            Đóng
          </button>
          <button
            onClick={() => {
              onClose();
              if (onEdit) onEdit(semester);
            }}
            className="px-4 py-2 rounded-xl bg-[#1B4498] text-white font-semibold text-sm hover:bg-[#15367A] transition-colors shadow-sm"
          >
            Chỉnh sửa
          </button>
        </div>
      </div>
    </div>
  );
}
