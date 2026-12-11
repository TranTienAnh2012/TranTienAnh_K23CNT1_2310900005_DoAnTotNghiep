import React from 'react';
import { Link } from 'react-router-dom';

export default function UniversityFooter() {
  return (
    <footer id="footer" className="bg-[#071223] text-slate-300 text-xs pt-12 md:pt-16 pb-10 md:pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Columns Grid (Mobile: Thương hiệu full + 2 cột liên kết gọn, Desktop: 5 cột) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-8 mb-10 md:mb-12">
          {/* Col 1: Identity */}
          <div className="col-span-2 lg:col-span-2 space-y-4">
            <Link
              to="/"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-3 bg-white/10 hover:bg-white/15 p-2.5 rounded-xl w-fit mb-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <div className="w-10 h-10 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
                <img
                  src="/logo-smartedu2.png"
                  alt="Logo SmartEdu Đại học Nguyễn Trãi"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="border-l border-slate-600 pl-3">
                <div className="text-sm font-bold tracking-wider text-white">
                  Smart<span className="text-[#E85A2A]">Edu</span> Platform
                </div>
                <div className="text-[10px] text-slate-300 font-medium tracking-wider uppercase">
                  Đại học Nguyễn Trãi
                </div>
              </div>
            </Link>
            <p className="text-slate-400 max-w-sm text-xs leading-relaxed">
              Đại học Nguyễn Trãi &amp; SmartEdu: Kết nối tri thức. Khơi mở tiềm năng. Cùng kiến tạo những giá trị mới.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
              <Link
                to="/doi-song-sinh-vien"
                className="inline-flex items-center min-h-[36px] text-slate-300 hover:text-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
              >
                Trang cộng đồng ↗
              </Link>
              <span className="text-slate-600" aria-hidden="true">•</span>
              <Link
                to="/tin-tuc"
                className="inline-flex items-center min-h-[36px] text-slate-300 hover:text-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
              >
                Kênh tin tức &amp; sự kiện ↗
              </Link>
            </div>
          </div>

          {/* Col 2: Khám phá */}
          <div>
            <h2 className="text-white font-bold uppercase tracking-wider text-xs mb-3.5">Khám phá</h2>
            <ul className="space-y-1 sm:space-y-2">
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/gioi-thieu">Về Đại học Nguyễn Trãi</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/dao-tao">Đào tạo và ngành học</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/nghien-cuu">Khoa học và công nghệ</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/doi-song-sinh-vien">Đời sống sinh viên</Link></li>
            </ul>
          </div>

          {/* Col 3: Truy cập nhanh */}
          <div>
            <h2 className="text-white font-bold uppercase tracking-wider text-xs mb-3.5">Truy cập nhanh</h2>
            <ul className="space-y-1 sm:space-y-2">
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/login/student">Cổng Sinh viên SmartEdu</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/login/teacher">Cổng Giảng viên</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/tuyensinh">Cổng Tuyển sinh 2026</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" to="/tin-tuc">Thông báo &amp; Tin tức</Link></li>
            </ul>
          </div>

          {/* Col 4: Kết nối chính thức */}
          <div className="col-span-2 sm:col-span-1">
            <h2 className="text-white font-bold uppercase tracking-wider text-xs mb-3.5">Kết nối chính thức</h2>
            <ul className="space-y-1 sm:space-y-2">
              <li><a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" href="https://ntu-uni.edu.vn" target="_blank" rel="noreferrer">ntu-uni.edu.vn</a></li>
              <li><a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" href="https://tuyensinh.ntu-uni.edu.vn" target="_blank" rel="noreferrer">tuyensinh.ntu-uni.edu.vn</a></li>
              <li>
                <a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded" href="tel:0981924302">
                  Hotline: 098.192.4302
                </a>
              </li>
              <li className="py-1 sm:py-0.5"><span className="text-slate-400">Số 28A Lê Trọng Tấn, Hà Đông, Hà Nội</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Legal Links */}
        <div className="pt-6 sm:pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-3 text-center sm:text-left">
          <div>© Đại học Nguyễn Trãi x SmartEdu Platform 2026. Mọi quyền được bảo lưu.</div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link to="/dao-tao" className="inline-flex items-center min-h-[36px] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded">
              Quy chế đào tạo
            </Link>
            <span aria-hidden="true">•</span>
            <Link to="/gioi-thieu" className="inline-flex items-center min-h-[36px] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded">
              Chính sách &amp; Giới thiệu
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

