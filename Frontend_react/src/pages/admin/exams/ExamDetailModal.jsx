import React from 'react';
import { createPortal } from 'react-dom';
import { X, CalendarCheck, Clock, MapPin, Users, CheckCircle2, UserCheck } from 'lucide-react';

export default function ExamDetailModal({ isOpen, onClose, exam, onEdit }) {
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
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="pb-5 border-b border-slate-100 mb-5">
            <div className="text-lg sm:text-xl font-bold text-slate-900">
              Môn thi: {exam.ten_mon}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#1B4498]">
                {exam.ten_hoc_ky}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  exam.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {exam.is_active ? 'Cổng check-in: Đang mở' : 'Cổng check-in: Đã đóng'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Ngày thi</span>
              <span className="text-sm font-semibold text-slate-900">
                {new Date(exam.ngay_thi).toLocaleDateString('vi-VN')}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Khung giờ thi</span>
              <span className="text-sm font-semibold text-slate-900">
                {exam.gio_bat_dau} → {exam.gio_ket_thuc}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 block">Phòng thi</span>
              <span className="text-sm font-semibold text-slate-900">{exam.phong_thi}</span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl">
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <UserCheck size={13} /> Cán bộ coi thi / Giám thị
              </span>
              <span className="text-sm font-semibold text-slate-900 mt-0.5 block">
                {exam.ten_giam_thi || 'Chưa phân công'}
              </span>
            </div>

            <div className="bg-slate-50 px-4 py-3 rounded-xl sm:col-span-2">
              <span className="text-xs text-slate-500 block">Thí sinh đã check-in FaceAI</span>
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
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-sm cursor-pointer"
          >
            Đóng
          </button>
          <button
            onClick={() => {
              onClose();
              if (onEdit) onEdit(exam);
            }}
            className="px-4 py-2 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer shadow-sm"
          >
            Chỉnh sửa
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
