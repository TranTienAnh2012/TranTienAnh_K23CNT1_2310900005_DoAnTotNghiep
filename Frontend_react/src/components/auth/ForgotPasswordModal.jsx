import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff,
  Lock,
  User
} from 'lucide-react';
import { authService } from '../../services/authService';

export default function ForgotPasswordModal({ isOpen, onClose, onSuccessReset }) {
  // Wizard Step: 1 = Identifier, 2 = Verify OTP, 3 = Reset Password, 4 = Success
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState('');
  const [userId, setUserId] = useState(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Timer cho resend OTP
  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Reset state khi mở modal
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setIdentifier('');
      setUserId(null);
      setMaskedEmail('');
      setOtpCode('');
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // BƯỚC 1: GỬI MÃ OTP
  const handleSendOtp = async (e) => {
    e?.preventDefault();
    if (!identifier.trim()) {
      setError('Vui lòng nhập Email, Mã sinh viên, Mã giảng viên hoặc Tên đăng nhập.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await authService.forgotPasswordSendOtp(identifier.trim());
      if (res?.success) {
        setUserId(res.data.userId);
        setMaskedEmail(res.data.maskedEmail);
        setStep(2);
        setResendCooldown(60); // 60s cooldown
        setSuccessMsg(res.message);
      } else {
        setError(res?.message || 'Không thể gửi mã xác thực. Vui lòng kiểm tra lại.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  // GỬI LẠI MÃ OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setError('');
    setLoading(true);

    try {
      const res = await authService.forgotPasswordSendOtp(identifier.trim());
      if (res?.success) {
        setResendCooldown(60);
        setSuccessMsg('Mã OTP mới đã được gửi lại vào email của bạn!');
      } else {
        setError(res?.message || 'Không thể gửi lại mã OTP.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi gửi lại mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  // BƯỚC 2: XÁC THỰC MÃ OTP
  const handleVerifyOtp = async (e) => {
    e?.preventDefault();
    const cleanOtp = otpCode.replace(/\s+/g, '');
    if (!cleanOtp || cleanOtp.length < 6) {
      setError('Vui lòng nhập đủ mã OTP gồm 6 chữ số.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await authService.forgotPasswordVerifyOtp(userId, cleanOtp);
      if (res?.success && res.data?.resetToken) {
        setResetToken(res.data.resetToken);
        setStep(3);
        setSuccessMsg('Xác thực OTP thành công! Vui lòng tạo mật khẩu mới.');
      } else {
        setError(res?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi xác thực mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  // BƯỚC 3: ĐẶT LẠI MẬT KHẨU MỚI
  const handleResetPassword = async (e) => {
    e?.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await authService.forgotPasswordReset(resetToken, newPassword, confirmPassword);
      if (res?.success) {
        setStep(4);
        setSuccessMsg(res.message);
        setTimeout(() => {
          if (onSuccessReset) {
            onSuccessReset(identifier, newPassword);
          }
          onClose();
        }, 2200);
      } else {
        setError(res?.message || 'Không thể đặt lại mật khẩu.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Khôi phục mật khẩu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col animate-dropdown-in">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#0b192e] to-[#1B4498] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white border border-white/20 shrink-0">
              <KeyRound size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold tracking-tight truncate">Khôi phục mật khẩu</h3>
              <p className="text-[11px] text-blue-200 truncate">Xác thực OTP qua Email cá nhân</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại khôi phục mật khẩu"
            className="w-10 h-10 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body Wrapper */}
        <div className="overflow-y-auto flex-1">
          {/* Step Indicator */}
          <div className="px-5 sm:px-6 pt-5 pb-2">
            <div className="flex items-center justify-between relative">
              <div className="absolute top-3.5 left-6 right-6 h-0.5 bg-slate-200 z-0" />
              
              {/* Step 1 indicator */}
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step >= 1
                      ? 'bg-[#1B4498] text-white ring-4 ring-blue-100'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  1
                </div>
                <span className="text-[10px] font-semibold text-slate-600 mt-1">Tài khoản</span>
              </div>

              {/* Step 2 indicator */}
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step >= 2
                      ? 'bg-[#1B4498] text-white ring-4 ring-blue-100'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  2
                </div>
                <span className="text-[10px] font-semibold text-slate-600 mt-1">Mã OTP</span>
              </div>

              {/* Step 3 indicator */}
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step >= 3
                      ? 'bg-[#1B4498] text-white ring-4 ring-blue-100'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  3
                </div>
                <span className="text-[10px] font-semibold text-slate-600 mt-1">Mật khẩu mới</span>
              </div>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-5 sm:p-6">
            {/* Error Alert */}
            {error && (
              <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs mb-4 animate-fade-in">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                <div className="leading-relaxed">{error}</div>
              </div>
            )}

            {/* BƯỚC 1: NHẬP ĐỊNH DANH TÀI KHOẢN */}
            {step === 1 && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="text-center mb-2">
                  <p className="text-xs text-slate-600">
                    Nhập mã tài khoản, mã SV, mã GV hoặc email của bạn để hệ thống gửi mã xác thực OTP về hòm thư cá nhân.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tài khoản / Email / Mã SV / Mã GV
                  </label>
                  <div className="relative rounded-xl">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User size={16} />
                    </div>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="VD: sv01, gv01 hoặc email@..."
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                    />
                  </div>
                </div>

                <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-100 text-[11px] text-blue-900 leading-relaxed">
                  ℹ️ <strong>Áp dụng cho:</strong> Sinh viên, Giảng viên, Quản lý Khoa đã được đăng ký email cá nhân trên hệ thống SmartEdu.
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang tìm kiếm &amp; gửi OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>Gửi mã OTP về Email</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* BƯỚC 2: NHẬP MÃ OTP 6 CHỮ SỐ */}
            {step === 2 && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="text-center mb-1">
                  <div className="inline-flex p-2.5 rounded-full bg-blue-50 text-[#1B4498] mb-2">
                    <Mail size={22} />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-800">
                    Kiểm tra hộp thư cá nhân
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 break-all">
                    Mã OTP 6 số đã được gửi tới: <strong className="text-[#1B4498] font-semibold">{maskedEmail}</strong>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    (Mã xác thực có hiệu lực trong vòng 15 phút)
                  </p>
                </div>

                <div>
                  <label className="block text-center text-xs font-semibold text-slate-700 mb-2">
                    Nhập mã xác thực OTP (6 chữ số)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="••••••"
                    className="w-full min-h-[52px] text-center py-3 px-3 bg-slate-50 border-2 border-blue-200 rounded-2xl text-xl sm:text-2xl font-extrabold tracking-[6px] sm:tracking-[10px] text-[#0b192e] placeholder-slate-300 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center min-h-[40px] gap-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <ArrowLeft size={13} />
                    <span>Đổi tài khoản</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || loading}
                    className="min-h-[40px] text-[#1B4498] font-semibold hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {resendCooldown > 0 ? `Gửi lại sau (${resendCooldown}s)` : 'Gửi lại mã OTP'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading || otpCode.length < 6}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang kiểm tra mã...</span>
                    </>
                  ) : (
                    <>
                      <span>Xác nhận mã OTP</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* BƯỚC 3: THIẾT LẬP MẬT KHẨU MỚI */}
            {step === 3 && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="text-center mb-2">
                  <p className="text-xs text-slate-600">
                    Xác minh thành công! Vui lòng nhập mật khẩu mới cho tài khoản của bạn.
                  </p>
                </div>

                {/* Mật khẩu mới */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mật khẩu mới (Tối thiểu 6 ký tự)
                  </label>
                  <div className="relative rounded-xl">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock size={15} />
                    </div>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nhập mật khẩu mới"
                      className="w-full min-h-[44px] pl-10 pr-12 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                    />
                    <button
                      type="button"
                      aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute inset-y-0 right-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Xác nhận mật khẩu mới */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Xác nhận lại mật khẩu mới
                  </label>
                  <div className="relative rounded-xl">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock size={15} />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="w-full min-h-[44px] pl-10 pr-12 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang cập nhật mật khẩu...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Đặt lại mật khẩu &amp; Hoàn tất</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* BƯỚC 4: THÀNH CÔNG */}
            {step === 4 && (
              <div className="text-center py-6 animate-fade-in">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center mb-3">
                  <CheckCircle2 size={36} />
                </div>
                <h4 className="text-base font-bold text-slate-800">Đặt lại mật khẩu thành công!</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Mật khẩu mới của bạn đã được cập nhật thành công. Đang chuyển hướng về màn hình đăng nhập...
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

