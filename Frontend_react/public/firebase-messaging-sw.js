/**
 * SmartEdu - Firebase Cloud Messaging Service Worker
 * Xử lý Web Push Notification khi người dùng thu nhỏ trình duyệt hoặc mở tab khác
 */

/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

try {
  firebase.initializeApp({
    apiKey: "AIzaSyDemoSmartEduKeyPlaceholder",
    authDomain: "smartedu-ntu.firebaseapp.com",
    projectId: "smartedu-ntu",
    storageBucket: "smartedu-ntu.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abcdef123456"
  });

  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Nhận được Web Push nền:', payload);

    const title = payload.notification?.title || payload.data?.title || 'Thông báo mới từ SmartEdu';
    const options = {
      body: payload.notification?.body || payload.data?.body || 'Bạn có thông báo mới trên hệ thống đào tạo SmartEdu.',
      icon: '/logo.png',
      badge: '/favicon.ico',
      vibrate: [200, 100, 200],
      data: {
        url: payload.data?.url || '/'
      }
    };

    self.registration.showNotification(title, options);
  });
} catch (e) {
  console.warn('[SW Firebase] Khởi tạo nền:', e.message);
}

// Xử lý sự kiện khi người dùng click vào thông báo của Windows / macOS / Android
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Nếu đã có tab đang mở, focus vào tab đó
      for (let client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      // Nếu chưa có, mở cửa sổ mới
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
