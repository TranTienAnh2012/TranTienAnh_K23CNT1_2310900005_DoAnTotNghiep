import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Notification from '../../components/common/Notification';
import {
  ScanFace,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Mail,
  Phone,
  Building2,
  GraduationCap,
  Calendar,
  Settings,
  FileText
} from 'lucide-react';
import { authService } from '../../services/authService';
import { useAuth } from '../../hooks/useAuth';

const BACKEND_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'
)
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

const ROLE_LABELS = {
  admin: 'Quản trị viên hệ thống',
  faculty_manager: 'Cán bộ Quản lý Khoa',
  teacher: 'Giảng viên',
  student: 'Sinh viên'
};

const ROLE_PREFIX = {
  admin: 'admin',
  faculty_manager: 'faculty',
  teacher: 'teacher',
  student: 'student'
};

export default function ProfilePage() {
  const { user: authUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState(null);
  const [contactForm, setContactForm] = useState({
    so_dien_thoai: '',
    dia_chi_thuong_tru: '',
    chuyen_mon: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState({ type: '', text: '' });

  const role = account?.role || authUser?.role || 'student';
  const prefix = ROLE_PREFIX[role] || 'student';
  const profile = account?.profile || {};
  const hasFaceRegistered = Boolean(
    profile?.has_face_registered === 1 ||
    profile?.has_face_registered === true ||
    profile?.face_embedding
  );
  const supportsFaceTest = role === 'student' || role === 'teacher' || role === 'faculty_manager';

  const fetchMe = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authService.getCurrentUser();
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success && payload?.data) {
        setAccount(payload.data);
        const p = payload.data.profile || {};
        setContactForm({
          so_dien_thoai: p.so_dien_thoai || '',
          dia_chi_thuong_tru: p.dia_chi_thuong_tru || '',
          chuyen_mon: p.chuyen_mon || ''
        });
      }
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.message || 'Không tải được hồ sơ cá nhân.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice({ type: '', text: '' });
    try {
      const res = await authService.updateProfile(contactForm);
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        if (payload.data) {
          setAccount(payload.data);
          try {
            localStorage.setItem('smartedu_user', JSON.stringify(payload.data));
          } catch (_) {}
        }
        setProfileNotice({ type: 'success', text: payload.message || 'Đã cập nhật thông tin cá nhân!' });
      } else {
        setProfileNotice({ type: 'error', text: payload?.message || 'Không thể cập nhật hồ sơ.' });
      }
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi lưu thông tin.' });
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] text-slate-500 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#1B4498]" />
        <span className="text-sm font-medium">Đang tải Trang cá nhân...</span>
      </div>
    );
  }

  const displayName = profile.ho_ten || account?.username || 'Người dùng SmartEdu';
  const userCode = profile.ma_sv || profile.ma_gv || profile.ma_can_bo || account?.username;
  const avatarSrc = profile.avatar_url
    ? profile.avatar_url.startsWith('http')
      ? profile.avatar_url
      : `${BACKEND_ORIGIN}${profile.avatar_url}`
    : null;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header Identity Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-blue-50 border-2 border-blue-200 text-[#1B4498] font-extrabold text-2xl flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
            {avatarSrc ? (
              <img src={avatarSrc} alt={displayName} className="w-full h-full object-cover object-top" />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">{displayName}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                {ROLE_LABELS[role] || role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono font-semibold text-slate-700">Mã: {userCode}</span>
              {profile.ten_khoa && (
                <>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span>{profile.ten_khoa}</span>
                </>
              )}
              {profile.ten_lop && (
                <>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span>Lớp {profile.ten_lop}</span>
                </>
              )}
              {profile.khoa_hoc && (
                <>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span>Khóa {profile.khoa_hoc}</span>
                </>
              )}
            </p>

            {supportsFaceTest && (
              <div className="mt-2">
                {hasFaceRegistered ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      Face AI: Đã kích hoạt
                      {profile.face_updated_at
                        ? ` (cập nhật ${new Date(profile.face_updated_at).toLocaleDateString('vi-VN')})`
                        : ''}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Face AI: Chưa đăng ký (Liên hệ Admin / Phòng Đào tạo)</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {role === 'student' && (
            <Link
              to="/student/resume"
              className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-[#1B4498]" />
              <span>Sơ yếu lý lịch</span>
            </Link>
          )}
          <Link
            to={`/${prefix}/settings`}
            className="px-3.5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Cài đặt &amp; Bảo mật</span>
          </Link>
        </div>
      </div>

      {/* Nội dung Hồ sơ cá nhân */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1B4498]" />
            <span>Thông tin định danh trên hệ thống SmartEdu</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-slate-400 font-semibold block">Tên đăng nhập</span>
              <span className="font-mono font-bold text-slate-800 text-sm mt-0.5 block">@{account?.username}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-slate-400 font-semibold block">
                {role === 'student' ? 'Mã sinh viên' : role === 'teacher' ? 'Mã giảng viên' : 'Mã cán bộ'}
              </span>
              <span className="font-mono font-bold text-[#1B4498] text-sm mt-0.5 block">{userCode}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-slate-400 font-semibold flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Email liên kết
              </span>
              <span className="font-semibold text-slate-800 mt-1 block break-all">
                {profile.email || 'Chưa cập nhật'}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-slate-400 font-semibold flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" /> Đơn vị / Khoa
              </span>
              <span className="font-semibold text-slate-800 mt-1 block">
                {profile.ten_khoa || (role === 'admin' ? 'Ban Quản trị Hệ thống NTU' : 'Chưa gán Khoa')}
              </span>
            </div>

            {role === 'student' && (
              <>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 font-semibold block">Lớp sinh hoạt &amp; Khóa học</span>
                  <span className="font-semibold text-slate-800 mt-1 block">
                    {profile.ten_lop || '—'} {profile.khoa_hoc ? `(${profile.khoa_hoc})` : ''}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 font-semibold flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Ngày sinh / Giới tính
                  </span>
                  <span className="font-semibold text-slate-800 mt-1 block">
                    {profile.ngay_sinh ? new Date(profile.ngay_sinh).toLocaleDateString('vi-VN') : '—'}
                    {profile.gioi_tinh ? ` • ${profile.gioi_tinh}` : ''}
                  </span>
                </div>
              </>
            )}

            {(role === 'teacher' || role === 'faculty_manager') && (
              <>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 font-semibold block">Học hàm / Học vị</span>
                  <span className="font-semibold text-slate-800 mt-1 block">
                    {profile.hoc_ham_hoc_vi || 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 font-semibold block">Chức vụ công tác</span>
                  <span className="font-semibold text-slate-800 mt-1 block">
                    {profile.chuc_vu || ROLE_LABELS[role]}
                  </span>
                </div>
              </>
            )}
          </div>

          {supportsFaceTest && (
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-700 space-y-0.5">
                <div className="font-bold text-[#1B4498] flex items-center gap-1.5">
                  <ScanFace className="w-4 h-4" />
                  <span>Test Nhận Diện Khuôn Mặt AI trước giờ điểm danh / thi</span>
                </div>
                <p className="text-[11.5px] text-slate-600">
                  Kiểm tra độ khớp khuôn mặt Face AI, Camera và quyền GPS ngay trong trang Cài đặt.
                </p>
              </div>
              <Link
                to={`/${prefix}/settings?tab=face-test`}
                className="px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shrink-0 text-center"
              >
                Mở Test Face AI ➔
              </Link>
            </div>
          )}
        </div>

        {/* Cập nhật thông tin liên hệ cá nhân */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4 h-fit"
        >
          <h2 className="text-sm font-extrabold text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#1B4498]" />
            <span>Cập nhật thông tin liên hệ</span>
          </h2>

          {profileNotice.text && (
            <Notification
              type={profileNotice.type}
              message={profileNotice.text}
              onClose={() => setProfileNotice({ type: '', text: '' })}
            />
          )}

          {role === 'admin' ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Tài khoản Quản trị viên hệ thống sử dụng thông tin quản trị mặc định. Bạn có thể đổi mật khẩu và cấu hình thông báo trong mục{' '}
              <Link to="/admin/settings" className="text-[#1B4498] font-bold underline">
                Cài đặt
              </Link>{' '}
              trên thanh Header.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Số điện thoại liên hệ</label>
                <input
                  type="tel"
                  value={contactForm.so_dien_thoai}
                  onChange={(e) => setContactForm({ ...contactForm, so_dien_thoai: e.target.value })}
                  placeholder="Nhập số điện thoại..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                />
              </div>

              {role === 'student' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Địa chỉ liên hệ / Thường trú</label>
                  <textarea
                    rows="3"
                    value={contactForm.dia_chi_thuong_tru}
                    onChange={(e) => setContactForm({ ...contactForm, dia_chi_thuong_tru: e.target.value })}
                    placeholder="Nhập địa chỉ hiện tại..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                  />
                </div>
              )}

              {(role === 'teacher' || role === 'faculty_manager') && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Lĩnh vực chuyên môn</label>
                  <input
                    type="text"
                    value={contactForm.chuyen_mon}
                    onChange={(e) => setContactForm({ ...contactForm, chuyen_mon: e.target.value })}
                    placeholder="VD: Trí tuệ nhân tạo, Hệ thống thông tin..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingProfile ? 'Đang lưu...' : 'Lưu thông tin liên hệ'}</span>
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
