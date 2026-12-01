import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, SearchX } from 'lucide-react';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-lg p-6 sm:p-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1B4498] border border-blue-100 flex items-center justify-center mx-auto mb-5">
          <SearchX className="w-8 h-8" />
        </div>
        <div className="text-xs font-extrabold uppercase tracking-widest text-[#1B4498] mb-1">
          Lỗi 404
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Không tìm thấy trang yêu cầu
        </h1>
        <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
          Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi trên hệ thống SmartEdu Đại học Nguyễn Trãi.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>
          <Link
            to="/"
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
