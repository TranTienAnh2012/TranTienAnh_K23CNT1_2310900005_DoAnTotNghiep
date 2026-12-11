import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { adminService } from '../../../services/adminService';

export default function ClassEditModal({ isOpen, onClose, cls, targetClass, faculties, cohorts = [], onSuccess }) {
  const currentClass = targetClass || cls;
  const [formData, setFormData] = useState({
    ten_lop: '',
    khoa_hoc: '',
    khoa_hoc_id: '',
    khoa_id: '',
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (currentClass) {
      const matchedCohort = cohorts.find(
        (co) => String(co.id) === String(currentClass.khoa_hoc_id) || String(co.nien_khoa) === String(currentClass.khoa_hoc)
      );
      setFormData({
        ten_lop: currentClass.ten_lop || '',
        khoa_hoc: matchedCohort?.nien_khoa || currentClass.khoa_hoc || '',
        khoa_hoc_id: matchedCohort?.id || currentClass.khoa_hoc_id || '',
        khoa_id: currentClass.khoa_id || '',
        is_active: typeof currentClass.is_active !== 'undefined' ? Boolean(currentClass.is_active) : true
      });
      setError('');
    }
  }, [currentClass, cohorts, isOpen]);

  if (!isOpen || !currentClass) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.ten_lop || (!formData.khoa_hoc_id && !formData.khoa_hoc) || !formData.khoa_id) {
      setError('Vui lòng điền đủ tên lớp, khóa đào tạo và khoa.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await adminService.updateClass(currentClass.id, formData);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật lớp.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 transition-opacity animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-800 truncate">
              Cập nhật Lớp sinh hoạt
            </h3>
            <p className="text-xs text-slate-500 font-mono truncate">
              Mã lớp: {currentClass.ma_lop}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                Tên Lớp Sinh Hoạt <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.ten_lop}
                onChange={(e) => setFormData({ ...formData, ten_lop: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Khóa Đào Tạo <span className="text-rose-500">*</span>
                </label>
                {cohorts.length > 0 ? (
                  <select
                    required
                    value={formData.khoa_hoc_id}
                    onChange={(e) => {
                      const chosen = cohorts.find((co) => String(co.id) === String(e.target.value));
                      setFormData({
                        ...formData,
                        khoa_hoc_id: e.target.value,
                        khoa_hoc: chosen?.nien_khoa || formData.khoa_hoc
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium cursor-pointer"
                  >
                    <option value="">-- Chọn khóa đào tạo --</option>
                    {cohorts.map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={formData.khoa_hoc}
                    onChange={(e) => setFormData({ ...formData, khoa_hoc: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Khoa Quản Lý <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.khoa_id}
                  onChange={(e) => setFormData({ ...formData, khoa_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium cursor-pointer"
                >
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.ten_khoa}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm hover:bg-slate-100 hover:text-slate-800 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-[#1B4498] text-white font-semibold text-sm hover:bg-[#15367A] transition-colors shadow-sm hover:shadow inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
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
