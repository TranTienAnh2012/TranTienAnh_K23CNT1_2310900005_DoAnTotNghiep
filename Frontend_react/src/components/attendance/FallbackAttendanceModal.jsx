import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  X,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Image as ImageIcon
} from 'lucide-react';

const PRESET_REASONS = [
  'Camera trình duyệt không mở được / báo lỗi thiết bị',
  'Thiết bị đang dùng không có webcam',
  'Camera bị mờ, hệ thống Face AI không nhận diện được',
  'Ánh sáng tại phòng học yếu, không thể quét khuôn mặt'
];

export default function FallbackAttendanceModal({
  isOpen,
  onClose,
  role = 'student', // 'teacher' | 'student'
  actionType = 'checkin', // 'checkin' | 'checkout'
  sessionLabel = '',
  gpsStatus,
  coords,
  gpsConfig,
  gpsLoading = false,
  onRefreshGps,
  onSubmit
}) {
  const [reason, setReason] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setReason('');
      setImageFile(null);
      setLocalError('');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const isTeacher = role === 'teacher';
  const actionLabel = actionType === 'checkout' ? 'Check-out (Tan ca)' : 'Check-in (Vào ca)';
  const isGpsValid = Boolean(gpsStatus?.isWithinRange && coords?.latitude != null && coords?.longitude != null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setLocalError('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError('Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }
    setLocalError('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!isGpsValid) {
      setLocalError(
        gpsStatus?.message ||
          'Vị trí không hợp lệ! Bạn phải đứng trong bán kính địa điểm Admin cấu hình mới có thể điểm danh dự phòng.'
      );
      return;
    }
    if (!imageFile) {
      setLocalError('Vui lòng chụp hoặc tải lên 1 ảnh minh chứng tại lớp học.');
      return;
    }
    if (reason.trim().length < 6) {
      setLocalError('Vui lòng nhập lý do sự cố camera (tối thiểu 6 ký tự).');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        file: imageFile,
        reason: reason.trim(),
        actionType,
        latitude: coords.latitude,
        longitude: coords.longitude
      });
    } catch (err) {
      setLocalError(err?.response?.data?.message || err?.message || 'Không thể gửi yêu cầu điểm danh dự phòng.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1050] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 border border-[#1B4498]/15 text-[#1B4498] flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
                Điểm danh sự cố Camera — {actionLabel}
              </h3>
              {sessionLabel && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">{sessionLabel}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleFormSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Quy trình xử lý minh bạch (Phương án C) */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 flex items-start gap-2.5 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#1B4498] shrink-0 mt-0.5" />
            <div>
              {isTeacher ? (
                <span>
                  <strong className="text-slate-800">Mở/đóng ca tạm ngay lập tức</strong> để sinh viên không bị gián đoạn điểm danh. Ảnh minh chứng, lý do &amp; tọa độ GPS sẽ gửi thông báo Firebase tới <strong className="text-slate-800">Admin</strong> hậu kiểm phê duyệt.
                </span>
              ) : (
                <span>
                  Hệ thống sẽ <strong className="text-slate-800">chốt ngay mốc giờ gửi hiện tại</strong> kèm ảnh minh chứng &amp; GPS (trạng thái <em>Chờ duyệt</em>), đồng thời gửi thông báo Firebase tới <strong className="text-slate-800">Giảng viên &amp; Admin</strong>. Khi 1 trong 2 người duyệt, bạn sẽ được ghi nhận theo đúng giờ đã gửi.
                </span>
              )}
            </div>
          </div>

          {/* Kiểm tra GPS bắt buộc */}
          <div
            className={`rounded-xl border p-3 text-xs space-y-1 ${
              isGpsValid
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : 'bg-rose-50/70 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                {isGpsValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>
                  {isGpsValid
                    ? `Vị trí GPS hợp lệ (${gpsStatus.distanceMeters}m ≤ ${gpsConfig?.allowedRadius || 150}m)`
                    : 'Vị trí không hợp lệ — Chặn gửi yêu cầu'}
                </span>
              </div>
              {onRefreshGps && (
                <button
                  type="button"
                  onClick={onRefreshGps}
                  disabled={gpsLoading}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#1B4498] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${gpsLoading ? 'animate-spin' : ''}`} />
                  Định vị lại
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-600 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{gpsStatus?.message || 'Đang xác định tọa độ GPS...'}</span>
            </p>
          </div>

          {/* Chụp / Tải ảnh minh chứng */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">
              1. Ảnh minh chứng tại lớp học *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="user"
              onChange={handleFileChange}
              className="hidden"
            />
            {previewUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Ảnh minh chứng điểm danh"
                  className="w-full max-h-52 object-cover"
                />
                <div className="absolute top-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-[11px] font-bold shadow-sm border border-slate-200 cursor-pointer"
                  >
                    Chụp / Chọn lại
                  </button>
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#1B4498] bg-slate-50/70 hover:bg-blue-50/40 transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#1B4498] flex items-center justify-center shadow-sm">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Bấm để chụp ảnh trực tiếp hoặc chọn ảnh từ thiết bị
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Chụp rõ khuôn mặt / khung cảnh lớp học (JPG, PNG, WebP • tối đa 5MB)
                  </p>
                </div>
              </button>
            )}
          </div>

          {/* Lý do sự cố camera */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 block">
              2. Lý do sự cố camera *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    reason === preset
                      ? 'bg-[#1B4498]/10 text-[#1B4498] border-[#1B4498]/30 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              rows="2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả rõ tình trạng sự cố camera để người duyệt dễ xác nhận..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1B4498]"
            />
          </div>

          {localError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{localError}</span>
            </div>
          )}

          {/* Footer actions */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || !isGpsValid}
              className="px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#153578] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>
                {submitting
                  ? 'Đang gửi minh chứng...'
                  : isTeacher
                    ? 'Xác nhận & Gửi Admin duyệt'
                    : 'Gửi Điểm Danh Chờ Duyệt'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
