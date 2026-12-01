import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { studentService } from '../../services/studentService';
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  ArrowRight,
  BookOpen,
  CreditCard,
  User,
  ChevronRight,
  TrendingUp
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(user?.profile || {});
  const [todaySessions, setTodaySessions] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [pRes, sRes, eRes] = await Promise.all([
          studentService.getMyProfile(),
          studentService.getTodaySessions(),
          studentService.getMyExams()
        ]);
        if (pRes.success) setProfile(pRes.data);
        if (sRes.success) setTodaySessions(sRes.data || []);
        if (eRes.success) setExams(eRes.data || []);
      } catch (err) {
        console.warn('Lỗi nạp dữ liệu sinh viên:', err.message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const hasFace = !!profile.face_embedding || !!profile.has_face_registered;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-in">
      {/* 1. WELCOME HERO BANNER (Clean White Minimalist) */}
      <div className="relative overflow-hidden rounded-2xl bg-white p-5 sm:p-6 md:p-7 border border-slate-200/90 shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#1B4498] font-bold text-xl flex items-center justify-center border border-blue-200/80 shrink-0 shadow-sm">
              {profile.ho_ten ? profile.ho_ten.charAt(0).toUpperCase() : user?.username?.charAt(0).toUpperCase() || 'S'}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200/80">
                  <GraduationCap size={12} /> Cổng Sinh Viên
                </span>
                {profile.ma_sv && (
                  <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                    {profile.ma_sv}
                  </span>
                )}
              </div>

              <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight break-words">
                Xin chào, {profile.ho_ten || user?.username}!
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {profile.ten_lop && (
                  <span>Lớp: <strong className="text-slate-800">{profile.ten_lop}</strong></span>
                )}
                {profile.ten_khoa && (
                  <>
                    <span className="opacity-40">•</span>
                    <span>Khoa: <strong className="text-slate-800">{profile.ten_khoa}</strong></span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Biometric Status Indicator */}
          <div className="shrink-0 w-full md:w-auto">
            {hasFace ? (
              <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-sm w-full md:w-auto">
                <ShieldCheck size={19} className="text-emerald-600 shrink-0" />
                <div>
                  <div className="text-xs font-bold">Face ID AI: Đã Kích Hoạt</div>
                  <div className="text-[11px] text-emerald-600">Sẵn sàng điểm danh lớp & phòng thi</div>
                </div>
              </div>
            ) : (
              <Link
                to="/student/face-registration"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] w-full md:w-auto rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-semibold text-xs shadow-sm transition cursor-pointer"
              >
                <Camera size={16} />
                <span>Chụp mẫu khuôn mặt ngay</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 2. URGENT FACE REGISTRATION WARNING (If not registered) */}
      {!hasFace && (
        <div className="rounded-2xl p-4 md:p-5 bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircle size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                Chưa có dữ liệu vector sinh trắc học Face AI!
              </h4>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Vui lòng chụp ảnh khuôn mặt để hệ thống trích xuất 512 đặc trưng nhận diện ArcFace trước khi thực hiện điểm danh buổi học hoặc vào phòng thi.
              </p>
            </div>
          </div>
          <Link
            to="/student/face-registration"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] w-full sm:w-auto rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer"
          >
            <Camera size={14} />
            <span>Đăng ký ngay</span>
          </Link>
        </div>
      )}

      {/* 3. FOUR QUICK-ACTION HUB CARDS (Unified White & Subtle Accent) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Điểm danh Buổi học */}
        <Link
          to="/student/checkin"
          className="group bg-white rounded-2xl p-5 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[140px]"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] border border-blue-100 flex items-center justify-center mb-3 group-hover:bg-[#1B4498] group-hover:text-white transition-colors">
              <CheckCircle2 size={20} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors">Điểm danh Buổi học</h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
              Nhận diện Face AI + GPS Giảng đường
            </p>
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4498] pt-3">
            <span>Vào điểm danh</span>
            <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Check-in Phòng thi */}
        <Link
          to="/student/exam-checkin"
          className="group bg-white rounded-2xl p-5 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[140px]"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center mb-3 group-hover:bg-[#1B4498] group-hover:text-white group-hover:border-[#1B4498] transition-colors">
              <FileCheck2 size={20} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors">Check-in Phòng thi</h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
              Đối soát SBD & Giám thị Face AI
            </p>
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 group-hover:text-[#1B4498] pt-3 transition-colors">
            <span>Vào phòng thi</span>
            <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Kết quả học tập & Điểm số */}
        <Link
          to="/student/grades"
          className="group bg-white rounded-2xl p-5 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[140px]"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center mb-3 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <BookOpen size={20} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Kết Quả Học Tập</h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
              Bảng điểm Hệ 10, Hệ 4, Điểm chữ
            </p>
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 pt-3">
            <span>Xem phiếu điểm</span>
            <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Tra cứu Học phí & Công nợ */}
        <Link
          to="/student/tuition"
          className="group bg-white rounded-2xl p-5 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[140px]"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center mb-3 group-hover:bg-amber-500 group-hover:text-white transition-colors">
              <CreditCard size={20} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700 transition-colors">Học Phí Sinh Viên</h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
              Khoản nộp, miễn giảm & đối soát
            </p>
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 pt-3">
            <span>Tra cứu học phí</span>
            <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* 4. TODAY'S SESSIONS SCHEDULE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center shrink-0">
              <Calendar size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">
                Lịch Học & Điểm Danh Hôm Nay
              </h2>
              <p className="text-[11px] text-slate-400">
                Các ca học cần điểm danh Face AI theo khung giờ
              </p>
            </div>
          </div>

          <Link
            to="/student/schedule"
            className="text-xs font-bold text-[#1B4498] hover:text-blue-800 inline-flex items-center gap-1 flex-wrap shrink-0 min-h-[36px]"
          >
            <span>Thời khóa biểu tuần</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Đang tải danh sách ca học hôm nay...
            </div>
          ) : todaySessions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Calendar size={36} className="mx-auto opacity-30 text-slate-400" />
              <p className="text-xs font-semibold text-slate-600">
                Hôm nay bạn không có ca học nào trong thời khóa biểu.
              </p>
              <p className="text-[11px] text-slate-400">
                Nghỉ ngơi hoặc ôn tập bài vở cho các buổi học tiếp theo.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySessions.map((s, idx) => (
                <div
                  key={s.buoi_hoc_id || s.id || `session-${idx}`}
                  className="p-4 rounded-xl border border-slate-200/70 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1B4498] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {s.ma_lhp}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 break-words">
                        {s.ten_mon}
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock size={13} className="text-slate-400" />
                        <span>Ca: <strong>{s.ca_hoc}</strong></span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={13} className="text-slate-400" />
                        <span>Phòng: <strong>{s.phong_hoc}</strong></span>
                      </span>
                      {s.ten_giang_vien && (
                        <span>GV: <strong>{s.ten_giang_vien}</strong></span>
                      )}
                    </div>
                  </div>

                  {/* Trạng thái điểm danh */}
                  <div className="shrink-0 w-full sm:w-auto">
                    {s.trang_thai === 'Present' ? (
                      <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] w-full sm:w-auto rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm">
                        <CheckCircle2 size={15} />
                        <span>Đã có mặt ({s.thoi_gian_checkin || 'Face AI'})</span>
                      </span>
                    ) : s.trang_thai === 'Late' ? (
                      <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] w-full sm:w-auto rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-sm">
                        <Clock size={15} />
                        <span>Đi muộn ({s.thoi_gian_checkin || '---'})</span>
                      </span>
                    ) : (
                      <Link
                        to={`/student/checkin?sessionId=${s.buoi_hoc_id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] w-full sm:w-auto rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-bold text-xs shadow-sm transition cursor-pointer"
                      >
                        <Camera size={14} />
                        <span>Điểm danh ngay</span>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. UPCOMING EXAMS SECTION */}
      {exams && exams.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center shrink-0">
                <FileCheck2 size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">Lịch Thi Học Phần Sắp Tới</h3>
                <p className="text-[11px] text-slate-400">Danh sách các môn thi và số báo danh được phân công</p>
              </div>
            </div>
            <Link to="/student/exam-checkin" className="text-xs font-semibold text-[#1B4498] hover:text-blue-800 shrink-0 min-h-[36px] inline-flex items-center">
              Phòng thi →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exams.slice(0, 2).map((ex, idx) => (
              <div
                key={ex.ca_thi_id || ex.registration_id || ex.id || `exam-${idx}`}
                className="p-3.5 sm:p-4 rounded-xl border border-blue-100 bg-blue-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 block break-words">
                    {ex.ten_mon || ex.ten_ca_thi}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 mt-1">
                    <span>Phòng: <strong>{ex.phong_thi || '---'}</strong></span>
                    <span>•</span>
                    <span>SBD: <strong className="font-mono text-[#1B4498]">{ex.so_bao_danh || 'Chưa cấp'}</strong></span>
                  </div>
                </div>
                <Link
                  to="/student/exam-checkin"
                  className="inline-flex items-center justify-center px-3.5 py-2 min-h-[44px] w-full sm:w-auto shrink-0 rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-bold text-xs shadow-sm transition-colors"
                >
                  Check-in thi
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

