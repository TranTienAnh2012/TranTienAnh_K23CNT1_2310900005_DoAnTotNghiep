import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, AlertTriangle } from 'lucide-react';
import { adminService } from '../../../services/adminService';

export default function ExamDeleteModal({ isOpen, onClose, exam, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !exam) return null;

  const handleDelete = async () => {
    try {
      setLoading(true);
      setError('');
      await adminService.deleteExam(exam.id);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa ca thi này.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 text-center overflow-y-auto flex-1">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100 shadow-sm">
            <AlertTriangle size={28} />
          </div>

          <h3 className="text-lg font-bold text-slate-800 mb-2">
            Xác nhận xóa Ca thi
          </h3>

          <p className="text-sm text-slate-600 mb-4 leading-relaxed">
            Bạn có chắc chắn muốn xóa ca thi môn{' '}
            <strong className="text-slate-900 font-bold">{exam.ten_mon}</strong> (Phòng:{' '}
            <strong className="text-slate-900 font-bold">{exam.phong_thi}</strong>, Ngày:{' '}
            <strong className="text-slate-900 font-bold">{new Date(exam.ngay_thi).toLocaleDateString('vi-VN')}</strong>)?
          </p>

          <div className="bg-rose-50/80 border border-rose-200/80 rounded-xl p-3 text-xs text-rose-800 text-left font-medium">
            Ca thi sẽ được chuyển sang trạng thái đã xóa. Toàn bộ danh sách số báo danh và lịch sử check-in của thí sinh sẽ được lưu trữ an toàn.
          </div>

          {error && (
            <div className="mt-3 p-3 bg-rose-100 text-rose-700 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm hover:bg-slate-100 hover:text-slate-800 transition-colors shadow-sm disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={loading}
            className="px-5 py-2 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-700 transition-colors shadow-sm inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Trash2 size={16} />
            {loading ? 'Đang xóa...' : 'Xác nhận xóa'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
