import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function CommunitySection() {
  return (
    <section id="community" className="py-16 bg-gray-50 border-t border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Content */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A]">
              <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
              <span>MỘT CỘNG ĐỒNG, NHIỀU KẾT NỐI</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
              Cùng kiến tạo những giá trị bền vững.
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Dù bạn đang tìm kiếm cơ hội hợp tác, muốn kết nối với nhà trường hay tiếp tục hành trình cùng cộng đồng cựu sinh viên, hãy bắt đầu từ đây.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                className="inline-flex items-center px-5 py-2.5 bg-[#0b192e] hover:bg-[#071223] text-white text-xs font-semibold rounded uppercase tracking-wider transition"
                to="/doi-song-sinh-vien"
              >
                <span>Kết nối với nhà trường</span>
                <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
              </Link>
              <Link
                className="inline-flex items-center px-5 py-2.5 bg-white border border-gray-300 hover:border-gray-400 text-gray-800 text-xs font-semibold rounded uppercase tracking-wider transition"
                to="/doi-song-sinh-vien"
              >
                Cộng đồng cựu sinh viên ↗
              </Link>
            </div>
          </div>

          {/* Right Campus Community Image */}
          <div className="lg:col-span-6">
            <div className="rounded-xl overflow-hidden shadow-lg aspect-[16/10] bg-gray-200">
              <img
                alt="Cộng đồng sinh viên cựu sinh viên Đại học Nguyễn Trãi"
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDsZtlvEHcZY9HA_gROnbB0w-lOOyjMkOmyuAhXIqMRESGp9xOTLbbXtdm686mEJZM1j3e6YXkHifsAXGDB9fwAveNrnZCdhaDNXOcNt7dPACmAJi1H9rHqSF9udie-FirHCqFfncEmhZhOAljMd7eAIR1-FHbXbglpZFUIHTSDbogf6mJ_smcNhCGZpHf4N1yFKqsqAw6fke2UDpfQPvab-XCtXNOBnOsBLUJJmV2B"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

