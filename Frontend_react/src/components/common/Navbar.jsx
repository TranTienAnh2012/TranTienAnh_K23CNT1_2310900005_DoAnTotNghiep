import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { LogOut, Shield, GraduationCap, BookOpen, Building2, Settings, Menu } from 'lucide-react';
import NotificationBell from '../notifications/NotificationBell';
import HeaderThemeSwitch from '../library/HeaderThemeSwitch';

export default function Navbar({ onToggleMobileMenu }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const rolePrefix = user?.role === 'faculty_manager' ? 'faculty' : user?.role || 'student';
  const profilePath = `/${rolePrefix}/profile`;
  const settingsPath = `/${rolePrefix}/settings`;
  const isProfileActive = location.pathname === profilePath;
  const isSettingsActive = location.pathname === settingsPath;

  const getRoleBadge = (role) => {
    switch (role) {
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-sm shrink-0">
            <Shield size={12} /> <span className="hidden sm:inline">Quản trị viên</span><span className="sm:hidden">Admin</span>
          </span>
        );
      case 'faculty_manager':
        return (
          <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-blue-50 text-[#1B4498] border border-blue-200 shadow-sm shrink-0">
            <Building2 size={12} /> <span className="hidden sm:inline">Quản lý Khoa</span><span className="sm:hidden">Khoa</span>
          </span>
        );
      case 'teacher':
        return (
          <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm shrink-0">
            <GraduationCap size={12} /> <span className="hidden sm:inline">Giảng viên</span><span className="sm:hidden">GV</span>
          </span>
        );
      case 'student':
        return (
          <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-blue-50 text-[#1B4498] border border-blue-200 shadow-sm shrink-0">
            <BookOpen size={12} /> <span className="hidden sm:inline">Sinh viên</span><span className="sm:hidden">SV</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
            {role}
          </span>
        );
    }
  };

  const displayName = user?.profile?.ho_ten || user?.username || 'Người dùng';

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-sm shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Nút mở Sidebar Drawer cho Mobile & Tablet (< lg) */}
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Mở menu điều hướng"
            className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl text-slate-600 hover:text-[#1B4498] hover:bg-blue-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Menu size={22} />
          </button>
        )}

        <h2 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight truncate">
          <span className="sm:hidden">SmartEdu</span>
          <span className="hidden sm:inline">SmartEdu Management</span>
        </h2>
        {getRoleBadge(user?.role)}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Nút Đổi giao diện Sáng / Tối trực tiếp trên Header (dành riêng cho Giảng viên) */}
        {user?.role === 'teacher' && <HeaderThemeSwitch />}

        {/* Chuông Thông Báo Toàn Hệ Thống FCM */}
        <NotificationBell />

        <div className="hidden sm:block h-5 w-px bg-slate-200" />

        {/* Tên tài khoản & Avatar → Trang cá nhân */}
        <Link
          to={profilePath}
          title="Trang cá nhân"
          className={`flex items-center gap-2.5 px-2 py-1 rounded-xl border transition-all ${
            isProfileActive
              ? 'bg-blue-50 border-blue-200 text-[#1B4498]'
              : 'border-transparent hover:bg-slate-100'
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center border border-slate-200 overflow-hidden shadow-inner text-sm shrink-0">
            {user?.profile?.avatar_url ? (
              <img
                src={`http://localhost:5000${user.profile.avatar_url}`}
                alt="Avatar"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="hidden md:block">
            <div className="text-xs font-bold text-slate-800 max-w-[140px] truncate">{displayName}</div>
            <div className="text-[11px] font-mono text-slate-400">@{user?.username}</div>
          </div>
        </Link>

        {/* Nút Cài đặt (gom Đổi mật khẩu, Test Nhận Diện Face AI, Thiết bị & Thông báo) */}
        <Link
          to={settingsPath}
          className={`inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-sm ${
            isSettingsActive
              ? 'border-[#1B4498] bg-[#1B4498] text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 hover:border-blue-200'
          }`}
          title="Cài đặt tài khoản, Đổi mật khẩu & Test Nhận Diện Face AI"
          aria-label="Cài đặt"
        >
          <Settings size={15} className={isSettingsActive ? 'text-white shrink-0' : 'text-[#1B4498] shrink-0'} />
          <span className="hidden md:inline">Cài đặt</span>
        </Link>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 text-xs font-semibold transition-all shadow-sm cursor-pointer"
          title="Đăng xuất"
          aria-label="Đăng xuất"
        >
          <LogOut size={15} className="shrink-0" />
          <span className="hidden md:inline">Thoát</span>
        </button>
      </div>
    </header>
  );
}
