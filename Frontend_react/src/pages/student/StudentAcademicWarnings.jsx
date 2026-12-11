import React, { useState, useEffect } from 'react';
import { studentService } from '../../services/studentService';
import { AlertTriangle, CheckCircle2, ShieldAlert, Calendar } from 'lucide-react';

const LEVEL_META = {
  NhacNho: { label: 'Nhắc nhở học tập', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  CanhBao_Muc1: { label: 'Cảnh báo học vụ Mức 1', badge: 'bg-orange-50 text-orange-800 border-orange-200' },
  CanhBao_Muc2: { label: 'Cảnh báo học vụ Mức 2', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
  BuocThoiHoc: { label: 'Buộc thôi học', badge: 'bg-red-700 text-white border-red-800' }
};

const STATUS_META = {
  DangTheoDoi: { label: 'Đang theo dõi', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  DaKhacPhuc: { label: 'Đã khắc phục', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ThiHanhKyLuat: { label: 'Thi hành kỷ luật', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
};

export default function StudentAcademicWarnings() {
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWarnings = async () => {
      try {
        setLoading(true);
        const res = await studentService.getAcademicWarnings();
        if (res?.success) {
          setWarnings(res.data || []);
        } else if (res?.data?.success) {
          setWarnings(res.data.data || []);
        } else if (Array.isArray(res)) {
          setWarnings(res);
        }
      } catch (err) {
        console.error('Lỗi tải cảnh báo:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchWarnings();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium text-sm">Đang tải dữ liệu học vụ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 mb-1">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Quy chế Đào tạo &amp; Học vụ</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Theo dõi Cảnh báo Học vụ</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
            Quy định xử lý học vụ theo tín chỉ: Nhắc nhở, Cảnh báo Mức 1, Mức 2 và Buộc thôi học khi GPA thấp hoặc nợ môn quá hạn
          </p>
        </div>
      </div>

      {warnings.length === 0 ? (
        <div className="bg-emerald-50/60 rounded-2xl p-6 sm:p-8 border border-emerald-200 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h3 className="text-base font-bold text-emerald-900">Tình trạng Học vụ Bình thường</h3>
          <p className="text-xs sm:text-sm text-emerald-700 max-w-lg mx-auto">
            Chúc mừng bạn! Hiện tại bạn không có bất kỳ nhắc nhở hay quyết định cảnh báo học vụ nào từ Nhà trường và Khoa.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {warnings.map((w) => {
            const lvl = LEVEL_META[w.muc_canh_bao] || { label: w.muc_canh_bao, badge: 'bg-rose-100 text-rose-800 border-rose-200' };
            const st = STATUS_META[w.trang_thai_khac_phuc] || { label: w.trang_thai_khac_phuc || 'Đang theo dõi', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
            return (
              <div key={w.id} className="bg-white rounded-2xl p-4 sm:p-6 border border-rose-200 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${lvl.badge}`}>
                      {lvl.label}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${st.cls}`}>
                      {st.label}
                    </span>
                    {w.ten_hoc_ky && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1B4498] border border-blue-100">
                        <Calendar className="w-3 h-3" />
                        {w.ten_hoc_ky} ({w.nam_hoc})
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    Ngày ban hành: {w.ngay_ra_quyet_dinh ? String(w.ngay_ra_quyet_dinh).slice(0, 10) : '---'}
                  </span>
                </div>

                <p className="text-sm font-semibold text-slate-900 leading-relaxed break-words">{w.ly_do}</p>

                {w.so_quyet_dinh && (
                  <p className="text-xs text-slate-500">
                    Số quyết định: <strong className="font-mono text-slate-700">{w.so_quyet_dinh}</strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
