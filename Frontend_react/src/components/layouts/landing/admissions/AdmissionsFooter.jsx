import React from 'react';
import { Link } from 'react-router-dom';

export default function AdmissionsFooter() {
  return (
    <footer className="bg-[#071223] text-slate-300 pt-12 md:pt-16 pb-8 border-t border-slate-800" data-purpose="site-footer" id="footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-8 lg:gap-10 mb-10 md:mb-12">
          {/* Col 1: Brand Info */}
          <div className="col-span-2 lg:col-span-4">
            <Link to="/tuyensinh" className="flex items-center gap-3 bg-white/10 hover:bg-white/15 p-3 rounded-xl w-fit mb-3 transition-colors">
              <img
                src="/logo-smartedu2.png"
                alt="SmartEdu Platform Đại học Nguyễn Trãi"
                className="h-10 w-10 object-contain bg-white rounded-lg p-1 shrink-0"
              />
              <div className="flex flex-col">
                <span className="text-base font-extrabold text-white tracking-tight leading-snug">
                  Smart<span className="text-[#E85A2A]">Edu</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-sky-300 leading-tight">
                  TUYỂN SINH 2026
                </span>
              </div>
            </Link>
            <p className="text-xs text-slate-400 mt-3 leading-relaxed max-w-sm">
              SmartEdu x Đại học Nguyễn Trãi: Kết nối tri thức. Khơi mở tiềm năng. Cùng kiến tạo những giá trị mới.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 text-xs font-semibold text-slate-300">
              <Link to="/doi-song-sinh-vien" className="inline-flex items-center min-h-[36px] hover:text-sky-300 gap-1 transition-colors">
                <span>Trang cộng đồng</span>
                <span>↗</span>
              </Link>
              <span className="text-slate-600" aria-hidden="true">•</span>
              <Link to="/tin-tuc" className="inline-flex items-center min-h-[36px] hover:text-sky-300 gap-1 transition-colors">
                <span>Tin tức &amp; Sự kiện</span>
                <span>↗</span>
              </Link>
            </div>
          </div>

          {/* Col 2: Khám phá */}
          <div className="lg:col-span-2">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3.5">Khám phá</h4>
            <ul className="space-y-1 sm:space-y-2 text-xs">
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/gioi-thieu">Về Đại học Nguyễn Trãi</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/tuyensinh/nganh-hoc">Đào tạo và ngành học</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/nghien-cuu">Khoa học và công nghệ</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/doi-song-sinh-vien">Đời sống sinh viên</Link></li>
            </ul>
          </div>

          {/* Col 3: Dành cho thí sinh */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3.5">Dành cho thí sinh</h4>
            <ul className="space-y-1 sm:space-y-2 text-xs">
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/tuyensinh/xet-tuyen">Thông tin xét tuyển 2026</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/tuyensinh/nganh-hoc">Chỉ tiêu &amp; tổ hợp môn</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/tuyensinh/hoc-phi">Học phí và học bổng</Link></li>
              <li><Link className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" to="/tuyensinh/dang-ky">Đăng ký tư vấn online</Link></li>
            </ul>
          </div>

          {/* Col 4: Kết nối chính thức */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3.5">Kết nối chính thức</h4>
            <ul className="space-y-1 sm:space-y-2 text-xs">
              <li><a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" href="https://ntu-uni.edu.vn" target="_blank" rel="noreferrer">ntu-uni.edu.vn</a></li>
              <li><a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" href="https://tuyensinh.ntu-uni.edu.vn" target="_blank" rel="noreferrer">tuyensinh.ntu-uni.edu.vn</a></li>
              <li><a className="inline-flex items-center py-1.5 sm:py-0.5 hover:text-white transition-colors" href="tel:0981924302">Hotline: 098.192.4302</a></li>
              <li className="py-1 sm:py-0.5"><span className="text-slate-400">Số 28A Lê Trọng Tấn, Hà Đông, Hà Nội</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row justify-between items-center text-[11px] text-slate-400 gap-3 text-center sm:text-left">
          <div>© SmartEdu x Đại học Nguyễn Trãi 2026. Mọi quyền được bảo lưu.</div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link to="/tuyensinh/xet-tuyen" className="inline-flex items-center min-h-[36px] hover:text-white transition-colors">Quy chế tuyển sinh</Link>
            <span aria-hidden="true">•</span>
            <Link to="/gioi-thieu" className="inline-flex items-center min-h-[36px] hover:text-white transition-colors">Chính sách bảo mật</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

