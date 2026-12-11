import React, { useState, useEffect, useMemo } from 'react';
import { facultyService } from '../../services/facultyService';
import toast from '../../utils/notify';
import { parseCohortMeta } from '../../utils/semesterUtils';
import { Users, Search, Filter, Eye, Phone, Mail, GraduationCap, X, CheckCircle2, ShieldCheck, MapPin } from 'lucide-react';

export default function FacultyStudentManager() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCohort, setSelectedCohort] = useState('');
  const [selectedClass, setSelectedClass] = useState('');

  // Xem chi tiết hồ sơ
  const [selectedStudentResume, setSelectedStudentResume] = useState(null);
  const [loadingResume, setLoadingResume] = useState(false);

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

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const res = await facultyService.getStudents({
        search,
        cohort: selectedCohort || undefined,
        lop_id: selectedClass || undefined
      });
      const payload = res?.data?.success ? res.data.data : (res?.success ? res.data : (res?.students ? res : null));
      if (payload) {
        setStudents(payload.students || []);
        setClasses(payload.classes || []);
      }
    } catch (err) {
      console.error('Lỗi tải danh sách sinh viên:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [selectedCohort, selectedClass]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStudents();
  };

  const handleViewResume = async (studentId) => {
    try {
      setLoadingResume(true);
      const res = await facultyService.getStudentResume(studentId);
      if (res?.success) {
        setSelectedStudentResume(res.data);
      } else if (res.data?.success) {
        setSelectedStudentResume(res.data.data);
      }
    } catch (err) {
      toast.error('Lỗi tải sơ yếu lý lịch: ' + err.message);
    } finally {
      setLoadingResume(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B4498] mb-1">
            <Users className="w-4 h-4 shrink-0" />
            <span>Quản lý Học viên & Sinh viên</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Danh sách Sinh viên trong Khoa</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tra cứu và theo dõi hồ sơ sơ yếu lý lịch, thông tin thân nhân và tiến độ học tập của sinh viên
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={selectedCohort}
            onChange={(e) => {
              setSelectedCohort(e.target.value);
              setSelectedClass('');
            }}
            className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-base sm:text-sm font-medium text-slate-700 bg-white outline-none focus:border-[#1B4498] shadow-sm"
          >
            <option value="">Tất cả Khóa ({availableCohorts.length})</option>
            {availableCohorts.map((co) => (
              <option key={co.value} value={co.value}>
                Khóa {co.label}
              </option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-base sm:text-sm font-medium text-slate-700 bg-white outline-none focus:border-[#1B4498] shadow-sm"
          >
            <option value="">Tất cả các lớp ({filteredClasses.length})</option>
            {filteredClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ma_lop} ({c.ten_lop})
              </option>
            ))}
          </select>

          <form onSubmit={handleSearchSubmit} className="relative w-full sm:flex-1 sm:w-64">
            <input
              type="text"
              placeholder="Tìm theo mã SV, họ tên..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-[#1B4498] shadow-sm"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </form>
        </div>
      </div>

      {/* Mobile Card View (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-100 shadow-sm text-sm">
            Đang tải danh sách sinh viên...
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-100 shadow-sm text-sm">
            Không tìm thấy sinh viên nào phù hợp.
          </div>
        ) : (
          students.map((sv, idx) => (
            <div key={sv.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {sv.avatar_url ? (
                    <img
                      src={sv.avatar_url}
                      alt={sv.ho_ten}
                      className="w-10 h-10 rounded-xl object-cover border shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center font-bold text-sm shrink-0">
                      {sv.ho_ten?.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 text-sm truncate">{sv.ho_ten}</p>
                    <p className="text-xs text-slate-500 font-mono">{sv.ma_sv} · #{idx + 1}</p>
                  </div>
                </div>
                {sv.has_face ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Đã có mẫu</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 shrink-0">
                    <span>Chưa chụp</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[11px]">Lớp / Khóa</span>
                  <span className="font-semibold text-slate-800">{sv.ma_lop}</span>
                  {sv.khoa_hoc && <span className="text-slate-500 text-[11px] ml-1">({sv.khoa_hoc})</span>}
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">CCCD / CMND</span>
                  <span className="font-mono text-slate-700">{sv.so_cmnd_cccd || '—'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block text-[11px]">Liên hệ</span>
                  <p className="text-slate-700 break-all">{sv.email || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{sv.so_dien_thoai_ca_nhan || 'Chưa có SĐT'}</p>
                </div>
              </div>

              <button
                onClick={() => handleViewResume(sv.id)}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#1B4498]/25 bg-[#1B4498]/5 hover:bg-[#1B4498]/10 text-[#1B4498] font-semibold text-xs transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Xem hồ sơ sinh viên</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Desktop / Tablet Table (md+) */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-2.5 text-center w-10">STT</th>
                <th className="py-2.5 px-3">Sinh viên</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Lớp</th>
                <th className="py-2.5 px-3">Liên hệ</th>
                <th className="py-2.5 px-3 whitespace-nowrap">CCCD / CMND</th>
                <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Face AI</th>
                <th className="py-2.5 px-3 text-center md:sticky md:right-0 bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10 md:w-28">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-slate-400">
                    Đang tải danh sách sinh viên...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-slate-400">
                    Không tìm thấy sinh viên nào phù hợp.
                  </td>
                </tr>
              ) : (
                students.map((sv, idx) => (
                  <tr key={sv.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="py-2 px-2.5 text-center text-xs text-slate-400 font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        {sv.avatar_url ? (
                          <img
                            src={sv.avatar_url}
                            alt={sv.ho_ten}
                            className="w-8 h-8 rounded-lg object-cover border shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center font-bold text-xs shrink-0">
                            {sv.ho_ten?.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate max-w-[160px]">{sv.ho_ten}</p>
                          <p className="text-[11px] text-slate-400 font-mono">{sv.ma_sv}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-xs whitespace-nowrap">
                      <span className="font-bold text-slate-800">{sv.ma_lop}</span>
                      <span className="block text-slate-400 text-[11px]">{sv.khoa_hoc}</span>
                    </td>
                    <td className="py-2 px-3 text-xs space-y-0.5">
                      <p className="text-slate-700 truncate max-w-[150px]">{sv.email}</p>
                      <p className="text-slate-400 text-[11px]">{sv.so_dien_thoai_ca_nhan || 'Chưa có SĐT'}</p>
                    </td>
                    <td className="py-2 px-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                      {sv.so_cmnd_cccd || '—'}
                    </td>
                    <td className="py-2 px-2.5 text-center whitespace-nowrap">
                      {sv.has_face ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Đã có mẫu</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-400">
                          <span>Chưa chụp</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center md:sticky md:right-0 bg-white group-hover:bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10 whitespace-nowrap">
                      <button
                        onClick={() => handleViewResume(sv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#1B4498]/25 bg-[#1B4498]/5 hover:bg-[#1B4498]/15 text-[#1B4498] font-semibold text-xs transition-colors cursor-pointer"
                        title="Xem hồ sơ sinh viên"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem hồ sơ</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Xem Sơ yếu lý lịch sinh viên */}
      {selectedStudentResume && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#1B4498] text-white flex items-center justify-center font-bold text-lg shadow-md shrink-0">
                  {selectedStudentResume.basicInfo?.ho_ten?.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {selectedStudentResume.basicInfo?.ho_ten}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mã SV: <strong className="text-[#1B4498]">{selectedStudentResume.basicInfo?.ma_sv}</strong> • Lớp: {selectedStudentResume.basicInfo?.ma_lop}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedStudentResume(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6 text-sm">
              {/* Thông tin cư trú & Căn cước */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Thông tin cá nhân & Cư trú</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl text-xs">
                  <p><span className="text-slate-500">Số CCCD:</span> <strong>{selectedStudentResume.personalDetail?.so_cmnd_cccd || 'Chưa cập nhật'}</strong></p>
                  <p><span className="text-slate-500">Quê quán:</span> <strong>{selectedStudentResume.personalDetail?.que_quan || 'Chưa cập nhật'}</strong></p>
                  <p><span className="text-slate-500">Dân tộc:</span> {selectedStudentResume.personalDetail?.dan_toc || 'Kinh'}</p>
                  <p><span className="text-slate-500">Tôn giáo:</span> {selectedStudentResume.personalDetail?.ton_giao || 'Không'}</p>
                  <p><span className="text-slate-500">Số ĐT cá nhân:</span> <strong>{selectedStudentResume.personalDetail?.so_dien_thoai_ca_nhan || 'Chưa có'}</strong></p>
                  <p className="break-all"><span className="text-slate-500">Email:</span> {selectedStudentResume.basicInfo?.email}</p>
                  <p className="sm:col-span-2"><span className="text-slate-500">Thường trú:</span> {selectedStudentResume.personalDetail?.dia_chi_thuong_tru || 'Chưa cập nhật'}</p>
                  <p className="sm:col-span-2"><span className="text-slate-500">Tạm trú hiện nay:</span> {selectedStudentResume.personalDetail?.dia_chi_tam_tru_hien_nay || 'Chưa cập nhật'}</p>
                </div>
              </div>

              {/* Thông tin thân nhân */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Quan hệ gia đình / Thân nhân</h4>
                {selectedStudentResume.family?.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Sinh viên chưa khai báo thông tin thân nhân.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedStudentResume.family?.map((f) => (
                      <div key={f.id} className="p-3 bg-slate-50 border rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <strong className="text-slate-800">{f.ho_ten}</strong> ({f.moi_quan_he})
                          <span className="block text-slate-500">Nghề: {f.nghe_nghiep || 'Tự do'}</span>
                        </div>
                        <span className="font-semibold text-[#1B4498] bg-[#1B4498]/10 px-2.5 py-1 rounded-md border border-[#1B4498]/20 shrink-0">
                          {f.so_dien_thoai || 'Không có SĐT'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
