import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

// Cấu hình Firebase Client từ biến môi trường Vite (.env)
const rawApiKey = import.meta.env.VITE_FIREBASE_API_KEY || '';
const isFirebaseConfigured = Boolean(
  rawApiKey &&
  !rawApiKey.includes('Placeholder') &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  import.meta.env.VITE_FIREBASE_APP_ID
);

const firebaseConfig = {
  apiKey: rawApiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ''
};

let app = null;
let messaging = null;

try {
  if (typeof window !== 'undefined' && isFirebaseConfigured) {
    app = initializeApp(firebaseConfig);
    // Chỉ khởi tạo messaging nếu trình duyệt hỗ trợ Service Worker và Push
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      messaging = getMessaging(app);
    }
  }
} catch (err) {
  console.warn('[Firebase Client] Khởi tạo ở chế độ Fallback/In-App:', err.message);
}

/**
 * Xin quyền thông báo trình duyệt và lấy FCM Device Token
 */
export const requestFcmToken = async () => {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      console.warn('Trình duyệt không hỗ trợ Web Push Notification.');
      return null;
    }

    // 1. Kiểm tra quyền hiện tại
    if (Notification.permission === 'denied') {
      console.warn('Người dùng đã từ chối quyền thông báo trên trình duyệt.');
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('Quyền thông báo chưa được cấp:', permission);
      return null;
    }

    if (!messaging) {
      return null;
    }

    // 2. Đăng ký Service Worker
    let swRegistration = null;
    try {
      swRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    } catch (swErr) {
      console.warn('[SW Register] Không thể đăng ký firebase-messaging-sw.js:', swErr.message);
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    const tokenOptions = {};
    if (vapidKey) tokenOptions.vapidKey = vapidKey;
    if (swRegistration) tokenOptions.serviceWorkerRegistration = swRegistration;

    const currentToken = await getToken(messaging, tokenOptions);
    return currentToken || null;
  } catch (error) {
    console.warn('[FCM Token Error]:', error.message);
    return null;
  }
};

/**
 * Lắng nghe thông báo khi ứng dụng đang mở ở tab hiện tại (Foreground Message)
 */
export const onMessageListener = (callback) => {
  if (!messaging) return () => {};
  try {
    return onMessage(messaging, (payload) => {
      if (typeof callback === 'function') {
        callback(payload);
      }
    });
  } catch (e) {
    console.warn('[onMessageListener Error]:', e.message);
    return () => {};
  }
};

export { app, messaging };
