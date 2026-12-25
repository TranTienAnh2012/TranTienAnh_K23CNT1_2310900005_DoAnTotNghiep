/**
 * Helper chuẩn hóa ngày giờ theo múi giờ địa phương (tránh lệch UTC ở GMT+7)
 * và kiểm tra khung thời gian thực hợp lệ cho Điểm danh Buổi học & Check-in Phòng thi.
 */

const SHIFT_FALLBACK_MAP = {
  1: { startH: 7, startM: 0, endH: 9, endM: 15 },
  2: { startH: 9, startM: 15, endH: 11, endM: 45 },
  3: { startH: 13, startM: 0, endH: 15, endM: 15 },
  4: { startH: 15, startM: 15, endH: 17, endM: 45 },
  5: { startH: 18, startM: 0, endH: 20, endM: 15 }
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Trả về chuỗi YYYY-MM-DD theo giờ local (không dùng toISOString để tránh lùi ngày GMT+7)
 */
function formatLocalYMD(dateInput) {
  if (!dateInput) return null;
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput.trim())) {
    return dateInput.trim().substring(0, 10);
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Parse chuỗi ca học (VD: "Ca 3 (13:00 - 15:15)", "07:30 - 09:45", hoặc "Ca 2")
 */
function parseClassShiftTimes(caHoc) {
  const str = String(caHoc || '').trim();
  const rangeMatch = str.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    return {
      startH: parseInt(rangeMatch[1], 10),
      startM: parseInt(rangeMatch[2], 10),
      endH: parseInt(rangeMatch[3], 10),
      endM: parseInt(rangeMatch[4], 10)
    };
  }

  const caNumMatch = str.match(/(?:ca\s*)?([1-5])\b/i);
  if (caNumMatch) {
    return SHIFT_FALLBACK_MAP[parseInt(caNumMatch[1], 10)] || SHIFT_FALLBACK_MAP[1];
  }

  return SHIFT_FALLBACK_MAP[1];
}

/**
 * Parse chuỗi giờ SQL TIME ("08:00:00" hoặc "08:00")
 */
function parseSqlTime(timeStr, defaultH = 7, defaultM = 0) {
  const match = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return { h: defaultH, m: defaultM };
  return {
    h: parseInt(match[1], 10),
    m: parseInt(match[2], 10)
  };
}

/**
 * Tạo đối tượng Date theo giờ local từ YYYY-MM-DD và (hour, minute)
 */
function buildLocalDateTime(ymd, hour, minute) {
  if (!ymd) return null;
  const parts = ymd.split('-').map((x) => parseInt(x, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], hour, minute, 0, 0);
}

/**
 * Parse an toàn cột buoi_hoc.ghi_chu (JSON hoặc text thường) thành object
 */
function parseSessionGhiChu(ghiChu) {
  if (!ghiChu) return {};
  if (typeof ghiChu === 'object') return { ...ghiChu };
  try {
    const parsed = JSON.parse(ghiChu);
    if (parsed && typeof parsed === 'object') return parsed;
    return { text: String(ghiChu) };
  } catch {
    return { text: String(ghiChu) };
  }
}

/**
 * Kiểm tra trạng thái yêu cầu & cửa sổ mở lại cổng điểm danh do Admin duyệt
 */
function getActiveReopenWindow(ghiChu, now = new Date()) {
  const obj = parseSessionGhiChu(ghiChu);
  const req = obj?.reopen_request || null;
  if (!req || typeof req !== 'object') {
    return {
      has_reopen_request: false,
      reopen_status: null,
      is_reopened: false,
      reopen_until: null,
      reopen_remaining_minutes: 0,
      reopen_request: null
    };
  }

  const reopenUntilDate = req.reopen_until ? new Date(req.reopen_until) : null;
  const isValidUntil = reopenUntilDate && !Number.isNaN(reopenUntilDate.getTime());
  const isActive =
    req.status === 'APPROVED' &&
    isValidUntil &&
    now.getTime() <= reopenUntilDate.getTime();

  const remainingMinutes = isActive
    ? Math.max(1, Math.ceil((reopenUntilDate.getTime() - now.getTime()) / 60000))
    : 0;

  return {
    has_reopen_request: true,
    reopen_status: req.status || null,
    is_reopened: isActive,
    reopen_until: isValidUntil ? reopenUntilDate.toISOString() : null,
    reopen_remaining_minutes: remainingMinutes,
    reopen_request: req
  };
}

/**
 * Đánh giá khung thời gian thực cho một Buổi học
 * - Cho phép mở điểm danh trước giờ bắt đầu ca tối đa earlyMinutes (mặc định 15 phút)
 * - Kết thúc đúng giờ kết thúc ca học (endAt)
 * - Nếu Admin đã duyệt mở lại cổng (reopen_until >= now) thì buổi học được tính là ĐANG MỞ HỢP LỆ
 */
