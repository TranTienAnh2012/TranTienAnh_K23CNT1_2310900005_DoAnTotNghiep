import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, 
  CheckCheck, 
  Calendar, 
  Clock, 
  GraduationCap, 
  ShieldCheck, 
  AlertCircle, 
  Info, 
  Trash2, 
  ExternalLink,
  X,
  Radio,
  Volume2
} from 'lucide-react';
import { useNotificationCenter, playNotificationSound } from '../../hooks/useNotificationCenter';
import { useAuth } from '../../hooks/useAuth';
import NotificationDetailModal from './NotificationDetailModal';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNoti, setSelectedNoti] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // all, exam, schedule, academic, system
  const dropdownRef = useRef(null);

  const {
    notifications,
    unreadCount,
    loading,
    fcmRegistered,
    activeToast,
    dismissToast,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification
  } = useNotificationCenter();

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Lọc theo tab
  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    if (activeTab === 'all') return notifications;
    return notifications.filter((item) => item.loai_thong_bao === activeTab);
  }, [notifications, activeTab]);

  // Icon và style theo loại thông báo
  const getTypeMeta = (type) => {
    switch (type) {
      case 'exam':
        return {
          icon: Calendar,
          color: 'text-purple-600 bg-purple-50 border-purple-200',
          label: 'Lịch thi'
        };
      case 'schedule':
        return {
          icon: Clock,
          color: 'text-sky-600 bg-sky-50 border-sky-200',
          label: 'Lịch học'
        };
      case 'academic':
        return {
          icon: GraduationCap,
          color: 'text-amber-600 bg-amber-50 border-amber-200',
          label: 'Học vụ'
        };
      case 'security':
      case 'face_ai':
        return {
          icon: ShieldCheck,
          color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
          label: 'Xác minh AI'
        };
      default:
        return {
          icon: Info,
          color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
          label: 'Hệ thống'
        };
    }
  };

  // Định dạng thời gian tương đối
  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Vừa xong';
      if (diffMins < 60) return `${diffMins} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays === 1) return 'Hôm qua';
      if (diffDays < 7) return `${diffDays} ngày trước`;
      return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    } catch {
      return '';
    }
  };

  const handleItemClick = (item) => {
    if (!item.da_doc) {
      markAsRead(item.id);
    }
    setIsOpen(false);
    setSelectedNoti(item);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Nút Chuông Thông Báo */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2.5 rounded-xl transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'bg-blue-50 text-[#144893] ring-2 ring-blue-200 shadow-sm'
            : 'text-slate-600 hover:text-[#144893] hover:bg-slate-100'
        }`}
        title="Trung tâm thông báo"
      >
        <Bell size={20} className={unreadCount > 0 ? 'text-[#144893]' : ''} />
        {unreadCount > 0 && (
          <>
            {/* Chấm đỏ ping phát sáng */}
            <span className="absolute top-1 right-1 flex h-2.5 w-2.5 pointer-events-none">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
            </span>

            {/* Badge đếm số lượng */}
            <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-[20px] px-1 text-[10px] font-black text-white bg-rose-600 rounded-full border-2 border-white shadow-md">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </>
        )}
      </button>

      {/* Popover Dropdown Thông Báo */}
      {isOpen && (
        <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-3 w-auto sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 overflow-hidden animate-dropdown-in">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-blue-50/50 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 text-sm">Thông báo</span>
              {unreadCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  {unreadCount} mới
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#144893] hover:text-blue-800 hover:underline transition-all"
              >
                <CheckCheck size={14} />
                Đọc tất cả
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-100 bg-slate-50/60 overflow-x-auto scrollbar-none text-xs font-semibold">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'exam', label: 'Lịch thi' },
              { id: 'schedule', label: 'Lịch học' },
              { id: 'academic', label: 'Học vụ' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white text-[#144893] shadow-sm font-bold border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Danh sách thông báo */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Đang đồng bộ thông báo...
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="py-12 px-4 text-center text-slate-400">
                <Bell size={28} className="mx-auto mb-2 opacity-30 text-slate-400" />
                <p className="text-xs font-medium">Chưa có thông báo nào trong mục này</p>
              </div>
            ) : (
              filteredNotifications.map((item) => {
                const meta = getTypeMeta(item.loai_thong_bao);
                const IconComponent = meta.icon;
                const isUnread = !item.da_doc;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`group relative p-3 sm:p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      isUnread
                        ? 'bg-blue-50/40 hover:bg-blue-50/70'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    {/* Icon type */}
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${meta.color}`}
                    >
                      <IconComponent size={17} />
                    </div>

                    {/* Nội dung */}
                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-300">•</span>
                        <span className="text-[11px] text-slate-400">
                          {formatTime(item.created_at)}
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 ml-auto" />
                        )}
                      </div>
                      <h4
                        className={`text-xs leading-snug line-clamp-1 ${
                          isUnread ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'
                        }`}
                      >
                        {item.tieu_de}
                      </h4>
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                        {item.noi_dung}
                      </p>
                    </div>

                    {/* Nút Xóa nhanh (luôn hiện trên cảm ứng, hover trên desktop) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotification(item.id);
                      }}
                      className="absolute right-2 top-2.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                      title="Xóa thông báo"
                      aria-label="Xóa thông báo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer trạng thái FCM */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  fcmRegistered ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {fcmRegistered ? 'FCM Cloud Push: Sẵn sàng' : 'Chế độ: Đồng bộ In-App'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playNotificationSound();
                }}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700 transition-colors cursor-pointer"
                title="Nghe thử âm thanh chuông"
              >
                <Volume2 size={13} />
                Thử chuông
              </button>

              <span className="text-slate-300">•</span>

              <button
                onClick={() => fetchNotifications()}
                className="hover:text-blue-700 font-medium transition-colors cursor-pointer"
              >
                Làm mới
              </button>
            </div>
          </div>

          {/* Nút Xem Tất Cả Thông Báo */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                const rolePath = user?.role || 'student';
                navigate(`/${rolePath}/notifications`);
              }}
              className="text-xs font-bold text-[#144893] hover:text-blue-800 hover:underline transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Xem toàn bộ thông báo</span>
              <span>➔</span>
            </button>
          </div>
        </div>
      )}

      {/* Pop-up Toast nổi khi có thông báo mới (Foreground Toast) */}
      {activeToast && (
        <div 
          onClick={() => {
            setSelectedNoti(activeToast);
            dismissToast();
          }}
          className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 sm:max-w-sm bg-white rounded-2xl shadow-2xl border border-blue-200 p-4 animate-fade-in flex items-start gap-3 cursor-pointer hover:border-blue-400 transition-all"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#144893] border border-blue-100 flex items-center justify-center shrink-0">
            <Bell size={18} className="animate-bounce" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-600 uppercase">Thông báo mới</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  dismissToast();
                }}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <h5 className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-1">
              {activeToast.tieu_de}
            </h5>
            <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
              {activeToast.noi_dung}
            </p>
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#144893]">
              Bấm để xem chi tiết đầy đủ ➔
            </div>
          </div>
        </div>
      )}

      {/* Modal Popup Xem Chi Tiết Thông Báo Đầy Đủ */}
      <NotificationDetailModal
        isOpen={!!selectedNoti}
        notification={selectedNoti}
        onClose={() => setSelectedNoti(null)}
        onDelete={deleteNotification}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
}
