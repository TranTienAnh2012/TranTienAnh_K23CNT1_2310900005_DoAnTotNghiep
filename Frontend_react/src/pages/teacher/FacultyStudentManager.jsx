import React, { useState, useEffect, useMemo } from 'react';
import { teacherService } from '../../services/teacherService';
import { parseCohortMeta } from '../../utils/semesterUtils';
import { 
  Users, 
  Search, 
  Building2, 
  CheckCircle2, 
  XCircle, 
  Camera, 
  GraduationCap, 
  Filter, 
  RefreshCw, 
  ShieldCheck, 
  BookOpen, 
  Layers,
  Mail,
  UserCheck
} from 'lucide-react';

export default function FacultyStudentManager() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [faculty, setFaculty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCohort, setSelectedCohort] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterFace, setFilterFace] = useState('all'); // all, registered, not_registered

  const availableCohorts = useMemo(() => {
    const map = new Map();
    classes.forEach((c) => {
      if (!c.khoa_hoc) return;
      const meta = parseCohortMeta(c.khoa_hoc);
      if (!map.has(c.khoa_hoc)) map.set(c.khoa_hoc, { value: c.khoa_hoc, label: meta.label });
    });
    return Array.from(map.values()).sort((a, b) => String(b.value).localeCompare(String(a.value)));
  }, [classes]);

  const filteredClasses = useMemo(() => {
    if (!selectedCohort) return classes;
    return classes.filter((c) => String(c.khoa_hoc || '') === String(selectedCohort));
  }, [classes, selectedCohort]);

  const fetchFacultyStudents = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {};
      if (selectedCohort) params.cohort = selectedCohort;
      if (selectedClass) params.lop_id = selectedClass;
      if (searchTerm) params.search = searchTerm;

      const res = await teacherService.getFacultyStudents(params);
      if (res.success) {
        setStudents(res.data || []);
        if (res.classes) setClasses(res.classes);
        if (res.faculty) setFaculty(res.faculty);
      }
    } catch (err) {
      console.error('Lỗi lấy danh sách sinh viên theo khoa:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFacultyStudents();
  }, [selectedCohort, selectedClass]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchFacultyStudents();
  };

  // Lọc client theo trạng thái Face AI
  const filteredStudents = students.filter((s) => {
    if (filterFace === 'registered') return s.has_face_registered;
    if (filterFace === 'not_registered') return !s.has_face_registered;
    return true;
  });

  const totalStudents = students.length;
  const totalRegisteredFace = students.filter((s) => s.has_face_registered).length;
  const faceRate = totalStudents > 0 ? Math.round((totalRegisteredFace / totalStudents) * 100) : 0;

  return (
    <div className="space-y-5 sm:space-y-6 w-full animate-fade-in">
      {/* 1. Header & Thông tin Khoa Phụ Trách */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center border border-[#1B4498]/20 shadow-sm shrink-0">
              <Users size={22} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex flex-wrap items-center gap-2 sm:gap-3">
                <span>Quản Lý Sinh Viên Theo Khoa</span>
                {faculty && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/20 font-bold uppercase tracking-wider shrink-0">
                    {faculty.ten_khoa}
                  </span>
                )}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                Chỉ phân quyền xem và quản lý sinh viên thuộc các lớp chuyên ngành của khoa phụ trách
              </p>
            </div>
          </div>
        </div>

        {/* Nút làm mới */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => fetchFacultyStudents(true)}
            disabled={refreshing || loading}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#1B4498]' : ''} />
            <span>Làm mới dữ liệu</span>
          </button>
        </div>
      </div>

      {/* 2. Banner Bảo Mật Phân Quyền */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50/60 to-slate-50 border border-blue-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1B4498] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Building2 size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-blue-900 flex flex-wrap items-center gap-2">
              <span>Đơn vị trực thuộc: {faculty ? faculty.ten_khoa : 'Đang tải...'}</span>
              {faculty?.ma_khoa && (
                <span className="font-mono text-[11px] bg-blue-200/60 px-1.5 py-0.5 rounded text-blue-900 shrink-0">
                  {faculty.ma_khoa}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Hệ thống thực thi chính sách bảo mật: Giảng viên chỉ được quản lý danh sách sinh viên thuộc Khoa này.
            </div>
          </div>
        </div>

        {faculty?.van_phong && (
          <div className="text-xs text-slate-500 bg-white/80 px-3 py-1.5 rounded-xl border border-slate-200/80 shrink-0 font-medium">
            Văn phòng khoa: <strong className="text-slate-800">{faculty.van_phong}</strong>
          </div>
        )}
      </div>

      {/* 3. Thống Kê Nhanh Của Khoa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Tổng sinh viên */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center font-black shrink-0">
            <GraduationCap size={24} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tổng Sinh Viên Khoa</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalStudents}</div>
            <div className="text-[11px] text-slate-400">Thuộc {classes.length} lớp chuyên ngành</div>
          </div>
        </div>

        {/* Card 2: Đã đăng ký Face AI */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black shrink-0">
            <ShieldCheck size={24} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Đã Có Mẫu Face AI</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">
              {totalRegisteredFace} <span className="text-xs font-bold text-slate-400 font-normal">({faceRate}%)</span>
            </div>
            <div className="text-[11px] text-emerald-600 font-medium">Sẵn sàng điểm danh tự động</div>
          </div>
        </div>

        {/* Card 3: Chưa có Face AI */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex items-center gap-4 sm:col-span-2 lg:col-span-1">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black shrink-0">
            <Camera size={24} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Chưa Đăng Ký Mẫu Mặt</div>
            <div className="text-2xl font-black text-amber-700 mt-0.5">
              {totalStudents - totalRegisteredFace}
            </div>
            <div className="text-[11px] text-amber-600 font-medium">Cần nhắc nhở bổ sung dữ liệu</div>
          </div>
        </div>
      </div>

      {/* 4. Bộ Lọc & Tìm Kiếm */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Lọc theo Khóa học (K23, K24...) */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Khóa học ({availableCohorts.length})
            </label>
            <select
              value={selectedCohort}
              onChange={(e) => {
                setSelectedCohort(e.target.value);
                setSelectedClass('');
              }}
              className="w-full min-h-[42px] text-base sm:text-xs font-medium px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#1B4498] bg-white"
            >
              <option value="">-- Tất cả Khóa --</option>
              {availableCohorts.map((co) => (
                <option key={co.value} value={co.value}>
                  {co.label}
                </option>
              ))}
            </select>
          </div>

          {/* Lọc theo lớp chuyên ngành */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Lớp Chuyên Ngành ({filteredClasses.length})
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full min-h-[42px] text-base sm:text-xs font-medium px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#1B4498] bg-white"
            >
              <option value="">-- Toàn bộ các lớp --</option>
              {filteredClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.ten_lop} ({cls.ma_lop})
                </option>
              ))}
            </select>
          </div>

          {/* Lọc theo trạng thái Face AI */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Dữ liệu Khuôn Mặt 3D
            </label>
            <select
              value={filterFace}
              onChange={(e) => setFilterFace(e.target.value)}
              className="w-full min-h-[42px] text-base sm:text-xs font-medium px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#1B4498] bg-white"
            >
              <option value="all">Tất cả sinh viên</option>
              <option value="registered">Đã đăng ký Face AI</option>
              <option value="not_registered">Chưa đăng ký Face AI</option>
            </select>
          </div>

          {/* Tìm kiếm */}
          <div className="md:col-span-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <div className="flex-1 relative">
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Tìm kiếm theo Tên / Mã SV
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Nhập họ tên, mã sinh viên..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full min-h-[42px] text-base sm:text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#1B4498]"
                />
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-4 py-2 bg-[#1B4498] hover:bg-[#153578] text-white rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer"
            >
              Tìm kiếm
            </button>
          </div>
        </form>
      </div>

      {/* 5. Bảng Danh Sách Sinh Viên */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <UserCheck size={15} className="text-[#1B4498] shrink-0" />
            <span>Danh Sách Sinh Viên Khoa ({filteredStudents.length} kết quả)</span>
          </span>
          <span className="text-[11px] text-slate-400">
            Dữ liệu đồng bộ trực tiếp từ CSDL Đào tạo NTU
          </span>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-[#1B4498] border-t-transparent"></div>
              <p className="mt-2 text-xs font-semibold">Đang tải danh sách sinh viên khoa...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 px-4 text-center text-slate-400">
              <Users className="mx-auto mb-2 opacity-30" size={36} />
              <p className="text-sm font-semibold text-slate-600">
                Không tìm thấy sinh viên nào phù hợp với bộ lọc
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Thử xóa bộ lọc hoặc chọn lớp khác trong Khoa {faculty?.ten_khoa}
              </p>
            </div>
          ) : (
            filteredStudents.map((sv, idx) => (
              <div key={sv.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {sv.avatar_url ? (
                        <img
                          src={sv.avatar_url.startsWith('http') ? sv.avatar_url : `http://localhost:5000${sv.avatar_url}`}
                          alt={sv.ho_ten}
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <span className="text-xs font-bold text-slate-600 uppercase">
                          {sv.ho_ten?.charAt(0) || 'S'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">{sv.ho_ten}</p>
                      <p className="text-xs font-mono font-bold text-[#1B4498]">{sv.ma_sv} · #{idx + 1}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      sv.is_active
                        ? 'bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/20'
                        : 'bg-slate-100 text-slate-500 border border-slate-200'
                    }`}
                  >
                    {sv.is_active ? 'Đang học' : 'Nghỉ học'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                    {sv.ten_lop}
                  </span>
                  <span className="text-slate-500">Khóa {sv.khoa_hoc || '---'}</span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 text-slate-700">
                    <BookOpen size={11} className="text-slate-400" />
                    <strong>{sv.total_courses || 0}</strong> môn
                  </span>
                  {sv.has_face_registered ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 size={11} />
                      <span>Đã có Face ID</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <XCircle size={11} />
                      <span>Chưa đăng ký</span>
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-400 flex items-center gap-1 break-all">
                  <Mail size={11} className="shrink-0" />
                  <span>{sv.email || `${sv.ma_sv.toLowerCase()}@smartedu.edu.vn`}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold text-[11px] tracking-wider whitespace-nowrap">
                <th className="py-2.5 px-2.5 text-center w-10">STT</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Mã SV</th>
                <th className="py-2.5 px-3">Họ và Tên</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Lớp</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Khóa</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Face AI</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Môn học</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Trạng Thái</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-[#1B4498] border-t-transparent"></div>
                    <p className="mt-2 text-xs font-semibold">Đang tải danh sách sinh viên khoa...</p>
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <Users className="mx-auto mb-2 opacity-30" size={36} />
                    <p className="text-sm font-semibold text-slate-600">
                      Không tìm thấy sinh viên nào phù hợp với bộ lọc
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Thử xóa bộ lọc hoặc chọn lớp khác trong Khoa {faculty?.ten_khoa}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((sv, idx) => (
                  <tr key={sv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-2.5 text-slate-400 text-xs font-mono text-center">
                      {idx + 1}
                    </td>

                    {/* Mã SV */}
                    <td className="py-2 px-2.5 whitespace-nowrap font-bold text-[#1B4498] font-mono">
                      {sv.ma_sv}
                    </td>

                    {/* Họ tên & Avatar */}
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                          {sv.avatar_url ? (
                            <img
                              src={sv.avatar_url.startsWith('http') ? sv.avatar_url : `http://localhost:5000${sv.avatar_url}`}
                              alt={sv.ho_ten}
                              className="w-full h-full object-cover"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          ) : (
                            <span className="text-[11px] font-bold text-slate-600 uppercase">
                              {sv.ho_ten?.charAt(0) || 'S'}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate max-w-[150px]">{sv.ho_ten}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate max-w-[150px]">
                            <Mail size={10} className="shrink-0" /> {sv.email || `${sv.ma_sv.toLowerCase()}@smartedu.edu.vn`}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Lớp chuyên ngành */}
                    <td className="py-2 px-2.5 whitespace-nowrap font-semibold text-slate-800">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-xs">
                        {sv.ten_lop}
                      </span>
                    </td>

                    {/* Khóa */}
                    <td className="py-2 px-2.5 whitespace-nowrap text-slate-600 text-xs">
                      {sv.khoa_hoc || '---'}
                    </td>

                    {/* Face AI */}
                    <td className="py-2 px-2.5 whitespace-nowrap">
                      {sv.has_face_registered ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} />
                          <span>Đã có Face ID</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <XCircle size={11} />
                          <span>Chưa đăng ký</span>
                        </span>
                      )}
                    </td>

                    {/* Môn đăng ký */}
                    <td className="py-2 px-2.5 whitespace-nowrap text-slate-700 font-medium text-xs">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen size={11} className="text-slate-400" />
                        <strong>{sv.total_courses || 0}</strong> môn
                      </span>
                    </td>

                    {/* Trạng thái */}
                    <td className="py-2 px-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sv.is_active
                            ? 'bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/20'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {sv.is_active ? 'Đang học' : 'Nghỉ học'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
