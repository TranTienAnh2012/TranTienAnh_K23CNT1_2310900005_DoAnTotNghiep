import React, { useState, useEffect } from 'react';
import { studentService } from '../../services/studentService';
import { formatScore } from '../../utils/formatScore';
import { BookOpen, CheckCircle2, AlertCircle, Clock, Award, Layers, FileText, Search } from 'lucide-react';

export default function StudentCurriculum() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSemester, setSelectedSemester] = useState('all');
  const [searchCourse, setSearchCourse] = useState('');

  useEffect(() => {
    const fetchCtdt = async () => {
      try {
        setLoading(true);
        const res = await studentService.getCurriculum();
        if (res?.success) {
          setData(res.data);
        } else if (res?.data?.success) {
          setData(res.data.data);
        } else if (res?.curriculum || res?.courses) {
          setData(res);
        }
      } catch (err) {
        console.error('Lỗi tải CTĐT:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCtdt();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium text-sm">Đang tải Chương trình đào tạo...</p>
        </div>
      </div>
    );
  }

  const { curriculum, facultyName, courses = [], accumulatedCredits } = data || {};
  const computedAccumulatedCredits =
    accumulatedCredits !== undefined
      ? accumulatedCredits
      : courses
          .filter((c) => c.trang_thai_hoc === 'Dat' && !c.khong_tinh_tbc)
          .reduce((s, c) => s + (Number(c.so_tin_chi) || 0), 0);

  // Nhóm môn theo học kỳ
  const semesters = [1, 2, 3, 4, 5, 6, 7, 8];
  const filteredCourses = courses.filter((c) => {
    const matchSem = selectedSemester === 'all' || c.hoc_ky_goi_y === parseInt(selectedSemester, 10);
    const matchSearch =
      !searchCourse ||
      c.ma_mon?.toLowerCase().includes(searchCourse.toLowerCase()) ||
      c.ten_mon?.toLowerCase().includes(searchCourse.toLowerCase()) ||
      c.dieu_kien_tien_quyet?.toLowerCase().includes(searchCourse.toLowerCase());
    return matchSem && matchSearch;
  });

  const totalCredits = courses.reduce((sum, c) => sum + (c.so_tin_chi || 0), 0);

  const khoiLabels = {
    DaiCuong: 'Đại cương',
    CoSoNganh: 'Cơ sở ngành',
    ChuyenNganh: 'Chuyên ngành',
    TotNghiep: 'Tốt nghiệp'
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Tiêu đề trang Cổng Sinh Viên */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold uppercase tracking-tight text-slate-900">
            CHƯƠNG TRÌNH ĐÀO TẠO KHUNG
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {curriculum?.ten_ctdt || 'Chương trình Đào tạo Đại học Chính quy ngành CNTT'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 text-xs w-full md:w-auto justify-between md:justify-start">
          <div>
            <span className="text-slate-400 block text-[11px]">Tổng số tín chỉ:</span>
            <strong className="text-[#1B4498] text-base font-black">
              {curriculum?.tong_tin_chi_yeu_cau || 135} TC
            </strong>
          </div>
          <div className="h-7 w-px bg-slate-200"></div>
          <div>
            <span className="text-slate-400 block text-[11px]">Đã tích lũy (tính TBC):</span>
            <strong className="text-emerald-600 text-base font-black">
              {computedAccumulatedCredits} TC
            </strong>
          </div>
        </div>
      </div>

      {/* Sub-header Cổng Sinh Viên: Dropdown Chuyên ngành & Thông tin Hệ/Khóa */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 min-h-[42px] rounded-lg border border-slate-200 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              Chuyên Ngành Đào Tạo:
            </span>
            <select
              className="text-base sm:text-xs font-bold text-[#1B4498] bg-transparent outline-none cursor-pointer flex-1 sm:flex-initial"
              defaultValue="Chinh"
            >
              <option value="Chinh">
                {curriculum?.chuyen_nganh || 'Chuyên Ngành Chính'}
              </option>
            </select>
          </div>

          <div className="text-xs text-slate-600 font-medium flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Hệ: <strong className="text-slate-800">{curriculum?.he_dao_tao || 'Đại học chính quy 25'}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Khóa: <strong className="text-slate-800">{curriculum?.khoa_tuyen_sinh || '2023'}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Chuyên Ngành: <strong className="text-slate-800">{curriculum?.ten_nganh || 'Công nghệ thông tin'}</strong></span>
          </div>
        </div>

        {/* Thanh tìm kiếm */}
        <div className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] bg-slate-50 rounded-xl border border-slate-200 w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Tìm môn học trong khung..."
            value={searchCourse}
            onChange={(e) => setSearchCourse(e.target.value)}
            className="w-full bg-transparent outline-none text-base sm:text-sm text-slate-800"
          />
        </div>
      </div>

      {/* Filter by Semester */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
        <button
          onClick={() => setSelectedSemester('all')}
          className={`px-3.5 py-2 min-h-[40px] rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer ${
            selectedSemester === 'all'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Tất cả học kỳ ({courses.length})
        </button>
        {semesters.map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSemester(s)}
            className={`px-3.5 py-2 min-h-[40px] rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer ${
              selectedSemester === s
                ? 'bg-[#1B4498] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Kỳ {s} CTĐT ({courses.filter((c) => c.hoc_ky_goi_y === s).length})
          </button>
        ))}
      </div>

      {/* MOBILE / TABLET CARD VIEW (< lg) */}
      <div className="lg:hidden space-y-3">
        {filteredCourses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
            Chưa có học phần nào trong mục này.
          </div>
        ) : (
          filteredCourses.map((c, idx) => {
            const isBatBuoc = c.loai_hoc_phan === 'BatBuoc';
            const isTuChon = c.loai_hoc_phan === 'TuChon';
            const loaiLabel = isBatBuoc ? 'Bắt buộc' : isTuChon ? 'Tự chọn' : 'Khác';
            const tienQuyet = c.dieu_kien_tien_quyet || (c.ma_mon_tien_quyet ? `${c.ma_mon_tien_quyet}` : '');

            return (
              <div
                key={c.id || idx}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-[#1B4498] border border-blue-200">
                      {c.ma_mon}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      HK {c.hoc_ky_goi_y}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        isBatBuoc
                          ? 'bg-blue-50/70 text-[#1B4498]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {loaiLabel}
                    </span>
                  </div>

                  {c.trang_thai_hoc === 'Dat' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Đạt{c.linked_lhp?.diem_tong_ket_he10 !== null && c.linked_lhp?.diem_tong_ket_he10 !== undefined ? ` • ${formatScore(c.linked_lhp.diem_tong_ket_he10)} (${c.linked_lhp.diem_chu})` : ''}
                    </span>
                  ) : c.trang_thai_hoc === 'DangHoc' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200 shrink-0">
                      <Clock className="w-3 h-3" />
                      Đang học
                    </span>
                  ) : c.trang_thai_hoc === 'KhongDat' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 shrink-0">
                      <AlertCircle className="w-3 h-3" />
                      Học lại
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 shrink-0">
                      <Clock className="w-3 h-3" />
                      Chưa học
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">{c.ten_mon}</h3>
                  {c.khoi_kien_thuc && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Khối kiến thức: <strong className="text-slate-700">{khoiLabels[c.khoi_kien_thuc] || c.khoi_kien_thuc}</strong>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">Tín chỉ / Tiết</span>
                    <strong className="text-[#1B4498] font-bold">
                      {c.so_tin_chi} TC ({c.so_tiet ?? c.so_tin_chi * 15} tiết)
                    </strong>
                  </div>

                  <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">Tiên quyết</span>
                    <strong className="text-slate-800 font-semibold truncate block">
                      {tienQuyet || 'Không'}
                    </strong>
                  </div>

                  {c.de_cuong_url && (
                    <div className="bg-slate-50 rounded-lg px-2.5 py-1.5 flex items-center">
                      <a
                        href={c.de_cuong_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1B4498] font-bold hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Đề cương</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* BẢNG 13 CỘT CHUẨN XÁC CỦA CỔNG SINH VIÊN (Desktop lg+) */}
      <div className="hidden lg:block bg-white rounded-xl shadow-sm border border-slate-300 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-300 divide-x divide-slate-300 uppercase tracking-tight text-[11px] text-center">
                <th className="py-2.5 px-2.5 w-[90px] min-w-[90px] max-w-[90px] whitespace-nowrap sticky left-0 z-20 bg-slate-100">MÃ HP</th>
                <th className="py-2.5 px-2.5 min-w-[180px] text-left sticky left-[90px] z-20 bg-slate-100 shadow-[4px_0_6px_-2px_rgba(0,0,0,0.06)]">TÊN HỌC PHẦN</th>
                <th className="py-2.5 px-2 min-w-[85px] whitespace-nowrap">KHỐI KT</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">KỲ</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">TC</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">TIẾT</th>
                <th className="py-2.5 px-2 min-w-[110px] text-left">TIÊN QUYẾT</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">BẮT BUỘC</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">TỰ CHỌN</th>
                <th className="py-2.5 px-1.5 min-w-[40px] whitespace-nowrap">NHÓM</th>
                <th className="py-2.5 px-2 min-w-[70px]">GHI CHÚ</th>
                <th className="py-2.5 px-1.5 min-w-[50px] whitespace-nowrap">ĐỀ CƯƠNG</th>
                <th className="py-2.5 px-2 min-w-[85px] whitespace-nowrap sticky right-0 bg-slate-100 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-20">KẾT QUẢ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan="13" className="text-center py-12 text-slate-400">
                    Chưa có học phần nào trong mục này.
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c, idx) => {
                  const isBatBuoc = c.loai_hoc_phan === 'BatBuoc';
                  const isTuChon = c.loai_hoc_phan === 'TuChon';

                  return (
                    <tr
                      key={c.id || idx}
                      className="hover:bg-slate-50 transition-colors divide-x divide-slate-200 group"
                    >
                      {/* 1. Mã học phần */}
                      <td className="py-2.5 px-2 w-[90px] min-w-[90px] max-w-[90px] font-mono font-bold text-[#1B4498] text-center whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                        {c.ma_mon}
                      </td>

                      {/* 2. Tên học phần */}
                      <td className="py-2.5 px-2.5 font-medium text-slate-900 sticky left-[90px] z-10 bg-white group-hover:bg-slate-50 shadow-[4px_0_6px_-2px_rgba(0,0,0,0.06)]">
                        <div>{c.ten_mon}</div>
                        {c.khong_tinh_tbc && (
                          <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200">
                            Không tính TBC
                          </span>
                        )}
                      </td>

                      {/* 3. Khối kiến thức */}
                      <td className="py-2.5 px-2 text-center text-slate-600 whitespace-nowrap">
                        {khoiLabels[c.khoi_kien_thuc] || c.khoi_kien_thuc || ''}
                      </td>

                      {/* 4. Kỳ thứ */}
                      <td className="py-2.5 px-1.5 text-center font-semibold text-slate-700">
                        {c.hoc_ky_goi_y}
                      </td>

                      {/* 5. Số tín chỉ */}
                      <td className="py-2.5 px-1.5 text-center font-bold text-[#1B4498]">
                        {c.so_tin_chi}
                      </td>

                      {/* 6. Số tiết */}
                      <td className="py-2.5 px-1.5 text-center text-slate-700">
                        {c.so_tiet ?? (c.so_tin_chi * 15)}
                      </td>

                      {/* 7. Điều kiện tiên quyết */}
                      <td className="py-2.5 px-2 text-slate-600 text-[11px] max-w-[130px] truncate" title={c.dieu_kien_tien_quyet || (c.ma_mon_tien_quyet ? `Tiên quyết : ${c.ma_mon_tien_quyet} - ${c.ten_mon_tien_quyet}` : '')}>
                        {c.dieu_kien_tien_quyet || (c.ma_mon_tien_quyet ? `${c.ma_mon_tien_quyet}` : '—')}
                      </td>

                      {/* 8. Bắt buộc */}
                      <td className="py-2.5 px-1.5 text-center font-bold text-slate-900">
                        {isBatBuoc ? '✓' : ''}
                      </td>

                      {/* 9. Tự chọn */}
                      <td className="py-2.5 px-1.5 text-center font-bold text-slate-900">
                        {isTuChon ? '✓' : ''}
                      </td>

                      {/* 10. Nhóm */}
                      <td className="py-2.5 px-1.5 text-center font-medium text-slate-700">
                        {c.nhom_tu_chon || ''}
                      </td>

                      {/* 11. Ghi chú */}
                      <td className="py-2.5 px-2 text-slate-500 text-[11px] max-w-[100px] truncate">
                        {c.ghi_chu || ''}
                      </td>

                      {/* 12. Đề cương */}
                      <td className="py-2.5 px-1.5 text-center">
                        {c.de_cuong_url ? (
                          <a
                            href={c.de_cuong_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex text-[#1B4498] hover:text-blue-800"
                            title="Xem đề cương chi tiết"
                          >
                            <FileText className="w-4 h-4 mx-auto" />
                          </a>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>

                      {/* Kết quả học tập của SV (liên kết trực tiếp từ LHP & Bảng điểm) */}
                      <td className="py-2.5 px-2 text-center sticky right-0 bg-white group-hover:bg-slate-50 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10 whitespace-nowrap">
                        {c.trang_thai_hoc === 'Dat' ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Đạt{c.linked_lhp?.diem_tong_ket_he10 !== null && c.linked_lhp?.diem_tong_ket_he10 !== undefined ? ` • ${formatScore(c.linked_lhp.diem_tong_ket_he10)} (${c.linked_lhp.diem_chu})` : ''}
                            </span>
                            {c.linked_lhp?.ma_lhp && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {c.linked_lhp.ma_lhp} • {c.linked_lhp.ten_hoc_ky}
                              </span>
                            )}
                          </div>
                        ) : c.trang_thai_hoc === 'DangHoc' ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                              <Clock className="w-3 h-3" />
                              Đang học
                            </span>
                            {c.linked_lhp?.ma_lhp && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {c.linked_lhp.ma_lhp}
                              </span>
                            )}
                          </div>
                        ) : c.trang_thai_hoc === 'KhongDat' ? (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700">
                            <AlertCircle className="w-3 h-3" />
                            Học lại
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500">
                            <Clock className="w-3 h-3" />
                            Chưa học
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
