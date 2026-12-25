const { pool } = require('../config/db');
const { evaluateClassSessionWindow, evaluateExamWindow } = require('../utils/scheduleTimeHelper');

let lastSyncAt = 0;
let syncInFlight = null;
const MIN_SYNC_INTERVAL_MS = 30 * 1000;

/**
 * Tự động chốt trạng thái các buổi học & ca thi đã quá giờ kết thúc theo thời gian thực:
 * - buoi_hoc quá giờ -> is_active = FALSE, trang_thai_diem_danh = 'DaDong'
 * - ca_thi quá giờ -> is_active = FALSE
 * Đảm bảo mỗi ngày hệ thống luôn chỉ giữ trạng thái đang mở cho lịch hiện hành,
 * còn lịch của các ngày cũ / ca đã hết giờ tự chuyển sang trạng thái Đã kết thúc.
 */
async function syncExpiredSchedulesAndExams({ force = false } = {}) {
  const nowMs = Date.now();
  if (!force && nowMs - lastSyncAt < MIN_SYNC_INTERVAL_MS) {
    return { skipped: true };
  }
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const now = new Date();
    let closedSessions = 0;
    let closedExams = 0;

    try {
      // 1. Quét và đóng các buổi học đã quá giờ kết thúc (ngày cũ hoặc ca hôm nay đã hết giờ)
      // Lưu ý: bỏ qua các buổi đang trong thời hạn Admin duyệt mở lại cổng (reopen_until)
      const [candidateSessions] = await pool.query(`
        SELECT id, ngay_hoc, ca_hoc, is_active, trang_thai_diem_danh, ghi_chu
        FROM buoi_hoc
        WHERE is_deleted = FALSE
          AND ngay_hoc <= CURDATE()
          AND (is_active = TRUE OR trang_thai_diem_danh != 'DaDong' OR trang_thai_diem_danh IS NULL)
      `);

      const expiredSessionIds = [];
      for (const s of candidateSessions) {
        const w = evaluateClassSessionWindow(s.ngay_hoc, s.ca_hoc, now, 15, s.ghi_chu);
        if (w.is_expired) {
          expiredSessionIds.push(s.id);
        }
      }

      if (expiredSessionIds.length > 0) {
        try {
          await pool.query(
            `UPDATE buoi_hoc
             SET is_active = FALSE, trang_thai_diem_danh = 'DaDong'
             WHERE id IN (?)`,
            [expiredSessionIds]
          );
        } catch (_) {
          // Fallback nếu môi trường cũ chưa có cột trang_thai_diem_danh
          await pool.query('UPDATE buoi_hoc SET is_active = FALSE WHERE id IN (?)', [expiredSessionIds]);
        }
        closedSessions = expiredSessionIds.length;
      }

      // 2. Quét và đóng cổng các ca thi đã quá giờ kết thúc
      const [candidateExams] = await pool.query(`
        SELECT id, ngay_thi, gio_bat_dau, gio_ket_thuc, is_active
        FROM ca_thi
        WHERE is_deleted = FALSE
          AND ngay_thi <= CURDATE()
          AND is_active = TRUE
      `);

      const expiredExamIds = [];
      for (const ex of candidateExams) {
        const w = evaluateExamWindow(ex.ngay_thi, ex.gio_bat_dau, ex.gio_ket_thuc, now, 30);
        if (w.is_expired) {
          expiredExamIds.push(ex.id);
        }
      }

      if (expiredExamIds.length > 0) {
        await pool.query('UPDATE ca_thi SET is_active = FALSE WHERE id IN (?)', [expiredExamIds]);
        closedExams = expiredExamIds.length;
      }

      lastSyncAt = Date.now();
      if (closedSessions > 0 || closedExams > 0) {
        console.log(
          `[ScheduleLifecycle] Tự động đóng ${closedSessions} buổi học và ${closedExams} ca thi đã quá giờ thực tế.`
        );
      }

      return { skipped: false, closedSessions, closedExams };
    } catch (err) {
      console.warn('[ScheduleLifecycle Warning]:', err.message);
      return { skipped: false, error: err.message };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

/**
 * Chuẩn hóa metadata trạng thái thời gian thực cho 1 buổi học (Admin / Teacher / Student)
 */
function enrichSessionLifecycle(row, now = new Date()) {
  const w = evaluateClassSessionWindow(row.ngay_hoc, row.ca_hoc, now, 15, row.ghi_chu);
  let lifecycleStatus = 'UPCOMING';
  let lifecycleLabel = 'Sắp diễn ra';

  if (w.is_expired) {
    lifecycleStatus = 'ENDED';
    lifecycleLabel = 'Đã hết giờ';
  } else if (row.trang_thai_diem_danh === 'DaDong') {
    lifecycleStatus = 'CLOSED';
    lifecycleLabel = 'Đã kết thúc';
  } else if (w.is_reopened && row.trang_thai_diem_danh === 'DangDiemDanh' && row.is_active) {
    lifecycleStatus = 'OPEN';
    lifecycleLabel = 'Đang điểm danh (Đã mở lại)';
  } else if (w.is_reopened) {
    lifecycleStatus = 'REOPENED';
    lifecycleLabel = 'Admin đã mở lại (Chờ GV nhận diện)';
  } else if (w.is_in_window && row.trang_thai_diem_danh === 'DangDiemDanh' && row.is_active) {
    lifecycleStatus = 'OPEN';
    lifecycleLabel = 'Đang điểm danh';
  } else if (w.is_in_window) {
    lifecycleStatus = 'IN_WINDOW';
    lifecycleLabel = 'Đang trong giờ';
  }

  return {
    ...row,
    is_active: w.is_expired ? 0 : row.is_active,
    trang_thai_diem_danh: w.is_expired ? 'DaDong' : (row.trang_thai_diem_danh || 'ChuaDiemDanh'),
    is_expired: w.is_expired,
    is_today: w.is_today,
    is_in_window: w.is_in_window,
    is_reopened: Boolean(w.is_reopened),
    reopen_status: w.reopen_status || null,
    reopen_until: w.reopen_until || null,
    reopen_remaining_minutes: w.reopen_remaining_minutes || 0,
    reopen_request: w.reopen_request || null,
    lifecycle_status: lifecycleStatus,
    lifecycle_label: lifecycleLabel
  };
}

/**
 * Chuẩn hóa metadata trạng thái thời gian thực cho 1 ca thi (Admin / Teacher / Student)
 */
function enrichExamLifecycle(row, now = new Date()) {
  const w = evaluateExamWindow(row.ngay_thi, row.gio_bat_dau, row.gio_ket_thuc, now, 30);
  let lifecycleStatus = 'UPCOMING';
  let lifecycleLabel = 'Sắp diễn ra';

  if (w.is_expired) {
    lifecycleStatus = 'ENDED';
    lifecycleLabel = 'Đã hết giờ thi';
  } else if (w.is_in_window && row.is_active) {
    lifecycleStatus = 'OPEN';
    lifecycleLabel = 'Đang mở phòng thi';
  } else if (w.is_in_window) {
    lifecycleStatus = 'IN_WINDOW';
    lifecycleLabel = 'Đến giờ thi (Đóng cổng)';
  }

  return {
    ...row,
    is_active: w.is_expired ? 0 : row.is_active,
    is_expired: w.is_expired,
    is_today: w.is_today,
    is_in_window: w.is_in_window,
    lifecycle_status: lifecycleStatus,
    lifecycle_label: lifecycleLabel
  };
}

/**
 * Chạy đồng bộ nền định kỳ (mặc định 5 phút/lần) để tự động chuyển lịch cũ sang Đã hết giờ
 */
function startScheduleLifecycleDaemon(intervalMs = 5 * 60 * 1000) {
  syncExpiredSchedulesAndExams({ force: true }).catch(() => {});
  const timer = setInterval(() => {
    syncExpiredSchedulesAndExams({ force: true }).catch(() => {});
  }, intervalMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
}

module.exports = {
  syncExpiredSchedulesAndExams,
  enrichSessionLifecycle,
  enrichExamLifecycle,
  startScheduleLifecycleDaemon
};
