/**
 * SmartEdu White Pill Toast System (Zero-dependency, SSOT)
 * Thiết kế nền trắng tinh gọn, bo tròn viên thuốc, đổ bóng mềm & icon tròn nổi bật
 * Đồng bộ chủ đề Trắng & Xanh dương (#1B4498) của SmartEdu Đại học Nguyễn Trãi.
 */

const FLASH_STORAGE_KEY = 'smartedu_flash_toast';
const MAX_VISIBLE_TOASTS = 4;

const ICONS = {
  success: {
    bg: '#22c55e',
    svg: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
  },
  error: {
    bg: '#ef4444',
    svg: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  },
  warning: {
    bg: '#f59e0b',
    svg: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="7" x2="12" y2="13"></line><circle cx="12" cy="17.2" r="0.8" fill="#ffffff"></circle></svg>'
  },
  info: {
    bg: '#1B4498',
    svg: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="11" x2="12" y2="17"></line><circle cx="12" cy="7.2" r="0.8" fill="#ffffff"></circle></svg>'
  }
};

function getToastContainer() {
  let container = document.getElementById('smartedu-toast-root');
  if (!container) {
    container = document.createElement('div');
    container.id = 'smartedu-toast-root';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    container.style.cssText = [
      'position:fixed',
      'top:20px',
      'right:20px',
      'z-index:99999',
      'display:flex',
      'flex-direction:column',
      'align-items:flex-end',
      'gap:10px',
      'width:max-content',
      'max-width:calc(100vw - 28px)',
      'pointer-events:none'
    ].join(';');
    document.body.appendChild(container);
  }
  return container;
}

function dismissElement(el) {
  if (!el || el.dataset.closing === '1') return;
  el.dataset.closing = '1';
  el.style.opacity = '0';
  el.style.transform = 'translateX(16px) scale(0.96)';
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 220);
}

function showToast(message, type = 'info', duration = 3500) {
  if (typeof document === 'undefined') return;
  const text = String(message || '').trim();
  if (!text) return;

  const container = getToastContainer();
  while (container.children.length >= MAX_VISIBLE_TOASTS) {
    dismissElement(container.firstElementChild);
    if (container.firstElementChild) container.removeChild(container.firstElementChild);
  }

  const iconCfg = ICONS[type] || ICONS.info;
  const isLong = text.length > 72;

  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'display:inline-flex',
    'align-items:center',
    'gap:10px',
    'background:#ffffff',
    'color:#0f172a',
    'border:1px solid rgba(226,232,240,0.95)',
    `border-radius:${isLong ? '20px' : '9999px'}`,
    `padding:${isLong ? '11px 18px 11px 14px' : '10px 18px 10px 12px'}`,
    'max-width:min(520px, calc(100vw - 28px))',
    'font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
    'font-size:14px',
    'font-weight:500',
    'line-height:1.45',
    'letter-spacing:-0.01em',
    'box-shadow:0 12px 30px -6px rgba(15,23,42,0.12), 0 4px 10px -2px rgba(15,23,42,0.06)',
    'pointer-events:auto',
    'cursor:pointer',
    'opacity:0',
    'transform:translateX(18px) scale(0.96)',
    'transition:opacity 0.24s cubic-bezier(0.16,1,0.3,1), transform 0.24s cubic-bezier(0.16,1,0.3,1)'
  ].join(';');

  const iconBadge = document.createElement('span');
  iconBadge.style.cssText = [
    'width:22px',
    'height:22px',
    'min-width:22px',
    'border-radius:9999px',
    `background:${iconCfg.bg}`,
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'flex-shrink:0',
    'box-shadow:0 2px 6px rgba(15,23,42,0.12)'
  ].join(';');
  iconBadge.innerHTML = iconCfg.svg;

  const textSpan = document.createElement('span');
  textSpan.style.cssText = 'word-break:break-word;';
  textSpan.textContent = text;

  el.appendChild(iconBadge);
  el.appendChild(textSpan);
  container.appendChild(el);

  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateX(0) scale(1)';
  });

  let remaining = duration;
  let startedAt = Date.now();
  let timer = setTimeout(() => dismissElement(el), remaining);

  el.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    remaining = Math.max(800, remaining - (Date.now() - startedAt));
  });

  el.addEventListener('mouseleave', () => {
    startedAt = Date.now();
    timer = setTimeout(() => dismissElement(el), remaining);
  });

  el.addEventListener('click', () => {
    clearTimeout(timer);
    dismissElement(el);
  });
}

function inferType(msg = '') {
  const s = String(msg || '').toLowerCase();
  if (/^(lỗi|không thể|thất bại|sai |vượt giới hạn)|lỗi:|thất bại/.test(s)) return 'error';
  if (/vui lòng|cảnh báo|chú ý|phải đúng|không tìm thấy/.test(s)) return 'warning';
  if (/thành công|đã lưu|đã xóa|đã cập nhật|đã tạo|đã đăng xuất|đã áp dụng|đã ban hành|đã ghi nhận|đã gửi/.test(s)) {
    return 'success';
  }
  return 'info';
}

const toast = {
  success: (msg, opts) => showToast(msg, 'success', opts?.duration || 3500),
  error: (msg, opts) => showToast(msg, 'error', opts?.duration || 4500),
  warning: (msg, opts) => showToast(msg, 'warning', opts?.duration || 4000),
  info: (msg, opts) => showToast(msg, 'info', opts?.duration || 3500),
  auto: (msg, opts) => showToast(msg, inferType(msg), opts?.duration || 3800),
  flash: (type, msg) => {
    try {
      sessionStorage.setItem(FLASH_STORAGE_KEY, JSON.stringify({ type, msg }));
    } catch {
      // Ignore storage errors
    }
  }
};

export function flushFlashToast() {
  try {
    const raw = sessionStorage.getItem(FLASH_STORAGE_KEY);
    if (!raw) return;
    sessionStorage.removeItem(FLASH_STORAGE_KEY);
    const { type, msg } = JSON.parse(raw);
    if (msg) {
      setTimeout(() => showToast(msg, type || 'success', 3500), 120);
    }
  } catch {
    // Ignore storage parse errors
  }
}

export default toast;
