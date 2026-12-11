import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { toLocalYmd } from '../../../utils/semesterUtils';

export default function SemesterEditModal({ isOpen, onClose, semester, onSuccess }) {
  const [formData, setFormData] = useState({
    ten_hoc_ky: '',
    nam_hoc: '',
    ngay_bat_dau: '',
    ngay_ket_thuc: '',
    is_active: false
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (semester) {
      setFormData({
        ten_hoc_ky: semester.ten_hoc_ky || '',
        nam_hoc: semester.nam_hoc || '',
        ngay_bat_dau: toLocalYmd(semester.ngay_bat_dau),
        ngay_ket_thuc: toLocalYmd(semester.ngay_ket_thuc),
        is_active: Boolean(semester.is_active)
      });
      setError('');
    }
  }, [semester, isOpen]);

  if (!isOpen || !semester) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.ten_hoc_ky || !formData.nam_hoc || !formData.ngay_bat_dau || !formData.ngay_ket_thuc) {
      setError('Vui lòng điền đủ tất cả các trường.');
      return;
    }
    if (formData.ngay_bat_dau >= formData.ngay_ket_thuc) {
      setError('Ngày bắt đầu phải nhỏ hơn Ngày kết thúc.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await adminService.updateSemester(semester.id, formData);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Có lỗi xảy ra khi cập nhật học kỳ.');
    } finally {
      setLoading(false);
    }
  };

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
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Cập nhật Học kỳ
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              Học kỳ ID #{semester.id}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Tên Học kỳ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.ten_hoc_ky}
                  onChange={(e) => setFormData({ ...formData, ten_hoc_ky: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Năm học <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="2024-2025"
                  value={formData.nam_hoc}
                  onChange={(e) => setFormData({ ...formData, nam_hoc: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Ngày bắt đầu <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.ngay_bat_dau}
                  onChange={(e) => setFormData({ ...formData, ngay_bat_dau: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Ngày kết thúc <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.ngay_ket_thuc}
                  onChange={(e) => setFormData({ ...formData, ngay_ket_thuc: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all font-medium"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] cursor-pointer"
                />
                <span>Đặt làm Học kỳ hiện hành duy nhất của hệ thống</span>
              </label>
              <p className="text-[11px] text-slate-500 mt-1 ml-6">
                Khi bật tùy chọn này, các học kỳ khác sẽ tự động tắt trạng thái hiện hành để đảm bảo toàn hệ thống chỉ có 1 học kỳ hiện tại.
              </p>
            </div>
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
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-[#1B4498] text-white font-semibold text-sm hover:bg-[#15367A] transition-colors shadow-sm inline-flex items-center gap-2 disabled:opacity-50"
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
