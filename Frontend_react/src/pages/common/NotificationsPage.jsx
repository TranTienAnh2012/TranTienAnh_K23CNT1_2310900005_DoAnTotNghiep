import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, 
  Calendar, 
  Clock, 
  GraduationCap, 
  ShieldCheck, 
  Info, 
  Search, 
  CheckCheck, 
  Trash2, 
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Filter,
  RefreshCw
} from 'lucide-react';
import { useNotificationCenter } from '../../hooks/useNotificationCenter';
import NotificationDetailModal from '../../components/notifications/NotificationDetailModal';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('all'); // all, exam, schedule, academic, security, unread
  const [search, setSearch] = useState('');
  const [selectedNoti, setSelectedNoti] = useState(null);

  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    fetchUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
  } = useNotificationCenter();

  useEffect(() => {
    fetchNotifications({ limit: 50 });
    fetchUnreadCount(false);
  }, [fetchNotifications, fetchUnreadCount]);

  // Bộ lọc danh sách
  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    return notifications.filter((item) => {
      // Lọc theo tab
      if (activeTab === 'unread' && item.da_doc) return false;
      if (activeTab !== 'all' && activeTab !== 'unread' && item.loai_thong_bao !== activeTab) {
        return false;
      }
      // Tìm kiếm từ khóa
      if (search.trim()) {
        const query = search.toLowerCase();
        const titleMatch = item.tieu_de?.toLowerCase().includes(query);
        const contentMatch = item.noi_dung?.toLowerCase().includes(query);
        return titleMatch || contentMatch;
      }
      return true;
    });
  }, [notifications, activeTab, search]);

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
          label: 'Face AI'
        };
      default:
        return {
          icon: Info,
          color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
          label: 'Hệ thống'
        };
    }
  };

  const handleOpenDetail = (item) => {
    if (!item.da_doc) {
      markAsRead(item.id);
    }
    setSelectedNoti(item);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 text-[#1B4498] flex items-center justify-center border border-blue-100 shadow-sm shrink-0">
            <Bell size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Trung tâm Thông báo
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Xem đầy đủ toàn bộ thông báo lịch thi, lịch học, học vụ và tin nhắn từ nhà trường
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-50 text-[#1B4498] hover:bg-blue-100 rounded-xl text-xs font-bold transition-all border border-blue-200 cursor-pointer w-full sm:w-auto shrink-0"
          >
            <CheckCheck size={15} />
            Đánh dấu tất cả đã đọc
          </button>
        )}
      </div>

      {/* Tabs & Search Filter */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'unread', label: `Chưa đọc ${unreadCount > 0 ? `(${unreadCount})` : ''}` },
              { id: 'exam', label: 'Lịch thi' },
              { id: 'schedule', label: 'Lịch học' },
              { id: 'academic', label: 'Học vụ' },
              { id: 'system', label: 'Hệ thống' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative shrink-0 w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm kiếm thông báo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 text-base sm:text-sm min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1B4498] w-full"
            />
          </div>
        </div>
      </div>

      {/* Danh sách thông báo */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading && notifications.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Đang tải thông báo...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Bell size={36} className="mx-auto mb-2 opacity-25" />
            <p className="text-xs font-semibold text-slate-500">Không có thông báo nào trong danh sách</p>
          </div>
        ) : (
          filteredNotifications.map((item) => {
            const meta = getTypeMeta(item.loai_thong_bao);
            const IconComponent = meta.icon;
            const isUnread = !item.da_doc;

            return (
              <div
                key={item.id}
                onClick={() => handleOpenDetail(item)}
                className={`group p-4 sm:p-5 flex items-start gap-4 transition-colors cursor-pointer ${
                  isUnread ? 'bg-blue-50/30 hover:bg-blue-50/60' : 'bg-white hover:bg-slate-50'
                }`}
              >
                {/* Icon loại thông báo */}
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${meta.color}`}>
                  <IconComponent size={20} />
                </div>

                {/* Nội dung */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      {meta.label}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(item.created_at).toLocaleString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric'
                      })}
                    </span>
                    {item.muc_do_uu_tien === 'URGENT' && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-700 animate-pulse">
                        Khẩn cấp
                      </span>
                    )}
                    {isUnread && (
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ml-auto shrink-0 shadow-sm" />
                    )}
                  </div>

                  <h3 className={`text-sm leading-snug ${isUnread ? 'font-black text-slate-900' : 'font-bold text-slate-800'}`}>
                    {item.tieu_de}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                    {item.noi_dung}
                  </p>

                  <div className="mt-2 flex items-center flex-wrap gap-x-3 gap-y-1">
                    <span className="text-[11px] font-bold text-[#1B4498] group-hover:underline inline-flex items-center gap-1">
                      Xem chi tiết đầy đủ ➔
                    </span>
                    {item.duong_dan_dieu_huong && item.duong_dan_dieu_huong !== '/' && (
                      <span className="text-[10px] text-slate-400 font-mono break-all">
                        Link: {item.duong_dan_dieu_huong}
                      </span>
                    )}
                  </div>
                </div>

                {/* Thao tác nhanh (luôn hiện trên thiết bị cảm ứng) */}
                <div className="shrink-0 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(item.id);
                    }}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
                    title="Xóa thông báo này"
                    aria-label="Xóa thông báo"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Xem Chi Tiết Thông Báo */}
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
