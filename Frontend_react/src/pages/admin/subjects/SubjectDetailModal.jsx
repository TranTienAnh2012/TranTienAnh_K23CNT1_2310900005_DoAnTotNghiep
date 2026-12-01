import React from 'react';
import { X, BookOpen, Building2, CheckCircle2 } from 'lucide-react';

export default function SubjectDetailModal({ isOpen, onClose, subject, onEdit }) {
  if (!isOpen || !subject) return null;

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
              <BookOpen size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-800 truncate">
                Chi tiết Môn học
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Mã môn: {subject.ma_mon}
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
              {subject.ten_mon}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/15">
                {subject.so_tin_chi} Tín chỉ
              </span>
              {subject.so_buoi_hoc && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-50 text-slate-700 border border-slate-200">
                  {subject.so_buoi_hoc} Buổi học
                </span>
              )}
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  subject.is_active !== false
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {subject.is_active !== false ? 'Đang giảng dạy' : 'Tạm dừng'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Mã môn học</span>
              <span className="text-sm font-semibold text-slate-800 font-mono">{subject.ma_mon}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Số tín chỉ tích lũy</span>
              <span className="text-sm font-semibold text-slate-800">{subject.so_tin_chi} TC</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Số buổi quy định</span>
              <span className="text-sm font-semibold text-[#1B4498]">{subject.so_buoi_hoc ? `${subject.so_buoi_hoc} buổi` : '—'}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80 sm:col-span-3">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Khoa / Bộ môn phụ trách</span>
              <span className="text-sm font-semibold text-slate-800">{subject.ten_khoa || 'Chưa gán'}</span>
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
              if (onEdit) onEdit(subject);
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
