import { useState, useEffect, useCallback, useRef } from 'react';
import { notificationService } from '../services/notificationService';
import { requestFcmToken, onMessageListener } from '../config/firebase';
import { useAuth } from './useAuth';

/**
 * Phát âm thanh chuông thông báo (Harmonic Chime) sử dụng Web Audio API chuẩn
 * Không phụ thuộc vào file MP3 ngoài, âm thanh trong veo, hoạt động trên mọi trình duyệt
 */
export const playNotificationSound = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // Nốt 1: Tần số 587.33 Hz (D5) - Trong trẻo
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Nốt 2: Tần số 880 Hz (A5) - Ngân vang cao
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.35, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.85);
  } catch (err) {
    console.warn('[Notification Sound] Không thể phát âm thanh:', err.message);
  }
};

// Kênh BroadcastChannel đồng bộ tức thì đa tab trên cùng trình duyệt
export const NOTIFICATION_BROADCAST_CHANNEL = 'smartedu_notifications_sync';

export const broadcastNewNotification = () => {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    try {
      const channel = new BroadcastChannel(NOTIFICATION_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'NOTIFICATION_SENT', timestamp: Date.now() });
      channel.close();
    } catch (e) {
      console.warn('broadcast error:', e.message);
    }
  }
};

export function useNotificationCenter() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [fcmRegistered, setFcmRegistered] = useState(false);
  const [activeToast, setActiveToast] = useState(null);
  
  const toastTimeoutRef = useRef(null);
  const prevUnreadCountRef = useRef(null);
  const broadcastChannelRef = useRef(null);

  // 1. Tải số lượng chưa đọc
  const fetchUnreadCount = useCallback(async (shouldTriggerSound = true) => {
    if (!user) return;
    try {
      const res = await notificationService.getUnreadCount();
      const count = Number(
        res?.unreadCount ??
        res?.unread_count ??
        res?.data?.unreadCount ??
        res?.data?.unread_count ??
        0
      );

      setUnreadCount((prevCount) => {
        if (
          shouldTriggerSound &&
          prevUnreadCountRef.current !== null &&
          count > prevUnreadCountRef.current
        ) {
          playNotificationSound();
        }
        prevUnreadCountRef.current = count;
        return count;
      });
    } catch (err) {
      console.warn('[useNotificationCenter] Lỗi tải số chưa đọc:', err.message);
    }
  }, [user]);

  // 2. Tải danh sách thông báo
  const fetchNotifications = useCallback(async (params = { limit: 15 }) => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await notificationService.getNotifications(params);
      if (res?.success && Array.isArray(res.data)) {
        setNotifications(res.data);
        
        const countFromList = res?.unreadCount ?? res?.unread_count ?? res.data.filter((i) => !i.da_doc).length;
        if (typeof countFromList === 'number') {
          setUnreadCount(countFromList);
          if (prevUnreadCountRef.current === null) {
            prevUnreadCountRef.current = countFromList;
          }
        }
      }
    } catch (err) {
      console.warn('[useNotificationCenter] Lỗi tải thông báo:', err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // 3. Đánh dấu đã đọc 1 thông báo
  const markAsRead = useCallback(async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, da_doc: 1 } : item))
      );
      setUnreadCount((prev) => {
        const next = Math.max(0, prev - 1);
        prevUnreadCountRef.current = next;
        return next;
      });
    } catch (err) {
      console.error('[useNotificationCenter] Lỗi markAsRead:', err.message);
    }
  }, []);

  // 4. Đánh dấu tất cả là đã đọc
  const markAllAsRead = useCallback(async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, da_doc: 1 })));
      setUnreadCount(0);
      prevUnreadCountRef.current = 0;
    } catch (err) {
      console.error('[useNotificationCenter] Lỗi markAllAsRead:', err.message);
    }
  }, []);

  // 5. Xóa thông báo
  const deleteNotification = useCallback(async (id) => {
    try {
      await notificationService.deleteNotification(id);
      setNotifications((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target && !target.da_doc) {
          setUnreadCount((c) => {
            const next = Math.max(0, c - 1);
            prevUnreadCountRef.current = next;
            return next;
          });
        }
        return prev.filter((item) => item.id !== id);
      });
    } catch (err) {
      console.error('[useNotificationCenter] Lỗi deleteNotification:', err.message);
    }
  }, []);

  // 6. Hiển thị popup toast nổi
  const showToast = useCallback((notification) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setActiveToast(notification);
    playNotificationSound();
    toastTimeoutRef.current = setTimeout(() => {
      setActiveToast(null);
    }, 6000);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setActiveToast(null);
  }, []);

  // 7. Đồng bộ tức thời đa tab bằng BroadcastChannel
  useEffect(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const channel = new BroadcastChannel(NOTIFICATION_BROADCAST_CHANNEL);
        broadcastChannelRef.current = channel;
        channel.onmessage = (event) => {
          if (event.data?.type === 'NOTIFICATION_SENT') {
            fetchUnreadCount(true);
            fetchNotifications();
          }
        };
      } catch (e) {
        console.warn('BroadcastChannel error:', e.message);
      }
    }

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [fetchUnreadCount, fetchNotifications]);

  // 8. Đăng ký FCM token khi user đăng nhập
  useEffect(() => {
    if (!user) {
      setFcmRegistered(false);
      return;
    }

    let isMounted = true;
    const registerDeviceToken = async () => {
      try {
        const token = await requestFcmToken();
        if (token && isMounted) {
          await notificationService.registerFcmToken(token);
          setFcmRegistered(true);
        }
      } catch (err) {
        console.warn('[useNotificationCenter] Không thể lấy FCM Token:', err.message);
      }
    };

    registerDeviceToken();

    return () => {
      isMounted = false;
    };
  }, [user]);

  // 9. KẾT NỐI SERVER-SENT EVENTS (SSE) REAL-TIME (Tự động cập nhật không cần nhấn làm mới)
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem('smartedu_token');
    if (!token) return;

    let eventSource = null;
    let retryTimer = null;
    let isMounted = true;

    const connectSSE = () => {
      if (!isMounted) return;
      try {
        const streamUrl = `http://localhost:5000/api/notifications/stream?token=${encodeURIComponent(token)}`;
        eventSource = new EventSource(streamUrl);

        eventSource.onmessage = (event) => {
          if (!event.data) return;
          try {
            const parsed = JSON.parse(event.data);
            if (parsed.type === 'NOTIFICATION' && parsed.data) {
              const newNoti = parsed.data;

              // 1. Chèn thông báo mới ngay lập tức lên đầu danh sách
              setNotifications((prev) => [newNoti, ...prev.filter((i) => i.id !== newNoti.id)]);

              // 2. Tăng số lượng chưa đọc lên +1
              setUnreadCount((c) => {
                const next = c + 1;
                prevUnreadCountRef.current = next;
                return next;
              });

              // 3. Kêu chuông Ding-Dong
              playNotificationSound();

              // 4. Bật Toast nổi
              showToast(newNoti);
            }
          } catch (e) {
            console.warn('[SSE Parse Error]:', e.message);
          }
        };

        eventSource.onerror = () => {
          if (eventSource) eventSource.close();
          // Thử kết nối lại sau 5 giây nếu đứt kết nối
          if (isMounted) {
            retryTimer = setTimeout(connectSSE, 5000);
          }
        };
      } catch (err) {
        console.warn('[SSE Init Error]:', err.message);
      }
    };

    connectSSE();

    return () => {
      isMounted = false;
      if (eventSource) eventSource.close();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [user, showToast]);

  // 10. Khởi tạo & Polling dự phòng mỗi 10s (Dự phòng khi SSE bị mạng chặn)
  useEffect(() => {
    if (!user) return;

    fetchUnreadCount(false);
    fetchNotifications();

    const interval = setInterval(() => {
      fetchUnreadCount(true);
      fetchNotifications();
    }, 10000);

    return () => clearInterval(interval);
  }, [user, fetchUnreadCount, fetchNotifications]);

  // 11. Cập nhật Badge trên Title trình duyệt: ví dụ "(3) SmartEdu Management"
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const currentTitle = document.title.replace(/^\(\d+\)\s*/, '');
    if (unreadCount > 0) {
      document.title = `(${unreadCount}) ${currentTitle}`;
    } else {
      document.title = currentTitle;
    }
  }, [unreadCount]);

  // 12. Lắng nghe Foreground Push Notification từ Firebase Client
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onMessageListener((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || 'Thông báo mới';
      const body = payload?.notification?.body || payload?.data?.body || '';
      const link = payload?.data?.duong_dan_dieu_huong || '';

      const notiData = {
        tieu_de: title,
        noi_dung: body,
        duong_dan_dieu_huong: link,
        created_at: new Date().toISOString()
      };

      showToast(notiData);
      fetchUnreadCount(true);
      fetchNotifications();
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [user, showToast, fetchUnreadCount, fetchNotifications]);

  return {
    notifications,
    unreadCount,
    loading,
    fcmRegistered,
    activeToast,
    dismissToast,
    fetchNotifications,
    fetchUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
  };
}

export default useNotificationCenter;
