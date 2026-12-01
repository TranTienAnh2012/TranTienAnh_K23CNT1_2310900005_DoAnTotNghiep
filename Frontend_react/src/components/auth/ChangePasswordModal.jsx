import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  Mail,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';
import { authService } from '../../services/authService';

export default function ChangePasswordModal({ isOpen, onClose }) {
  const [step, setStep] = useState(1); // 1 = Enter Current Password, 2 = Enter OTP & New Password, 3 = Success
  const [currentPassword, setCurrentPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setCurrentPassword('');
      setOtpCode('');
      setNewPassword('');
      setConfirmPassword('');
      setMaskedEmail('');
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // BƯỚC 1: XÁC MINH MẬT KHẨU CŨ & GỬI OTP VỀ EMAIL
  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    if (!currentPassword) {
      setError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await authService.changePasswordSendOtp(currentPassword);
      if (res?.success) {
        setMaskedEmail(res.data?.maskedEmail || '');
        setStep(2);
        setResendCooldown(60);
        setSuccessMsg(res.message);
      } else {
        setError(res?.message || 'Không thể gửi mã xác thực OTP.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi khi gửi mã xác thực.');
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
      const res = await authService.changePasswordSendOtp(currentPassword);
      if (res?.success) {
        setResendCooldown(60);
        setSuccessMsg('Mã OTP mới đã được gửi lại vào email cá nhân của bạn!');
      } else {
        setError(res?.message || 'Không thể gửi lại mã OTP.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi gửi lại mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  // BƯỚC 2: XÁC THỰC OTP VÀ ĐỔI MẬT KHẨU MỚI
  const handleVerifyAndUpdate = async (e) => {
    e?.preventDefault();
    const cleanOtp = otpCode.replace(/\s+/g, '');
    if (!cleanOtp || cleanOtp.length < 6) {
      setError('Vui lòng nhập đủ mã OTP gồm 6 chữ số.');
      return;
    }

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
      const res = await authService.changePasswordVerifyAndUpdate(cleanOtp, newPassword, confirmPassword);
      if (res?.success) {
        setStep(3);
        setSuccessMsg(res.message);
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setError(res?.message || 'Không thể đổi mật khẩu.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Lỗi khi đổi mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-slate-800 flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#0b2356] to-[#1B4498] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white border border-white/20 shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold tracking-tight truncate">Đổi mật khẩu tài khoản</h3>
              <p className="text-[11px] text-blue-200 truncate">Xác thực an toàn hai lớp qua Email</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {/* Error Alert */}
          {error && (
            <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs mb-4 animate-fade-in">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600" />
              <div className="leading-relaxed">{error}</div>
            </div>
          )}

          {/* BƯỚC 1: XÁC MINH MẬT KHẨU CŨ & GỬI OTP */}
          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="text-center mb-2">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Để đảm bảo an toàn cho tài khoản, vui lòng xác nhận mật khẩu hiện tại. Hệ thống sẽ gửi mã OTP 6 số về email cá nhân của bạn.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mật khẩu hiện tại
                </label>
                <div className="relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock size={15} />
                  </div>
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Nhập mật khẩu hiện tại của bạn"
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-[#144893] hover:bg-[#0f3773] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
              >
                {loading ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Đang xác minh &amp; gửi mã OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Gửi mã OTP xác thực qua Email</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          )}

          {/* BƯỚC 2: NHẬP OTP & ĐẶT MẬT KHẨU MỚI */}
          {step === 2 && (
            <form onSubmit={handleVerifyAndUpdate} className="space-y-4">
              <div className="text-center mb-1">
                <div className="inline-flex p-2.5 rounded-full bg-blue-50 text-[#144893] mb-2">
                  <Mail size={22} />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-800">
                  Mã xác thực đã được gửi!
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  Email cá nhân nhận mã: <strong className="text-[#144893]">{maskedEmail}</strong>
                </p>
              </div>

              {/* Ô nhập OTP */}
              <div>
                <label className="block text-center text-xs font-semibold text-slate-700 mb-1.5">
                  Nhập mã OTP 6 số (Hiệu lực 15 phút)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="••••••"
                  className="w-full text-center py-2.5 bg-slate-50 border-2 border-blue-200 rounded-2xl text-xl font-extrabold tracking-[8px] text-[#0f3168] placeholder-slate-300 focus:outline-none focus:border-[#144893] focus:ring-2 focus:ring-[#144893]/15 transition"
                />
                <div className="text-right mt-1">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || loading}
                    className="text-[11px] text-[#144893] font-semibold hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {resendCooldown > 0 ? `Gửi lại mã sau (${resendCooldown}s)` : 'Gửi lại mã OTP'}
                  </button>
                </div>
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
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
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
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold transition cursor-pointer flex items-center gap-1"
                >
                  <ArrowLeft size={13} />
                  <span>Quay lại</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang cập nhật...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Đổi mật khẩu ngay</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* BƯỚC 3: THÀNH CÔNG */}
          {step === 3 && (
            <div className="text-center py-6 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center mb-3">
                <CheckCircle2 size={36} />
              </div>
              <h4 className="text-base font-bold text-slate-800">Đổi mật khẩu thành công!</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Mật khẩu tài khoản của bạn đã được cập nhật thành công. Vui lòng ghi nhớ mật khẩu mới cho các lần đăng nhập tiếp theo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

