/**
 * Shared Camera Helper (Single Source of Truth cho toàn bộ SmartEdu)
 *
 * Giải quyết triệt để lỗi:
 * 1. React 18 StrictMode double-mount gọi getUserMedia() song song ->
 *    NotReadableError: Could not start video source trên Windows (DirectShow/MediaFoundation).
 * 2. Driver webcam USB (như Sonix) cần thời gian ngắn (~200ms) để giải phóng handle sau track.stop().
 * 3. Ràng buộc width/height/facingMode bị từ chối hoặc camera mặc định bị lỗi -> fallback { video: true }
 *    và thử các thiết bị videoinput khả dụng khác.
 * 4. Thông báo lỗi tiếng Việt rõ ràng, đúng nguyên nhân cho người dùng.
 */

let cameraQueue = Promise.resolve();
let lastStoppedAt = 0;
let activeStreams = new Set();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Dừng hoàn toàn một MediaStream và ghi nhận thời điểm giải phóng phần cứng.
 */
export function stopMediaStream(stream, videoEl = null) {
  if (stream) {
    try {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {
          // ignore
        }
      });
    } catch (_) {
      // ignore
    }
    activeStreams.delete(stream);
    lastStoppedAt = Date.now();
  }
  if (videoEl) {
    try {
      videoEl.pause();
    } catch (_) {
      // ignore
    }
    videoEl.srcObject = null;
  }
}

/**
 * Dừng mọi stream camera còn đang mở trong tab hiện tại (tránh tự tranh chấp webcam).
 */
export function stopAllActiveCameraStreams() {
  if (activeStreams.size === 0) return;
  Array.from(activeStreams).forEach((s) => stopMediaStream(s));
}

/**
 * Chuyển đổi lỗi WebRTC/getUserMedia thành thông báo tiếng Việt dễ hiểu.
 */
export function getCameraErrorMessage(err) {
  const name = err?.name || '';
  const rawMsg = err?.message || '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Quyền Camera đang bị chặn trên trình duyệt. Hãy bấm biểu tượng ổ khóa/camera trên thanh địa chỉ và chọn "Cho phép" (Allow), sau đó bấm thử lại.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Không tìm thấy thiết bị Camera trên máy tính. Vui lòng kiểm tra kết nối Webcam.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera đang bận hoặc không thể khởi động nguồn hình (NotReadableError). Hãy đóng các ứng dụng/tab khác đang dùng Webcam (Zalo, Zoom, Teams, Camera Windows, OBS...) hoặc rút cắm lại Webcam rồi bấm "Thử lại".';
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'Thiết bị Camera không hỗ trợ cấu hình độ phân giải yêu cầu. Vui lòng thử lại hoặc đổi Camera khác.';
  }
  if (name === 'SecurityError') {
    return 'Trình duyệt chỉ cho phép truy cập Camera trên kết nối bảo mật (HTTPS hoặc localhost).';
  }
  if (name === 'AbortError') {
    return 'Kết nối Camera bị ngắt đột ngột. Vui lòng bấm "Thử lại".';
  }
  if (rawMsg && !rawMsg.includes('Could not start video source')) {
    return rawMsg;
  }
  return 'Không thể mở Camera. Vui lòng kiểm tra quyền truy cập và đảm bảo Webcam không bị ứng dụng khác chiếm dụng.';
}

/**
 * Liệt kê danh sách thiết bị videoinput (webcam) hiện có.
 */
export async function listVideoDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput');
  } catch (_) {
    return [];
  }
}

/**
 * Gắn MediaStream vào thẻ <video> và chờ phát an toàn (tránh race condition onloadedmetadata).
 */
export async function attachStreamToVideo(videoEl, stream) {
  if (!videoEl || !stream) return;
  videoEl.srcObject = stream;
  videoEl.muted = true;
  videoEl.playsInline = true;

  if (videoEl.readyState < 1) {
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        videoEl.removeEventListener('loadedmetadata', done);
        resolve();
      };
      videoEl.addEventListener('loadedmetadata', done, { once: true });
      setTimeout(done, 1500);
    });
  }

  try {
    await videoEl.play();
  } catch (err) {
    // Autoplay có thể bị chặn nhẹ trong một số trình duyệt, bỏ qua nếu video vẫn chạy
    console.warn('[cameraHelper] video.play() warning:', err?.name || err?.message);
  }
}

