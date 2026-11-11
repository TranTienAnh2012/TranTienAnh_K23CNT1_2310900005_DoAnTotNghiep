import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';

export default function EssentialInfoSection() {
  return (
    <section id="essential-info" className="py-16 bg-gray-50 border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Heading */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A]">
              <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
              <span>THÔNG TIN CẦN BIẾT</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
              Đúng thông tin.<br />
              Đúng thời điểm.
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed max-w-sm">
              Lối vào các thông báo chính thức, giúp bạn chủ động trong học tập và công việc.
            </p>
            <Link className="inline-flex items-center text-sm font-semibold text-[#E85A2A] hover:underline pt-2" to="/tin-tuc">
              <span>Xem tất cả thông báo</span>
              <ChevronRight className="w-4 h-4 ml-1" />
            </Link>
          </div>

          {/* Right Quick Portal Links List */}
          <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-gray-200/80 divide-y divide-gray-100">
            <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/tuyensinh">
              <div className="flex items-center space-x-6">
                <span className="text-xs font-bold text-orange-600 uppercase tracking-wider w-20 shrink-0">TUYỂN SINH</span>
                <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                  Tra cứu đề án và thông báo tuyển sinh hiện hành
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
            </Link>

            <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
              <div className="flex items-center space-x-6">
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider w-20 shrink-0">HỌC VỤ</span>
                <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                  Lịch học, lịch thi và hướng dẫn đăng ký học phần
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
            </Link>

            <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
              <div className="flex items-center space-x-6">
                <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider w-20 shrink-0">SINH VIÊN</span>
                <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                  Hướng dẫn thủ tục và các dịch vụ hỗ trợ người học
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
            </Link>

            <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
              <div className="flex items-center space-x-6">
                <span className="text-xs font-bold text-purple-600 uppercase tracking-wider w-20 shrink-0">GIẢNG VIÊN</span>
                <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                  Lịch công tác và thông tin điều hành
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

