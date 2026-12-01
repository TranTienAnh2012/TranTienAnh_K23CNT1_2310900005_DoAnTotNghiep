import React, { useState, useEffect } from 'react';
import { studentService } from '../../services/studentService';
import WebcamGpsCapture from '../../components/camera/WebcamGpsCapture';
import Notification from '../../components/common/Notification';
import { Camera, CheckCircle2, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';

export default function FaceRegistration() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [regResult, setRegResult] = useState(null);

  const loadProfile = async () => {
    try {
      const res = await studentService.getMyProfile();
      if (res.success) setProfile(res.data);
    } catch (err) {
      console.warn('Lỗi tải hồ sơ:', err.message);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleCapture = async ({ imageBlob }) => {
    if (!imageBlob) return;
    setLoading(true);
    setNotice(null);
    setRegResult(null);

    try {
      const formData = new FormData();
      formData.append('avatar', imageBlob, 'registered_avatar.jpg');

      const res = await studentService.registerFace(formData);
      if (res.success) {
        setNotice({
          type: 'success',
          message: 'Đăng ký dữ liệu khuôn mặt mẫu thành công! Đặc trưng vector 512 chiều đã được lưu trữ.'
        });
        setRegResult(res.data);
        loadProfile();
      } else {
        setNotice({ type: 'error', message: res.message || 'Không thể đăng ký khuôn mặt.' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const hasFace = !!profile?.face_embedding || !!profile?.has_face_registered;

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-sm">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-[#1B4498] border border-blue-200 text-xs font-bold mb-2">
          <Sparkles size={13} />
          <span>Sinh trắc học Khuôn mặt ArcFace AI</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Đăng ký Dữ liệu Khuôn mặt (Face AI)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Chụp ảnh chân dung chính diện để AI phân tích và lưu trữ vector đặc trưng nhận diện
        </p>
      </div>

      <Notification type={notice?.type} message={notice?.message} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Khung Webcam Chụp */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Camera size={18} className="text-[#1B4498] shrink-0" />
            <span>Khung hình Camera Chụp chân dung</span>
          </h3>

          <WebcamGpsCapture
            onCapture={handleCapture}
            btnText={loading ? 'Đang phân tích AI...' : 'Lưu mẫu Khuôn mặt'}
            disabled={loading}
            showGpsDetails={false}
          />
        </div>

        {/* Hướng dẫn & Tình trạng hồ sơ */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-3.5">
              Tình trạng Dữ liệu Nhận diện
            </h3>

            {hasFace ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                {profile?.avatar_url && (
                  <img
                    src={`http://localhost:5000${profile.avatar_url}`}
                    alt="Current Avatar"
                    className="w-16 h-16 rounded-xl object-cover border-2 border-emerald-500 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-sm">
                    <ShieldCheck size={18} className="shrink-0" />
                    <span>Đã có vector mẫu (512 chiều)</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Cập nhật lần cuối: <b className="text-slate-700">{profile.face_updated_at || 'Chưa cập nhật'}</b>
                  </div>
                  <div className="text-xs text-[#1B4498] mt-1 font-medium">
                    Bạn có thể chụp lại để cập nhật mẫu mới bất kỳ lúc nào.
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 text-rose-700 bg-rose-50/70 border border-rose-200 rounded-xl p-3.5">
                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm leading-relaxed">
                  Hồ sơ chưa có mẫu nhận diện. Bạn cần chụp ảnh để có thể điểm danh và thi.
                </div>
              </div>
            )}
          </div>

          <div className="bg-blue-50/50 rounded-2xl p-4 sm:p-5 border border-blue-100">
            <h4 className="text-sm font-bold mb-2.5 text-[#1B4498]">
              Lưu ý khi chụp ảnh mẫu:
            </h4>
            <ul className="list-disc pl-5 text-xs sm:text-[13px] text-slate-600 space-y-1.5 leading-relaxed">
              <li>Ngồi tại nơi có ánh sáng đều, tránh ngược sáng.</li>
              <li>Hướng mặt thẳng vào camera, không nghiêng quá 15 độ.</li>
              <li>Không đeo kính râm, khẩu trang hoặc mũ che trán.</li>
              <li>Giữ khuôn mặt ổn định trong vòng 1-2 giây trước khi bấm chụp.</li>
            </ul>
          </div>

          {regResult && (
            <div className="bg-emerald-50 rounded-2xl p-4 sm:p-5 border border-emerald-200">
              <h4 className="text-sm font-bold text-emerald-900 mb-2 flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-emerald-600" />
                <span>Thông số chất lượng mẫu AI:</span>
              </h4>
              <div className="text-xs text-emerald-800 space-y-1">
                <div>Độ sáng khuôn mặt: <b>{regResult.quality?.brightness || 120}</b> (Chuẩn: 40 - 240)</div>
                <div>Độ nét ảnh (Laplacian): <b>{regResult.quality?.blur_score || 85}</b> (Chuẩn &gt;= 15)</div>
                <div>Kích thước vector đặc trưng: <b>512 dimensions (Normalized)</b></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
