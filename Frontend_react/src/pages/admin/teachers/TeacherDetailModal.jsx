import React from 'react';
import { X, CheckCircle2, AlertCircle, Building2, Mail, User, Shield } from 'lucide-react';

export default function TeacherDetailModal({ isOpen, onClose, teacher, onEdit }) {
  if (!isOpen || !teacher) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center border border-[#1B4498]/15 shrink-0">
              <User size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-800 truncate">
                Hồ sơ Giảng viên
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Mã GV: {teacher.ma_gv}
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

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100 mb-5">
            <div className="w-16 h-16 rounded-full bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center text-xl font-bold border-2 border-slate-200 shrink-0">
              {teacher.ho_ten ? teacher.ho_ten.charAt(0) : 'G'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-lg font-bold text-slate-900 truncate">
                {teacher.ho_ten}
              </div>
              <div className="flex flex-wrap gap-2 mt-1.5">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    teacher.is_active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {teacher.is_active ? 'Đang công tác' : 'Tạm nghỉ'}
                </span>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/15">
                  {teacher.ten_khoa || 'Chưa phân khoa'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Mã giảng viên</span>
              <span className="text-sm font-semibold text-slate-800 font-mono">{teacher.ma_gv}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Tài khoản đăng nhập</span>
              <span className="text-sm font-semibold text-slate-800 font-mono">
                @{teacher.username || teacher.ma_gv}
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80 sm:col-span-2">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Email công vụ</span>
              <span className="text-sm font-semibold text-slate-800 break-all">{teacher.email}</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/80 sm:col-span-2">
              <span className="text-xs font-medium text-slate-400 block mb-0.5">Khoa / Bộ môn công tác</span>
              <span className="text-sm font-semibold text-slate-800">{teacher.ten_khoa || 'Chưa xác định'}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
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
              if (onEdit) onEdit(teacher);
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
