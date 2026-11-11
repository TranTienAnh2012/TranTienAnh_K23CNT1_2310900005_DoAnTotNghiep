import React from 'react';
import { Link } from 'react-router-dom';

export default function UniversityFooter() {
  return (
    <footer id="footer" className="bg-[#071223] text-gray-400 text-xs pt-16 pb-12 border-t border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Columns Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-12">
          {/* Col 1: Identity */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3 bg-white/10 p-2.5 rounded-lg w-fit mb-3">
              <div className="w-10 h-10 rounded bg-white p-1 flex items-center justify-center shrink-0">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCNi8pHXF4a3rxhynEey5CcPYMmDyZ-FIONtmmn4Vt6Ts88379elLdHITmTYQbAqRklC1EXwSIrQrtDwQFWDGxv2LLMCkIK0zE7R3etXmVzLOq_UEgGVeNr4hS4fs4BVd7hD0ilgZVwX1YtaJiHfIwB_peS2-QkWbjL01AkMtgaNkKclqEJ0swYi_Q8C4AUwU7ZNmV7xXFtNyjIDJ7eIaUSRQVizRRE-cZr6OVkOJr6c2RrxrM4HhIjog"
                  alt="SmartEdu Edu Platform"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="border-l border-gray-600 pl-3">
                <div className="text-sm font-bold tracking-wider text-white">SmartEdu Edu Platform</div>
                <div className="text-[10px] text-gray-300 font-medium tracking-wider uppercase">Đại học Nguyễn Trãi</div>
              </div>
            </div>
            <p className="text-gray-400 max-w-sm text-xs leading-relaxed">
              Đại học Nguyễn Trãi & SmartEdu: Kết nối tri thức. Khơi mở tiềm năng. Cùng kiến tạo những giá trị mới.
            </p>
            <div className="flex items-center space-x-4 pt-2">
              <span className="text-gray-300 hover:text-white transition cursor-pointer">Trang cộng đồng ↗</span>
              <span className="text-gray-600">•</span>
              <span className="text-gray-300 hover:text-white transition cursor-pointer">Kênh video ↗</span>
            </div>
          </div>

          {/* Col 2: Khám phá */}
          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Khám phá</h4>
            <ul className="space-y-2.5">
              <li><Link className="hover:text-white transition" to="/gioi-thieu">Về Đại học Nguyễn Trãi</Link></li>
              <li><Link className="hover:text-white transition" to="/dao-tao">Đào tạo và ngành học</Link></li>
              <li><Link className="hover:text-white transition" to="/nghien-cuu">Khoa học và công nghệ</Link></li>
              <li><Link className="hover:text-white transition" to="/doi-song-sinh-vien">Đời sống sinh viên</Link></li>
            </ul>
          </div>

          {/* Col 3: Truy cập nhanh */}
          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Truy cập nhanh</h4>
            <ul className="space-y-2.5">
              <li><Link className="hover:text-white transition" to="/login">Cổng sinh viên SmartEdu</Link></li>
              <li><Link className="hover:text-white transition" to="/tuyensinh">Cổng Tuyển sinh 2026</Link></li>
              <li><Link className="hover:text-white transition" to="/tin-tuc">Thông báo & Tin tức</Link></li>
              <li><Link className="hover:text-white transition" to="/doi-song-sinh-vien">Thư viện điện tử</Link></li>
            </ul>
          </div>

          {/* Col 4: Kết nối chính thức */}
          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Kết nối chính thức</h4>
            <ul className="space-y-2.5">
              <li><a className="hover:text-white transition" href="https://ntu-uni.edu.vn" target="_blank" rel="noreferrer">ntu-uni.edu.vn</a></li>
              <li><a className="hover:text-white transition" href="https://tuyensinh.ntu-uni.edu.vn" target="_blank" rel="noreferrer">tuyensinh.ntu-uni.edu.vn</a></li>
              <li><span className="hover:text-white transition cursor-pointer">Hotline: 098.192.4302</span></li>
              <li><span className="hover:text-white transition cursor-pointer">Hà Đông, Hà Nội</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Legal Links */}
        <div className="pt-8 border-t border-gray-800/80 flex flex-col sm:flex-row items-center justify-between text-[11px] text-gray-500 gap-4">
          <div>© Đại học Nguyễn Trãi x SmartEdu Platform 2026. Mọi quyền được bảo lưu.</div>
          <div className="flex items-center space-x-6">
            <span className="hover:text-gray-300 transition cursor-pointer">Quy chế đào tạo</span>
            <span>•</span>
            <span className="hover:text-gray-300 transition cursor-pointer">Chính sách bảo mật</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