/**
 * Mở Camera an toàn qua hàng đợi tuần tự (mutex), tự động giải phóng stream cũ,
 * chờ phần cứng nhả khóa và fallback cấu hình nếu gặp NotReadableError/OverconstrainedError.
 *
 * @param {object} options
 * @param {number} [options.width=640]
 * @param {number} [options.height=480]
 * @param {string} [options.facingMode='user']
 * @param {string} [options.deviceId]
 * @param {() => boolean} [options.isCancelled] - Trả về true nếu component đã unmount / bị hủy
 * @returns {Promise<MediaStream | null>} Trả về null nếu yêu cầu đã bị hủy
 */
export function openCameraStream(options = {}) {
  const {
    width = 640,
    height = 480,
    facingMode = 'user',
    deviceId = null,
    isCancelled = () => false,
  } = options;

  const task = async () => {
    if (isCancelled()) return null;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Trình duyệt không hỗ trợ mở Camera (getUserMedia).');
    }

    // Giải phóng mọi stream camera còn sót lại trong cùng tab để tránh tự khóa webcam
    stopAllActiveCameraStreams();

    // Chờ tối thiểu 220ms từ lần stop track gần nhất để Windows DirectShow/MediaFoundation nhả webcam
    const elapsedSinceStop = Date.now() - lastStoppedAt;
    if (lastStoppedAt > 0 && elapsedSinceStop < 220) {
      await sleep(220 - elapsedSinceStop);
    }

    if (isCancelled()) return null;

    // Xây dựng danh sách cấu hình thử lần lượt từ ưu tiên -> tối giản
    const attempts = [];
    if (deviceId) {
      attempts.push({
        video: {
          deviceId: { exact: deviceId },
          width: { ideal: width },
          height: { ideal: height },
        },
        audio: false,
      });
      attempts.push({
        video: { deviceId: { exact: deviceId } },
        audio: false,
      });
    } else {
      attempts.push({
        video: {
          width: { ideal: width },
          height: { ideal: height },
          ...(facingMode ? { facingMode } : {}),
        },
        audio: false,
      });
      // Fallback 1: bỏ facingMode (nhiều webcam USB Windows không khai báo facingMode)
      attempts.push({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      // Fallback 2: cấu hình tối giản nhất
      attempts.push({
        video: true,
        audio: false,
      });
    }

    let lastErr = null;
    for (let i = 0; i < attempts.length; i += 1) {
      if (isCancelled()) return null;
      try {
        const stream = await navigator.mediaDevices.getUserMedia(attempts[i]);
        if (isCancelled()) {
          stopMediaStream(stream);
          return null;
        }
        activeStreams.add(stream);
        return stream;
      } catch (err) {
        lastErr = err;
        // Nếu người dùng từ chối quyền hoặc không có camera -> không cần thử lại
        if (
          err?.name === 'NotAllowedError' ||
          err?.name === 'PermissionDeniedError' ||
          err?.name === 'NotFoundError' ||
          err?.name === 'SecurityError'
        ) {
          throw err;
        }
        // Chờ ngắn trước khi thử cấu hình fallback tiếp theo
        await sleep(300);
      }
    }

    // Fallback cuối: nếu có nhiều thiết bị videoinput (vd: camera ảo/IR ở vị trí 0 bị lỗi), thử từng deviceId
    if (!deviceId && lastErr?.name === 'NotReadableError') {
      const devices = await listVideoDevices();
      for (const dev of devices) {
        if (isCancelled()) return null;
        if (!dev.deviceId) continue;
        try {
          await sleep(250);
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: dev.deviceId } },
            audio: false,
          });
          if (isCancelled()) {
            stopMediaStream(stream);
            return null;
          }
          activeStreams.add(stream);
          return stream;
        } catch (devErr) {
          lastErr = devErr;
        }
      }
    }

    throw lastErr || new Error('Không thể mở Camera.');
  };

  // Đưa vào hàng đợi tuần tự để không bao giờ có 2 lệnh getUserMedia() chạy đồng thời
  const run = cameraQueue.then(task, task);
  cameraQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
