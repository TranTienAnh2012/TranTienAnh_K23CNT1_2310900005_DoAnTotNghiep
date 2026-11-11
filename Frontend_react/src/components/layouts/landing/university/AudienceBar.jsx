import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

export default function AudienceBar() {
  return (
    <section className="border-b border-gray-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
          {/* Audience Item 1 */}
          <Link className="group py-6 sm:px-6 first:pl-0 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/tuyensinh">
            <div className="p-2.5 rounded bg-orange-50 text-[#E85A2A] group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
              </svg>
            </div>
            <div>
              <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                <span>Tôi là thí sinh</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
              <p className="text-xs text-gray-500 mt-1">Ngành học & tuyển sinh 2026</p>
            </div>
          </Link>

          {/* Audience Item 2 */}
          <Link className="group py-6 sm:px-6 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/login">
            <div className="p-2.5 rounded bg-blue-50 text-blue-600 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
              </svg>
            </div>
            <div>
              <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                <span>Tôi là sinh viên</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
              <p className="text-xs text-gray-500 mt-1">Học vụ & dịch vụ sinh viên</p>
            </div>
          </Link>

          {/* Audience Item 3 */}
          <Link className="group py-6 sm:px-6 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/login">
            <div className="p-2.5 rounded bg-emerald-50 text-emerald-600 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
              </svg>
            </div>
            <div>
              <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                <span>Tôi là giảng viên</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
              <p className="text-xs text-gray-500 mt-1">Giảng dạy & nghiên cứu</p>
            </div>
          </Link>

          {/* Audience Item 4 */}
          <Link className="group py-6 sm:px-6 last:pr-0 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/doi-song-sinh-vien">
            <div className="p-2.5 rounded bg-purple-50 text-purple-600 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
              </svg>
            </div>
            <div>
              <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                <span>Tôi là đối tác</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
              <p className="text-xs text-gray-500 mt-1">Hợp tác & kết nối doanh nghiệp</p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}

