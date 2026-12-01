/**
 * Dịch vụ Server-Sent Events (SSE) - Quản lý kết nối Real-time cho Trung tâm Thông báo SmartEdu
 * Truyền tải dữ liệu thời gian thực từ Server xuống Client với độ trễ siêu thấp (< 20ms)
 * Không cần thư viện ngoài, native HTTP Streaming chuẩn W3C
 */

class SseNotificationService {
  constructor() {
    // Map lưu trữ: userId -> Set của các đối tượng { res, req, clientId }
    this.clients = new Map();
  }

  /**
   * Đăng ký một kết nối SSE mới từ Client
   */
  addClient(userId, req, res) {
    const uId = Number(userId);

    // Thiết lập Headers chuẩn cho Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no' // Chống buffering trên Nginx proxy nếu có
    });

    res.flushHeaders?.();

    // Gửi gói tin chào đón kết nối
    const welcomeData = JSON.stringify({
      type: 'CONNECTED',
      message: 'Kết nối SSE Real-time thành công',
      userId: uId,
      timestamp: Date.now()
    });
    res.write(`data: ${welcomeData}\n\n`);

    // Lưu trữ client
    if (!this.clients.has(uId)) {
      this.clients.set(uId, new Set());
    }

    const clientObj = { res, req, connectedAt: Date.now() };
    this.clients.get(uId).add(clientObj);

    // Xử lý khi Client ngắt kết nối (đóng tab, chuyển trang, reload)
    req.on('close', () => {
      const userClients = this.clients.get(uId);
      if (userClients) {
        userClients.delete(clientObj);
        if (userClients.size === 0) {
          this.clients.delete(uId);
        }
      }
    });
  }

  /**
   * Bắn thông báo Real-time đến một người dùng cụ thể
   */
  sendToUser(userId, notificationData) {
    const uId = Number(userId);
    const userClients = this.clients.get(uId);
    if (!userClients || userClients.size === 0) return false;

    const payload = JSON.stringify({
      type: 'NOTIFICATION',
      data: notificationData,
      timestamp: Date.now()
    });

    userClients.forEach(({ res }) => {
      try {
        res.write(`data: ${payload}\n\n`);
      } catch (err) {
        console.warn(`[SSE Send Error to User ${uId}]:`, err.message);
      }
    });

    return true;
  }

  /**
   * Bắn thông báo Real-time đến danh sách nhiều người dùng
   */
  sendToUsers(userIds = [], notificationData) {
    if (!Array.isArray(userIds) || userIds.length === 0) return 0;
    let deliveredCount = 0;
    userIds.forEach((uId) => {
      if (this.sendToUser(uId, notificationData)) {
        deliveredCount++;
      }
    });
    return deliveredCount;
  }

  /**
   * Bắn broadcast Real-time đến toàn bộ người dùng đang online
   */
  broadcast(notificationData) {
    const payload = JSON.stringify({
      type: 'NOTIFICATION',
      data: notificationData,
      timestamp: Date.now()
    });

    let count = 0;
    this.clients.forEach((userClients) => {
      userClients.forEach(({ res }) => {
        try {
          res.write(`data: ${payload}\n\n`);
          count++;
        } catch (err) {
          console.warn('[SSE Broadcast Error]:', err.message);
        }
      });
    });

    return count;
  }

  /**
   * Lấy số lượng người dùng đang kết nối Real-time
   */
  getOnlineCount() {
    return this.clients.size;
  }
}

// Khởi tạo Singleton Instance
const sseNotificationService = new SseNotificationService();

// Heartbeat giữ kết nối sống (Keep-Alive Ping mỗi 25s)
setInterval(() => {
  sseNotificationService.clients.forEach((userClients) => {
    userClients.forEach(({ res }) => {
      try {
        res.write(': ping\n\n');
      } catch (e) {}
    });
  });
}, 25000);

module.exports = sseNotificationService;
