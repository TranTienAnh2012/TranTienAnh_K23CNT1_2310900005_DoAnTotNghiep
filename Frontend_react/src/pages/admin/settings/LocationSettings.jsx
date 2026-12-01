import React, { useState, useEffect } from 'react';
import { adminService } from '../../../services/adminService';
import {
  MapPin,
  Navigation,
  Save,
  RotateCcw,
  Building2,
  Sliders,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Info,
  Loader2,
  Sparkles,
  Compass,
  Radio
} from 'lucide-react';

export default function LocationSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    campusName: 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
    address: 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
    latitude: 21.028511,
    longitude: 105.854444,
    allowedRadius: 150,
    note: 'Khuôn viên toàn bộ giảng đường, phòng máy thực hành và khu vực thi'
  });

  // Tải cấu hình hiện tại từ backend
  const fetchLocationSettings = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await adminService.getLocationSettings();
      if (res?.data?.success && res.data.data) {
        const d = res.data.data;
        setForm({
          campusName: d.campusName || 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
          address: d.address || 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
          latitude: parseFloat(d.campusLat ?? d.latitude ?? 21.028511),
          longitude: parseFloat(d.campusLng ?? d.longitude ?? 105.854444),
          allowedRadius: parseFloat(d.allowedRadius ?? 150),
          note: d.note || ''
        });
      }
    } catch (err) {
      console.warn('Lỗi tải cấu hình vị trí:', err.message);
      setErrorMsg('Không thể tải cấu hình từ máy chủ: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocationSettings();
  }, []);

  // Lấy vị trí GPS hiện tại của Admin
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Trình duyệt của bạn không hỗ trợ Geolocation.');
      return;
    }
    setLocating(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: parseFloat(pos.coords.latitude.toFixed(6)),
          longitude: parseFloat(pos.coords.longitude.toFixed(6))
        }));
        setLocating(false);
        setSuccessMsg(`Đã lấy tọa độ vị trí hiện tại của bạn thành công (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`);
        setTimeout(() => setSuccessMsg(''), 4000);
      },
      (err) => {
        setLocating(false);
        setErrorMsg('Không thể lấy vị trí hiện tại: ' + (err.message || 'Bị từ chối quyền truy cập vị trí.'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Áp dụng Preset mẫu
  const handleApplyPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      campusName: preset.campusName,
      address: preset.address,
      latitude: preset.latitude,
      longitude: preset.longitude,
      allowedRadius: preset.allowedRadius,
      note: preset.note
    }));
    setSuccessMsg(`Đã áp dụng mẫu: "${preset.campusName}"`);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  // Copy tọa độ
  const handleCopyCoords = () => {
    navigator.clipboard.writeText(`${form.latitude}, ${form.longitude}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Lưu cấu hình
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await adminService.updateLocationSettings({
        campusName: form.campusName,
        address: form.address,
        latitude: form.latitude,
        longitude: form.longitude,
        allowedRadius: form.allowedRadius,
        note: form.note
      });

      if (res?.data?.success) {
        setSuccessMsg(res.data.message || 'Cập nhật vị trí giảng đường thành công!');
        fetchLocationSettings();
      } else {
        throw new Error(res?.data?.message || 'Không thể lưu cài đặt.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu cấu hình vị trí.');
    } finally {
      setSaving(false);
    }
  };

  const presets = [
    {
      campusName: 'Trường Đại học Nguyễn Trãi (Cơ sở chính)',
      address: 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
      latitude: 21.028511,
      longitude: 105.854444,
      allowedRadius: 150,
      note: 'Khuôn viên chính áp dụng cho toàn bộ giảng đường và phòng thi'
    },
    {
      campusName: 'Khu Công Nghệ Cao / Trung Tâm Thực Hành',
      address: 'Khu Công Nghệ Cao Hòa Lạc, Thạch Thất, TP. Hà Nội',
      latitude: 21.012500,
      longitude: 105.528400,
      allowedRadius: 250,
      note: 'Áp dụng cho các đợt thực tập đồ án và kiến tập doanh nghiệp'
    },
    {
      campusName: 'Hội Trường Lớn & Sân Vận Động',
      address: 'Khu phức hợp thể thao & sự kiện sinh viên',
      latitude: 21.029100,
      longitude: 105.855200,
      allowedRadius: 100,
      note: 'Áp dụng cho các sự kiện khai giảng, bế giảng và đại hội sinh viên'
    }
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        <span className="text-sm font-medium">Đang tải cấu hình vị trí GPS...</span>
      </div>
    );
  }

  // URL nhúng OpenStreetMap
  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${form.longitude - 0.0035}%2C${form.latitude - 0.0025}%2C${form.longitude + 0.0035}%2C${form.latitude + 0.0025}&layer=mapnik&marker=${form.latitude}%2C${form.longitude}`;
  const googleMapsUrl = `https://www.google.com/maps?q=${form.latitude},${form.longitude}`;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* ── TOP HEADER (Clean White Minimalist) ────────────────────── */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-sm shrink-0">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Cấu Hình Vị Trí GPS Giảng Đường & Geofence Điểm Danh
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                ADMIN CONTROL
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Thiết lập tọa độ địa lý khuôn viên trường và bán kính cho phép sinh viên thực hiện điểm danh Face AI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchLocationSettings}
            className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold shadow-sm"
            title="Tải lại dữ liệu từ máy chủ"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Tải Lại</span>
          </button>
        </div>
      </div>

      {/* Thông báo Thành công / Thất bại */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2.5 animate-fade-in shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 animate-fade-in shadow-sm">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── NỘI DUNG CHÍNH (FORM + BẢN ĐỒ PREVIEW) ────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CỘT TRÁI: FORM CẤU HÌNH VỊ TRÍ */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <form onSubmit={handleSave} className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-600" />
                Thông số Tọa độ & Phạm vi Bán kính
              </h2>
              <span className="text-[11px] font-bold text-slate-400">
                Đồng bộ tức thì toàn hệ thống
              </span>
            </div>

            {/* Tên cơ sở / Giảng đường */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                Tên khuôn viên / Giảng đường:
              </label>
              <input
                type="text"
                value={form.campusName}
                onChange={(e) => setForm({ ...form, campusName: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Ví dụ: Trường Đại học Nguyễn Trãi - Cơ sở chính"
              />
            </div>

            {/* Địa chỉ thực tế */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Địa chỉ chi tiết:
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Ví dụ: Số 28A Lê Trọng Tấn, Hà Đông, Hà Nội"
              />
            </div>

            {/* Tọa độ Vĩ độ & Kinh độ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Vĩ độ (Latitude):
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">[-90° đến +90°]</span>
                </div>
                <input
                  type="number"
                  step="0.000001"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: parseFloat(e.target.value) || 0 })}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-mono font-bold text-emerald-700 bg-slate-50/50 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="21.028511"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Kinh độ (Longitude):
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">[-180° đến +180°]</span>
                </div>
                <input
                  type="number"
                  step="0.000001"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: parseFloat(e.target.value) || 0 })}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-mono font-bold text-emerald-700 bg-slate-50/50 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="105.854444"
                />
              </div>
            </div>

            {/* Nút Lấy Vị trí GPS hiện tại */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={locating}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
                title="Sử dụng cảm biến GPS của thiết bị hiện tại để tự động điền tọa độ"
              >
                {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5 text-sky-600" />}
                <span>{locating ? 'Đang định vị GPS...' : 'Lấy Tọa Độ Hiện Tại Của Tôi'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCoords}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                title="Sao chép cặp tọa độ"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã chép' : 'Chép tọa độ'}</span>
              </button>
            </div>

            {/* Bán kính cho phép điểm danh */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-indigo-500" />
                  Bán kính Geofence hợp lệ (Radius):
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-black text-indigo-600 font-mono">
                    {form.allowedRadius}
                  </span>
                  <span className="text-xs font-bold text-slate-500">mét</span>
                </div>
              </div>

              <input
                type="range"
                min="20"
                max="1000"
                step="10"
                value={form.allowedRadius}
                onChange={(e) => setForm({ ...form, allowedRadius: parseInt(e.target.value, 10) || 50 })}
                className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-100 rounded-lg"
              />

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400 font-bold">
                <span>20m (Phòng học cụ thể)</span>
                <span>150m (Khuôn viên chuẩn)</span>
                <span>500m (Toàn trường)</span>
                <span>1000m (Mở rộng)</span>
              </div>
            </div>

            {/* Ghi chú */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Ghi chú chính sách:
              </label>
              <textarea
                rows="2"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-base sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Ghi chú về việc điều chỉnh vị trí..."
              />
            </div>

            {/* Action Submit */}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? 'Đang lưu cấu hình...' : 'Lưu Thay Đổi Vị Trí'}</span>
              </button>
            </div>
          </form>

          {/* Hộp Chọn Nhanh Mẫu Vị Trí (Presets) */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Chọn Nhanh Mẫu Khuôn Viên / Giảng Đường:
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {presets.map((p, idx) => (
                <div
                  key={idx}
                  onClick={() => handleApplyPreset(p)}
                  className="p-3 rounded-2xl border border-slate-200 hover:border-emerald-400 bg-slate-50 hover:bg-emerald-50/50 transition-all cursor-pointer flex flex-col justify-between gap-2 group"
                >
                  <div className="space-y-1">
                    <strong className="text-xs text-slate-800 group-hover:text-emerald-700 block font-bold leading-tight">
                      {p.campusName}
                    </strong>
                    <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed">
                      {p.address}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px]">
                    <span className="font-mono text-emerald-600 font-bold">{p.allowedRadius}m</span>
                    <span className="text-slate-400 group-hover:text-emerald-600 font-semibold">Chọn mẫu ➔</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: BẢN ĐỒ TRỰC QUAN & THÔNG TIN ĐỐI CHIẾU */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Card Bản đồ tương tác */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-sky-600" />
                Bản đồ Vệ tinh & Tọa độ Marker
              </h3>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1"
              >
                <span>Xem Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Iframe OpenStreetMap nhúng trực tiếp */}
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100">
              <iframe
                title="Bản đồ giảng đường"
                width="100%"
                height="100%"
                frameBorder="0"
                scrolling="no"
                marginHeight="0"
                marginWidth="0"
                src={mapEmbedUrl}
                className="w-full h-full"
              />
              <div className="absolute bottom-2 left-2 bg-slate-900/85 backdrop-blur-sm text-white px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Marker: {form.latitude.toFixed(4)}, {form.longitude.toFixed(4)}</span>
              </div>
            </div>

            {/* Chi tiết Geofence */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500">Khuôn viên:</span>
                <span className="font-bold text-slate-800 text-right">{form.campusName}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500">Tọa độ tâm:</span>
                <span className="font-mono font-bold text-emerald-700">
                  {form.latitude}, {form.longitude}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500">Bán kính quét hợp lệ:</span>
                <span className="font-bold text-indigo-700 font-mono">
                  &lt;= {form.allowedRadius} mét
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500">Diện tích bao phủ:</span>
                <span className="font-bold text-slate-700 font-mono">
                  ~{(Math.PI * Math.pow(form.allowedRadius, 2) / 10000).toFixed(2)} hecta
                </span>
              </div>
            </div>
          </div>

          {/* Card Hướng Dẫn & Lưu Ý Quản Trị (Clean White Minimalist) */}
          <div className="bg-white text-slate-700 rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold tracking-wider uppercase text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/70">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <span>Nguyên Lý Hoạt Động Của Geofence</span>
            </h3>
            <ul className="text-xs text-slate-600 space-y-2.5 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">1.</span>
                <span>Khi sinh viên mở màn hình điểm danh, thiết bị sẽ tự động gửi tọa độ GPS thực tế.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">2.</span>
                <span>Hệ thống dùng công thức <strong className="text-slate-800">Haversine</strong> để so khớp với tọa độ tâm trên bản đồ bạn đã lưu.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">3.</span>
                <span>Nếu sinh viên đứng ngoài bán kính ({form.allowedRadius}m), hệ thống <strong className="text-slate-800">khóa hoàn toàn</strong> Face AI và từ chối ghi nhận.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">4.</span>
                <span>Khi bạn nhấn <strong className="text-slate-800">"Lưu Thay Đổi Vị Trí"</strong>, toàn bộ các buổi học và ca thi đang diễn ra sẽ tự động áp dụng ngay lập tức mà không cần khởi động lại server.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
