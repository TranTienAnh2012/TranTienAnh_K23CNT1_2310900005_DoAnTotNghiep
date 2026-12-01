import React from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  GraduationCap, 
  ShieldCheck, 
  Info, 
  ExternalLink, 
  Trash2, 
  CheckCheck,
  Share2
} from 'lucide-react';

/**
 * Modal Popup Xem Chi Tiết Thông Báo
 * Hiển thị đầy đủ 100% nội dung, giữ nguyên format xuống dòng và biến link URL thành hyperlink clickable
 */
export default function NotificationDetailModal({ isOpen, notification, onClose, onDelete, onNavigate }) {
  if (!isOpen || !notification) return null;

  // Lấy icon và màu sắc theo loại thông báo
  const getTypeMeta = (type) => {
    switch (type) {
      case 'exam':
        return {
          icon: Calendar,
          color: 'text-purple-600 bg-purple-50 border-purple-200',
          label: 'Lịch thi cử'
        };
      case 'schedule':
        return {
          icon: Clock,
          color: 'text-sky-600 bg-sky-50 border-sky-200',
          label: 'Lịch học & Điều phối'
        };
      case 'academic':
        return {
          icon: GraduationCap,
          color: 'text-amber-600 bg-amber-50 border-amber-200',
          label: 'Học vụ & Đào tạo'
        };
      case 'security':
      case 'face_ai':
        return {
          icon: ShieldCheck,
          color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
          label: 'Xác minh Face AI'
        };
      default:
        return {
          icon: Info,
          color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
          label: 'Thông báo Hệ thống'
        };
    }
  };

  const meta = getTypeMeta(notification.loai_thong_bao);
  const IconComponent = meta.icon;

  // Tự động nhận diện URL trong văn bản và biến thành link
  const renderFormattedContent = (text) => {
    if (!text) return null;
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);

    return parts.map((part, index) => {
      if (part.match(urlRegex)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline font-semibold break-all inline-flex items-center gap-1 mx-0.5"
          >
            {part} <ExternalLink size={12} className="inline" />
          </a>
        );
      }
      return part;
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
    >
      <div 
        className="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 via-blue-50/40 to-slate-50 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-sm ${meta.color}`}>
              <IconComponent size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {meta.label}
                </span>
                {notification.muc_do_uu_tien === 'URGENT' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200 animate-pulse">
                    Khẩn cấp
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {notification.created_at ? new Date(notification.created_at).toLocaleString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric'
                }) : 'Vừa xong'}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nội dung chi tiết thông báo */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          <h3 className="text-base font-bold text-slate-900 leading-snug">
            {notification.tieu_de}
          </h3>

          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-normal bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
            {renderFormattedContent(notification.noi_dung)}
          </div>

          {/* Dữ liệu phụ nếu có */}
          {notification.du_lieu_phu && (
            <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-[11px] text-slate-600">
              <span className="font-bold text-blue-900 block mb-1">Thông tin bổ sung:</span>
              <pre className="font-mono text-[10px] text-slate-700 overflow-x-auto whitespace-pre-wrap">
                {typeof notification.du_lieu_phu === 'string' 
                  ? notification.du_lieu_phu 
                  : JSON.stringify(notification.du_lieu_phu, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 shrink-0">
          <div>
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(notification.id);
                  onClose();
                }}
                className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
              >
                <Trash2 size={14} />
                Xóa thông báo
              </button>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl transition-all cursor-pointer"
            >
              Đóng
            </button>

            {notification.duong_dan_dieu_huong && notification.duong_dan_dieu_huong !== '/' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onNavigate) {
                    onNavigate(notification.duong_dan_dieu_huong);
                  }
                }}
                className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#1B4498] hover:bg-[#15367A] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-900/10 cursor-pointer"
              >
                <span>Xem trang liên quan</span>
                <ExternalLink size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
