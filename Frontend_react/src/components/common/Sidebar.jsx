import React, { useState, useEffect } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import UserAvatar from './UserAvatar';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  KeyRound,
  Building2,
  BookOpen,
  Bell,
  Calendar,
  CalendarDays,
  BookOpenCheck,
  CalendarCheck,
  Camera,
  CheckCircle2,
  FileCheck2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  LogOut,
  FileText,
  CreditCard,
  AlertTriangle,
  Award,
  Layers,
  ShieldCheck,
  MapPin,
  Megaphone,
  MessageSquareQuote,
  UserCheck,
  X
} from 'lucide-react';

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const role = user?.role;

  // Trạng thái thu nhỏ / mở rộng sidebar (chỉ áp dụng từ breakpoint lg trở lên)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('smartedu_sidebar_collapsed');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Tự động đóng mobile drawer khi điều hướng sang route khác
  useEffect(() => {
    if (mobileOpen && onCloseMobile) {
      onCloseMobile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Đóng mobile drawer khi nhấn phím Escape
  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('smartedu_sidebar_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  // Cấu trúc Menu Admin được chia nhỏ rõ ràng theo từng nhóm nghiệp vụ
  const adminSections = [
    {
      title: 'Tổng Quan',
      items: [
        { to: '/admin', label: 'Dashboard Hệ thống', icon: LayoutDashboard }
      ]
    },
    {
      title: 'Người Dùng & Tài Khoản',
      items: [
        { to: '/admin/students', label: 'Quản lý Sinh viên', icon: GraduationCap },
        { to: '/admin/teachers', label: 'Quản lý Giảng viên', icon: Users },
        { to: '/admin/faculty-managers', label: 'Cán bộ Quản lý Khoa', icon: ShieldCheck },
        { to: '/admin/face-registration', label: 'Đăng ký Khuôn mặt-Face AI', icon: Camera },
        { to: '/admin/accounts', label: 'Tài khoản Hệ thống', icon: KeyRound }
      ]
    },
    {
      title: 'Học Thuật & Đào Tạo',
      items: [
        { to: '/admin/faculties', label: 'Khoa đào tạo', icon: Building2 },
        { to: '/admin/majors', label: 'Ngành đào tạo', icon: GraduationCap },
        { to: '/admin/cohorts', label: 'Khóa đào tạo', icon: Layers },
        { to: '/admin/classes', label: 'Lớp sinh hoạt', icon: Users },
        { to: '/admin/curriculums', label: 'Chương trình đào tạo (CTĐT)', icon: BookOpenCheck },
        { to: '/admin/academic-warnings', label: 'Cảnh báo học vụ toàn trường', icon: AlertTriangle },
        { to: '/admin/subjects', label: 'Môn học đào tạo', icon: BookOpen },
        { to: '/admin/semesters', label: 'Học kỳ', icon: Calendar }
      ]
    },
    {
      title: 'Tài Chính & Học Phí',
      items: [
        { to: '/admin/tuition', label: 'Quản lý Học phí & Thu tiền', icon: CreditCard }
      ]
    },
    {
      title: 'Lịch Trình & Ca Thi',
      items: [
        { to: '/admin/courses', label: 'Quản lý Lớp học phần', icon: BookOpenCheck },
        { to: '/admin/schedules', label: 'Lịch học & Buổi học', icon: CalendarDays },
        { to: '/admin/exams', label: 'Quản lý Ca thi', icon: CalendarCheck },
        { to: '/admin/grades', label: 'Quản lý Điểm & Khóa sổ', icon: Award }
      ]
    },
    {
      title: 'Hệ Thống & Điểm Danh',
      items: [
        { to: '/admin/location-settings', label: 'Cấu hình Vị trí GPS', icon: MapPin },
        { to: '/admin/notifications', label: 'Điều hành Thông báo FCM', icon: Bell },
        { to: '/admin/rag-ai', label: 'Trợ lý AI & Kho tri thức RAG', icon: Sparkles }
      ]
    },
    {
      title: 'Truyền Thông & Marketing',
      items: [
        { to: '/admin/marketing', label: 'Tổng quan Marketing', icon: Megaphone },
        { to: '/admin/marketing/testimonials', label: 'Góc nhìn NTU', icon: MessageSquareQuote },
        { to: '/admin/marketing/consultations', label: 'Tư vấn tuyển sinh (Leads)', icon: UserCheck }
      ]
    }
  ];

  // Cấu trúc Menu Phân Hệ được phân chia theo nhóm chức năng rõ ràng cho từng vai trò
  const facultySections = [
    {
      title: 'Tổng Quan & Điều Hành',
      items: [
        { to: '/faculty', label: 'Dashboard Khoa', icon: LayoutDashboard }
      ]
    },
    {
      title: 'Đào Tạo & Học Vụ',
      items: [
        { to: '/faculty/curriculums', label: 'Chương trình Đào tạo', icon: BookOpenCheck },
        { to: '/faculty/grades', label: 'Duyệt bảng điểm Khoa', icon: Award },
        { to: '/faculty/warnings', label: 'Cảnh báo học vụ', icon: AlertTriangle }
      ]
    },
    {
      title: 'Sinh Viên & Hồ Sơ',
      items: [
        { to: '/faculty/students', label: 'Sinh viên & Hồ sơ Khoa', icon: Users }
      ]
    },
    {
      title: 'Tài Chính & Học Phí',
      items: [
        { to: '/faculty/tuition', label: 'Học phí & Công nợ Khoa', icon: CreditCard }
      ]
    },
    {
      title: 'Truyền Thông & Thông Báo Khoa',
      items: [
        { to: '/faculty/fcm-center', label: 'Điều hành Thông báo FCM', icon: Bell },
        { to: '/faculty/leads', label: 'Tư vấn tuyển sinh Khoa', icon: UserCheck }
      ]
    }
  ];

  const teacherSections = [
    {
      title: 'Tổng Quan',
      items: [
        { to: '/teacher', label: 'Dashboard Giảng viên', icon: LayoutDashboard }
      ]
    },
    {
      title: 'Giảng Dạy & Lớp Học',
      items: [
        { to: '/teacher/schedule', label: 'Lịch giảng dạy & Timeline', icon: CalendarCheck },
        { to: '/teacher/online-learning', label: 'Học & Bài tập Online (AI)', icon: BookOpenCheck },
        { to: '/teacher/students', label: 'Quản lý Sinh viên Khoa', icon: Users }
      ]
    },
    {
      title: 'Điểm Danh & Khảo Thí',
      items: [
        { to: '/teacher/grades', label: 'Nhập & Quản lý điểm', icon: Award },
        { to: '/teacher/attendance', label: 'Duyệt điểm danh', icon: CheckCircle2 },
        { to: '/teacher/exams', label: 'Điểm danh ca thi', icon: FileCheck2 }
      ]
    },
    {
      title: 'Tương Tác & Thông Báo',
      items: [
        { to: '/teacher/fcm-center', label: 'Gửi Thông báo Lớp (FCM)', icon: Bell }
      ]
    }
  ];

  const studentSections = [
    {
      title: 'Tổng Quan & Cá Nhân',
      items: [
        { to: '/student', label: 'Dashboard Sinh viên', icon: LayoutDashboard },
        { to: '/student/resume', label: 'Sơ yếu lý lịch', icon: FileText }
      ]
    },
    {
      title: 'Học Tập & Tiến Độ',
      items: [
        { to: '/student/schedule', label: 'Thời khóa biểu & Lịch học', icon: CalendarDays },
        { to: '/student/online-learning', label: 'Học & Làm bài Online (AI)', icon: BookOpenCheck },
        { to: '/student/curriculum', label: 'Chương trình đào tạo', icon: BookOpen },
        { to: '/student/grades', label: 'Xem điểm học tập', icon: Award },
        { to: '/student/warnings', label: 'Cảnh báo học vụ', icon: AlertTriangle }
      ]
    },
    {
      title: 'Điểm Danh & Khảo Thí',
      items: [
        { to: '/student/checkin', label: 'Điểm danh FaceAI + GPS', icon: CheckCircle2 },
        { to: '/student/exam-checkin', label: 'Check-in phòng thi', icon: FileCheck2 }
      ]
    },
    {
      title: 'Tài Chính & Học Phí',
      items: [
        { to: '/student/tuition', label: 'Xem học phí & công nợ', icon: CreditCard }
      ]
    }
  ];

  const rolePrefix = role === 'faculty_manager' ? 'faculty' : role || 'student';

  const currentSections =
    role === 'admin'
      ? adminSections
      : role === 'faculty_manager'
        ? facultySections
        : role === 'teacher'
          ? teacherSections
          : studentSections;

  return (
    <>
      {/* Backdrop phủ mờ cho Mobile/Tablet Drawer (< lg) */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden animate-fade-in"
        />
      )}

      <aside
        aria-label="Thanh điều hướng chính"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] ${
          isCollapsed ? 'lg:w-20' : 'lg:w-64'
        } ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 lg:static lg:z-30 bg-white border-r border-slate-200/90 flex flex-col shrink-0 select-none h-screen h-[100dvh] lg:sticky lg:top-0 transition-all duration-300 shadow-xl lg:shadow-sm`}
      >
        {/* Nút thu nhỏ / mở rộng chỉ hiện trên Desktop (lg+) */}
        <button
          type="button"
          onClick={toggleSidebar}
          title={isCollapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
          aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="hidden lg:flex absolute -right-3 top-7 z-40 w-6 h-6 rounded-full bg-white hover:bg-slate-100 active:scale-95 text-slate-500 hover:text-slate-800 items-center justify-center shadow-sm border border-slate-200 transition-all cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronRight size={13} className="stroke-[2.5]" />
          ) : (
            <ChevronLeft size={13} className="stroke-[2.5]" />
          )}
        </button>

        {/* Brand Logo Header */}
        <div
          className={`p-4 border-b border-slate-100 flex items-center justify-between ${
            isCollapsed ? 'lg:justify-center' : ''
          }`}
        >
          <div className={`flex items-center ${isCollapsed ? 'gap-3 lg:gap-0' : 'gap-3'} min-w-0`}>
            <div className="w-10 h-10 rounded-xl bg-slate-50 p-1.5 flex items-center justify-center shrink-0 border border-slate-200/60 shadow-sm">
              <img
                src="/logo-smartedu2.png"
                alt="SmartEdu Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className={`overflow-hidden ${isCollapsed ? 'lg:hidden' : ''}`}>
              <div className="text-sm font-black text-slate-900 tracking-tight truncate flex items-center gap-1">
                <span>SmartEdu</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#E85A2A] inline-block" />
              </div>
              <div className="text-[10px] font-bold text-[#1B4498] truncate">
                Đại Học Nguyễn Trãi
              </div>
            </div>
          </div>

          {/* Nút đóng drawer trên Mobile / Tablet */}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng thanh menu"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className={`p-3 flex-1 overflow-y-auto space-y-4 ${isCollapsed ? 'lg:px-2' : ''}`}>
          {currentSections.map((sec, sIdx) => (
            <div key={sIdx} className="space-y-1">
              <div
                className={`text-[10px] font-extrabold uppercase text-slate-400 px-3 py-1.5 tracking-wider truncate ${
                  isCollapsed ? 'lg:hidden' : ''
                }`}
              >
                {sec.title}
              </div>
              {isCollapsed && sIdx > 0 && <div className="hidden lg:block my-2 border-t border-slate-100" />}

              {sec.items.map((item) => {
                const Icon = item.icon;
                const [itemPath, itemQuery] = item.to.split('?');
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => {
                      if (mobileOpen && onCloseMobile) onCloseMobile();
                    }}
                    end={item.to === '/admin' || item.to === '/faculty' || item.to === '/teacher' || item.to === '/student'}
                    className={({ isActive }) => {
                      let effectiveActive = isActive;
                      if (itemQuery) {
                        effectiveActive = location.pathname === itemPath && location.search === `?${itemQuery}`;
                      } else if (itemPath.endsWith('/profile') && location.pathname === itemPath && location.search.includes('tab=face-test')) {
                        effectiveActive = false;
                      }
                      return `group relative flex items-center gap-2.5 px-3 py-2.5 lg:py-2 min-h-[42px] lg:min-h-0 ${
                        isCollapsed ? 'lg:justify-center lg:py-2.5 lg:px-2' : ''
                      } rounded-xl text-xs font-semibold transition-all duration-200 ${
                        effectiveActive
                          ? 'bg-blue-50/90 text-[#1B4498] font-bold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                      }`;
                    }}
                  >
                    <Icon
                      size={17}
                      className="shrink-0 transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className={`truncate ${isCollapsed ? 'lg:hidden' : ''}`}>{item.label}</span>

                    {/* Tooltip nổi khi thu nhỏ trên desktop */}
                    {isCollapsed && (
                      <div className="pointer-events-none absolute left-full ml-3 hidden lg:group-hover:flex items-center z-50 whitespace-nowrap animate-fade-in">
                        <div className="bg-slate-900 text-white text-xs font-bold py-1.5 px-3 rounded-lg shadow-xl border border-slate-700">
                          {item.label}
                        </div>
                      </div>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Profile & Logout */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/60 flex flex-col items-center gap-2 shrink-0">
          {isCollapsed && (
            <div className="hidden lg:flex flex-col items-center gap-2">
              <Link
                to={`/${rolePrefix}/profile`}
                title={`${user?.profile?.ho_ten || user?.username} — Trang cá nhân`}
                className="rounded-full shadow-sm cursor-pointer hover:scale-105 transition-transform"
              >
                <UserAvatar
                  src={user?.profile?.avatar_url}
                  name={user?.profile?.ho_ten || user?.username || 'T'}
                  className="w-9 h-9 rounded-full border border-slate-200"
                  fallbackClassName="bg-[#1B4498] text-white font-bold text-xs"
                />
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Đăng xuất khỏi hệ thống"
                className="w-9 h-9 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}

          <div className={`w-full flex items-center justify-between gap-2 px-1 ${isCollapsed ? 'lg:hidden' : ''}`}>
            <Link
              to={`/${rolePrefix}/profile`}
              title="Mở Trang cá nhân"
              className="flex items-center gap-2.5 min-w-0 flex-1 rounded-xl p-1 -m-1 hover:bg-slate-200/60 transition-colors"
            >
              <UserAvatar
                src={user?.profile?.avatar_url}
                name={user?.profile?.ho_ten || user?.username || 'T'}
                className="w-8 h-8 rounded-full shadow-sm border border-slate-200"
                fallbackClassName="bg-[#1B4498] text-white font-bold text-xs"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 truncate">
                  {user?.profile?.ho_ten || user?.username}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {role === 'admin'
                    ? 'Quản trị viên'
                    : role === 'faculty_manager'
                      ? 'Quản lý Khoa'
                      : role === 'teacher'
                        ? 'Giảng viên'
                        : 'Sinh viên'}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={logout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="min-w-[38px] min-h-[38px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
