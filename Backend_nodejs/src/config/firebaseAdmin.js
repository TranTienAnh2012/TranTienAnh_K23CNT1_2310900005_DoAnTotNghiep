const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

let firebaseApp = null;
let isMockMode = false;

try {
  // 1. Kiểm tra biến môi trường FIREBASE_SERVICE_ACCOUNT_JSON
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log('[Firebase Admin] Đã khởi tạo kết nối FCM thành công từ ENV.');
  } else {
    // 2. Kiểm tra file cấu hình cục bộ firebase-service-account.json
    const serviceAccountPath = path.resolve(__dirname, 'firebase-service-account.json');
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = require(serviceAccountPath);
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log('[Firebase Admin] Đã khởi tạo kết nối FCM thành công từ tệp JSON.');
    } else {
      isMockMode = true;
      console.log('[Firebase Admin] Hoạt động ở chế độ In-App & Mock FCM (Chưa cấu hình firebase-service-account.json). Thông báo sẽ được lưu vào bảng thong_bao_he_thong và hiển thị mượt mà trên UI Navbar.');
    }
  }
} catch (error) {
  isMockMode = true;
  console.warn('[Firebase Admin WARNING] Không thể kết nối tới Google FCM:', error.message);
  console.log('[Firebase Admin] Chuyển sang chế độ In-App Notifications tự động.');
}

module.exports = {
  admin: isMockMode ? null : admin,
  firebaseApp,
  isMockMode
};