function evaluateClassSessionWindow(ngayHoc, caHoc, now = new Date(), earlyMinutes = 15, ghiChu = null) {
  const ymd = formatLocalYMD(ngayHoc);
  const todayYmd = formatLocalYMD(now);
  const { startH, startM, endH, endM } = parseClassShiftTimes(caHoc);
  const reopenInfo = getActiveReopenWindow(ghiChu, now);

  const startAt = buildLocalDateTime(ymd, startH, startM);
  const endAt = buildLocalDateTime(ymd, endH, endM);
  if (!startAt || !endAt) {
    return {
      date_ymd: ymd,
      is_today: false,
      time_window_status: 'EXPIRED',
      is_expired: true,
      is_too_early: false,
      is_in_window: false,
      checkin_open_at: null,
      start_at: null,
      end_at: null,
      minutes_until_open: null,
      ...reopenInfo
    };
  }

  const openAt = new Date(startAt.getTime() - earlyMinutes * 60000);
  const isToday = ymd === todayYmd;

  // Nếu Admin đã duyệt mở lại cổng và vẫn trong hạn reopen_until
  if (reopenInfo.is_reopened) {
    return {
      date_ymd: ymd,
      is_today: isToday,
      time_window_status: 'REOPENED',
      is_expired: false,
      is_too_early: false,
      is_in_window: true,
      checkin_open_at: openAt.toISOString(),
      checkin_open_label: `${pad2(openAt.getHours())}:${pad2(openAt.getMinutes())}`,
      start_at: startAt.toISOString(),
      end_at: reopenInfo.reopen_until || endAt.toISOString(),
      minutes_until_open: 0,
      ...reopenInfo
    };
  }

  let status = 'IN_WINDOW';
  if (now.getTime() > endAt.getTime()) {
    status = 'EXPIRED';
  } else if (!isToday || now.getTime() < openAt.getTime()) {
    status = 'TOO_EARLY';
  }

  const minutesUntilOpen =
    status === 'TOO_EARLY' ? Math.max(1, Math.ceil((openAt.getTime() - now.getTime()) / 60000)) : 0;

  return {
    date_ymd: ymd,
    is_today: isToday,
    time_window_status: status,
    is_expired: status === 'EXPIRED',
    is_too_early: status === 'TOO_EARLY',
    is_in_window: status === 'IN_WINDOW',
    checkin_open_at: openAt.toISOString(),
    checkin_open_label: `${pad2(openAt.getHours())}:${pad2(openAt.getMinutes())}`,
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
    minutes_until_open: minutesUntilOpen,
    ...reopenInfo
  };
}

/**
 * Đánh giá khung thời gian thực cho một Ca thi
 * - Quy chế phòng thi cho phép check-in trước giờ bắt đầu thi tối đa earlyMinutes (mặc định 30 phút)
 * - Hết giờ kết thúc thi (endAt) là quá hạn và ẩn khỏi danh sách check-in
 */
function evaluateExamWindow(ngayThi, gioBatDau, gioKetThuc, now = new Date(), earlyMinutes = 30) {
  const ymd = formatLocalYMD(ngayThi);
  const todayYmd = formatLocalYMD(now);
  const startT = parseSqlTime(gioBatDau, 7, 30);
  const endT = parseSqlTime(gioKetThuc, 9, 30);

  const startAt = buildLocalDateTime(ymd, startT.h, startT.m);
  const endAt = buildLocalDateTime(ymd, endT.h, endT.m);
  if (!startAt || !endAt) {
    return {
      date_ymd: ymd,
      is_today: false,
      time_window_status: 'EXPIRED',
      is_expired: true,
      is_too_early: false,
      is_in_window: false,
      checkin_open_at: null,
      start_at: null,
      end_at: null,
      minutes_until_open: null
    };
  }

  const openAt = new Date(startAt.getTime() - earlyMinutes * 60000);
  const isToday = ymd === todayYmd;

  let status = 'IN_WINDOW';
  if (now.getTime() > endAt.getTime()) {
    status = 'EXPIRED';
  } else if (!isToday || now.getTime() < openAt.getTime()) {
    status = 'TOO_EARLY';
  }

  const minutesUntilOpen =
    status === 'TOO_EARLY' ? Math.max(1, Math.ceil((openAt.getTime() - now.getTime()) / 60000)) : 0;

  return {
    date_ymd: ymd,
    is_today: isToday,
    time_window_status: status,
    is_expired: status === 'EXPIRED',
    is_too_early: status === 'TOO_EARLY',
    is_in_window: status === 'IN_WINDOW',
    checkin_open_at: openAt.toISOString(),
    checkin_open_label: `${pad2(openAt.getHours())}:${pad2(openAt.getMinutes())}`,
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
    minutes_until_open: minutesUntilOpen
  };
}

module.exports = {
  formatLocalYMD,
  parseClassShiftTimes,
  parseSqlTime,
  parseSessionGhiChu,
  getActiveReopenWindow,
  evaluateClassSessionWindow,
  evaluateExamWindow
};
