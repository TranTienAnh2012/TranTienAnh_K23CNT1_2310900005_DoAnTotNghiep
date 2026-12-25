import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  Radio,
  Plus,
  Pencil,
  Trash2,
  X
} from 'lucide-react';

const EMPTY_LOCATION_MODAL = {
  id: null,
  campusName: '',
  address: '',
  latitude: 21.028511,
  longitude: 105.854444,
  allowedRadius: 150,
  note: '',
  activate: true
};

export default function LocationSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [autoSaveOnLocate, setAutoSaveOnLocate] = useState(true);
  const [copied, setCopied] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMeta, setSavedMeta] = useState({ updatedAt: null, source: 'database', activeLocationId: null });

  // Danh sách nhiều địa điểm GPS đã lưu trong MySQL (dia_diem_gps)
  const [savedLocations, setSavedLocations] = useState([]);
  const [activatingId, setActivatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Modal Thêm / Sửa địa điểm
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);
  const [modalLocating, setModalLocating] = useState(false);
  const [resolvingMainAddress, setResolvingMainAddress] = useState(false);
  const [resolvingModalAddress, setResolvingModalAddress] = useState(false);
  const mainGeoTimerRef = useRef(null);
  const modalGeoTimerRef = useRef(null);
  const [modalForm, setModalForm] = useState(EMPTY_LOCATION_MODAL);

  // Tự động tra cứu địa chỉ chi tiết tiếng Việt từ tọa độ (lat, lng)
  const fetchAddressByCoords = async (lat, lng, target = 'modal') => {
    const numLat = parseFloat(lat);
    const numLng = parseFloat(lng);
    if (isNaN(numLat) || isNaN(numLng) || numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) {
      return '';
    }
    if (target === 'main') setResolvingMainAddress(true);
    else setResolvingModalAddress(true);

    try {
      const res = await adminService.reverseGeocodeLocation(numLat, numLng);
      const payload = res?.success !== undefined ? res : res?.data;
      const addr = payload?.data?.address || '';
      if (addr) {
        if (target === 'main') {
          setForm((prev) => ({ ...prev, address: addr }));
        } else {
          setModalForm((prev) => ({ ...prev, address: addr }));
        }
      }
      return addr;
    } catch {
      return '';
    } finally {
      if (target === 'main') setResolvingMainAddress(false);
      else setResolvingModalAddress(false);
    }
  };

  const scheduleReverseGeocode = (lat, lng, target) => {
    const ref = target === 'main' ? mainGeoTimerRef : modalGeoTimerRef;
    if (ref.current) clearTimeout(ref.current);
    const numLat = parseFloat(lat);
    const numLng = parseFloat(lng);
    if (isNaN(numLat) || isNaN(numLng) || (numLat === 0 && numLng === 0)) return;
    ref.current = setTimeout(() => {
      fetchAddressByCoords(numLat, numLng, target);
    }, 650);
  };

  useEffect(() => {
    return () => {
      if (mainGeoTimerRef.current) clearTimeout(mainGeoTimerRef.current);
      if (modalGeoTimerRef.current) clearTimeout(modalGeoTimerRef.current);
    };
  }, []);

  const [form, setForm] = useState({
    campusName: 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
    address: 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
    latitude: 21.028511,
    longitude: 105.854444,
    allowedRadius: 150,
    note: 'Khuôn viên toàn bộ giảng đường, phòng máy thực hành và khu vực thi'
  });

  const applyServerLocation = (d, locationsList = null) => {
    if (d) {
      setForm({
        campusName: d.campusName || 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
        address: d.address || 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
        latitude: parseFloat(d.campusLat ?? d.latitude ?? 21.028511),
        longitude: parseFloat(d.campusLng ?? d.longitude ?? 105.854444),
        allowedRadius: parseFloat(d.allowedRadius ?? 150),
        note: d.note ?? ''
      });
      setSavedMeta((prev) => ({
        updatedAt: d.updatedAt || prev.updatedAt || null,
        source: d.source || 'database',
        activeLocationId: d.activeLocationId ?? d.id ?? prev.activeLocationId
      }));
    }
    if (Array.isArray(locationsList)) {
      setSavedLocations(locationsList);
      const activeLoc = locationsList.find((l) => l.isActive);
      if (activeLoc) {
        setSavedMeta((prev) => ({ ...prev, activeLocationId: activeLoc.id }));
      }
    }
  };

  // Tải cấu hình hiện tại & danh sách địa điểm từ backend (MySQL)
  const fetchLocationSettings = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await adminService.getLocationSettings();
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success && payload?.data) {
        applyServerLocation(payload.data, payload.locations);
      } else {
        throw new Error(payload?.message || 'Không đọc được dữ liệu cấu hình vị trí từ máy chủ.');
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

  // Hàm gọi API lưu cấu hình vào MySQL (dùng chung cho Lưu thủ công & Tự động lưu sau định vị)
  const persistLocationToDb = async (nextForm, customSuccessMsg = '') => {
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await adminService.updateLocationSettings({
        campusName: nextForm.campusName,
        address: nextForm.address,
        latitude: nextForm.latitude,
        longitude: nextForm.longitude,
        allowedRadius: nextForm.allowedRadius,
        note: nextForm.note,
        activeLocationId: savedMeta.activeLocationId
      });
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        applyServerLocation(payload.data, payload.locations);
        setSuccessMsg(customSuccessMsg || payload.message || 'Đã lưu vị trí giảng đường vào cơ sở dữ liệu!');
        return true;
      }
      throw new Error(payload?.message || 'Không thể lưu cài đặt.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu cấu hình vị trí.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Lấy vị trí GPS hiện tại của Admin (có tùy chọn tự động lưu ngay vào DB)
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Trình duyệt của bạn không hỗ trợ Geolocation.');
      return;
    }
    setLocating(true);
    setErrorMsg('');
    setSuccessMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = parseFloat(pos.coords.latitude.toFixed(6));
        const nextLng = parseFloat(pos.coords.longitude.toFixed(6));
        setForm((prev) => ({ ...prev, latitude: nextLat, longitude: nextLng }));
        const resolvedAddr = await fetchAddressByCoords(nextLat, nextLng, 'main');
        const nextForm = {
          ...form,
          latitude: nextLat,
          longitude: nextLng,
          address: resolvedAddr || form.address
        };
        setForm(nextForm);
        setLocating(false);

        if (autoSaveOnLocate) {
          await persistLocationToDb(
            nextForm,
            `Đã định vị & TỰ ĐỘNG LƯU tọa độ mới (${nextLat}, ${nextLng})${resolvedAddr ? ` — ${resolvedAddr}` : ''} vào CSDL!`
          );
        } else {
          setSuccessMsg(
            `Đã lấy tọa độ hiện tại (${nextLat}, ${nextLng})${resolvedAddr ? ` — ${resolvedAddr}` : ''}. Nhấn "Lưu Thay Đổi Vị Trí" để lưu vào CSDL.`
          );
          setTimeout(() => setSuccessMsg(''), 5000);
        }
      },
      (err) => {
        setLocating(false);
        setErrorMsg('Không thể lấy vị trí hiện tại: ' + (err.message || 'Bị từ chối quyền truy cập vị trí.'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Chuyển sang áp dụng ngay 1 địa điểm đã lưu trong MySQL (1-click)
  const handleActivateLocation = async (loc) => {
    if (activatingId || loc.isActive) return;
    setActivatingId(loc.id);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await adminService.activateSavedLocation(loc.id);
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        applyServerLocation(payload.data, payload.locations);
        setSuccessMsg(payload.message || `Đã chuyển sang áp dụng địa điểm "${loc.campusName}"!`);
      } else {
        throw new Error(payload?.message || 'Không thể chuyển địa điểm.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi áp dụng địa điểm GPS.');
    } finally {
      setActivatingId(null);
    }
  };

  // Mở modal thêm địa điểm mới (có thể lấy sẵn tọa độ từ form chính)
  const openCreateLocationModal = (fromCurrentForm = false) => {
    setErrorMsg('');
    const nextLat = form.latitude;
    const nextLng = form.longitude;
    const initialAddr = fromCurrentForm ? (form.address || '') : '';
    setModalForm(
      fromCurrentForm
        ? {
            id: null,
            campusName: form.campusName ? `${form.campusName} (Mới)` : '',
            address: initialAddr,
            latitude: nextLat,
            longitude: nextLng,
            allowedRadius: form.allowedRadius,
            note: form.note || '',
            activate: true
          }
        : {
            ...EMPTY_LOCATION_MODAL,
            latitude: nextLat,
            longitude: nextLng
          }
    );
    setLocationModalOpen(true);
    if (!initialAddr.trim()) {
      fetchAddressByCoords(nextLat, nextLng, 'modal');
    }
  };

  // Mở modal sửa một địa điểm đã lưu
  const openEditLocationModal = (loc) => {
    setErrorMsg('');
    const lat = parseFloat(loc.campusLat ?? loc.latitude ?? 21.028511);
    const lng = parseFloat(loc.campusLng ?? loc.longitude ?? 105.854444);
    const existingAddress = loc.address || '';
    setModalForm({
      id: loc.id,
      campusName: loc.campusName || '',
      address: existingAddress,
      latitude: lat,
      longitude: lng,
      allowedRadius: parseFloat(loc.allowedRadius ?? 150),
      note: loc.note || '',
      activate: Boolean(loc.isActive)
    });
    setLocationModalOpen(true);
    if (!existingAddress.trim()) {
      fetchAddressByCoords(lat, lng, 'modal');
    }
  };

  // Định vị GPS ngay trong Modal Thêm/Sửa địa điểm (tự động convert sang Địa chỉ chi tiết)
  const handleLocateForModal = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Trình duyệt không hỗ trợ Geolocation.');
      return;
    }
    setModalLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = parseFloat(pos.coords.latitude.toFixed(6));
        const nextLng = parseFloat(pos.coords.longitude.toFixed(6));
        setModalForm((prev) => ({
          ...prev,
          latitude: nextLat,
          longitude: nextLng
        }));
        setModalLocating(false);
        await fetchAddressByCoords(nextLat, nextLng, 'modal');
      },
      (err) => {
        setModalLocating(false);
        setErrorMsg('Không thể lấy GPS: ' + (err.message || 'Bị từ chối quyền vị trí.'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Submit tạo mới / cập nhật địa điểm từ Modal
  const handleSaveLocationModal = async (e) => {
    e.preventDefault();
    if (!modalForm.campusName.trim()) {
      setErrorMsg('Vui lòng nhập tên khuôn viên / địa điểm GPS.');
      return;
    }
    setModalSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const body = {
        campusName: modalForm.campusName.trim(),
        address: modalForm.address.trim(),
        latitude: parseFloat(modalForm.latitude),
        longitude: parseFloat(modalForm.longitude),
        allowedRadius: parseFloat(modalForm.allowedRadius),
        note: modalForm.note,
        activate: Boolean(modalForm.activate)
      };

      const res = modalForm.id
        ? await adminService.updateSavedLocation(modalForm.id, body)
        : await adminService.createSavedLocation(body);

      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        if (payload.data?.isActive || body.activate) {
          applyServerLocation(payload.data, payload.locations);
        } else if (Array.isArray(payload.locations)) {
          setSavedLocations(payload.locations);
        }
        setSuccessMsg(payload.message || 'Lưu địa điểm GPS thành công!');
        setLocationModalOpen(false);
      } else {
        throw new Error(payload?.message || 'Không thể lưu địa điểm.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu địa điểm GPS.');
    } finally {
      setModalSaving(false);
    }
  };

  // Xóa một địa điểm đã lưu
  const handleDeleteLocation = async (loc) => {
    if (savedLocations.length <= 1) {
      setErrorMsg('Hệ thống cần giữ lại ít nhất 1 địa điểm GPS.');
      return;
    }
    if (!window.confirm(`Xóa địa điểm "${loc.campusName}" khỏi danh sách?`)) return;

    setDeletingId(loc.id);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await adminService.deleteSavedLocation(loc.id);
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        if (payload.data?.activeLocation) {
          applyServerLocation(payload.data.activeLocation, payload.locations);
        } else if (Array.isArray(payload.locations)) {
          setSavedLocations(payload.locations);
        }
        setSuccessMsg(payload.message || `Đã xóa địa điểm "${loc.campusName}"!`);
      } else {
        throw new Error(payload?.message || 'Không thể xóa địa điểm.');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi xóa địa điểm GPS.');
    } finally {
      setDeletingId(null);
    }
  };

  // Copy tọa độ
  const handleCopyCoords = () => {
    navigator.clipboard.writeText(`${form.latitude}, ${form.longitude}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Lưu cấu hình thủ công (cập nhật địa điểm đang áp dụng)
  const handleSave = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    await persistLocationToDb(form);
  };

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

            {/* Địa chỉ thực tế (tự động convert theo tọa độ) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  Địa chỉ chi tiết:
                </label>
                <button
                  type="button"
                  disabled={resolvingMainAddress}
                  onClick={() => fetchAddressByCoords(form.latitude, form.longitude, 'main')}
                  className="text-[11px] font-bold text-[#1B4498] hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {resolvingMainAddress ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Đang tra địa chỉ...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      <span>Tự điền từ tọa độ</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Tự động điền từ tọa độ GPS hoặc nhập thủ công..."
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
                  onChange={(e) => {
                    const nextLat = parseFloat(e.target.value) || 0;
                    setForm((prev) => ({ ...prev, latitude: nextLat }));
                    scheduleReverseGeocode(nextLat, form.longitude, 'main');
                  }}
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
                  onChange={(e) => {
                    const nextLng = parseFloat(e.target.value) || 0;
                    setForm((prev) => ({ ...prev, longitude: nextLng }));
                    scheduleReverseGeocode(form.latitude, nextLng, 'main');
                  }}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-mono font-bold text-emerald-700 bg-slate-50/50 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="105.854444"
                />
              </div>
            </div>

            {/* Nút Lấy Vị trí GPS hiện tại + Tùy chọn Tự động lưu */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGetCurrentLocation}
                  disabled={locating || saving}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  title="Sử dụng cảm biến GPS của thiết bị hiện tại để tự động điền và lưu tọa độ"
                >
                  {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5 text-sky-600" />}
                  <span>
                    {locating
                      ? 'Đang định vị GPS...'
                      : autoSaveOnLocate
                        ? 'Định Vị & Tự Động Lưu Ngay'
                        : 'Lấy Tọa Độ Hiện Tại Của Tôi'}
                  </span>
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

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSaveOnLocate}
                  onChange={(e) => setAutoSaveOnLocate(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span>
                  Tự động lưu vị trí vào cơ sở dữ liệu MySQL ngay khi định vị (giữ nguyên khi thoát phiên / khởi động lại server)
                </span>
              </label>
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
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => openCreateLocationModal(true)}
                disabled={saving}
                className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                title="Lưu các thông số đang nhập thành một địa điểm mới trong danh sách"
              >
                <Plus className="w-4 h-4 text-[#1B4498]" />
                <span>Lưu Thành Địa Điểm Mới</span>
              </button>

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

          {/* Danh sách Nhiều Địa Điểm GPS Đã Lưu (Chuyển đổi linh hoạt 1-click) */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Chọn Nhanh & Quản Lý Nhiều Địa Điểm ({savedLocations.length}):
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tạo sẵn nhiều cơ sở / phòng thi / khu thực hành và chuyển đổi áp dụng ngay chỉ với 1 lần nhấn
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateLocationModal(false)}
                className="px-3.5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm Địa Điểm</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {savedLocations.map((loc) => {
                const isActive = Boolean(loc.isActive);
                const isBusy = activatingId === loc.id || deletingId === loc.id;
                return (
                  <div
                    key={loc.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isActive
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-sm'
                        : 'border-slate-200 hover:border-[#1B4498]/50 bg-slate-50/80 hover:bg-white'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <strong
                          className={`text-xs block font-bold leading-snug ${
                            isActive ? 'text-emerald-900' : 'text-slate-800'
                          }`}
                        >
                          {loc.campusName}
                        </strong>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white shrink-0 whitespace-nowrap">
                            ĐANG DÙNG
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {loc.address || 'Chưa nhập địa chỉ'}
                      </p>

                      <div className="text-[10px] font-mono text-slate-400">
                        {Number(loc.campusLat ?? loc.latitude).toFixed(5)}, {Number(loc.campusLng ?? loc.longitude).toFixed(5)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-200/70 text-[10px]">
                      <span className="font-mono text-emerald-700 font-bold bg-white px-2 py-0.5 rounded-md border border-emerald-200/70">
                        {loc.allowedRadius}m
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditLocationModal(loc)}
                          disabled={isBusy}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#1B4498] hover:bg-blue-50 transition-colors cursor-pointer"
                          title="Chỉnh sửa địa điểm này"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLocation(loc)}
                          disabled={isBusy || savedLocations.length <= 1}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          title={savedLocations.length <= 1 ? 'Cần giữ ít nhất 1 địa điểm' : 'Xóa địa điểm này'}
                        >
                          {deletingId === loc.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {!isActive ? (
                          <button
                            type="button"
                            onClick={() => handleActivateLocation(loc)}
                            disabled={isBusy}
                            className="px-2.5 py-1 rounded-lg bg-[#1B4498] hover:bg-[#153578] text-white font-bold transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-50"
                          >
                            {activatingId === loc.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <span>Áp dụng ➔</span>
                            )}
                          </button>
                        ) : (
                          <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-700 font-bold inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Đang bật</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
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
              <div className="flex flex-wrap items-center justify-between gap-1 pt-1.5 border-t border-slate-200/70">
                <span className="text-slate-500">Nguồn lưu trữ:</span>
                <span className="font-bold text-emerald-700">
                  {savedMeta.source === 'database' ? 'MySQL (Bền vững qua phiên)' : 'Mặc định .env'}
                </span>
              </div>
              {savedMeta.updatedAt && (
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-slate-500">Cập nhật gần nhất:</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {new Date(savedMeta.updatedAt).toLocaleString('vi-VN')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Card Hướng Dẫn & Lưu Ý Quản Trị (Clean White Minimalist) */}
          <div className="bg-white text-slate-700 rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold tracking-wider uppercase text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/70">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <span>Phạm Vi Áp Dụng Geofence GPS</span>
            </h3>
            <ul className="text-xs text-slate-600 space-y-2.5 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">1.</span>
                <span><strong className="text-slate-800">Giảng viên mở lớp / kết thúc ca:</strong> Bắt buộc đứng trong bán kính {form.allowedRadius}m khi check-in / check-out khuôn mặt và khi điểm danh hộ sinh viên.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">2.</span>
                <span><strong className="text-slate-800">Sinh viên điểm danh buổi học & phòng thi:</strong> Dùng công thức <strong className="text-slate-800">Haversine</strong> so khớp GPS thực tế; ngoài phạm vi sẽ khóa Face AI.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">3.</span>
                <span><strong className="text-slate-800">Đăng nhập bằng khuôn mặt:</strong> Không yêu cầu GPS, người dùng có thể đăng nhập từ bất kỳ đâu.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold shrink-0">4.</span>
                <span>Cấu hình được lưu bền vững trong bảng MySQL <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px]">cai_dat_he_thong</code> (chỉ dùng <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px]">.env</code> khi khởi tạo lần đầu), tự động đồng bộ ngay lập tức cho toàn bộ buổi học & ca thi.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* ── MODAL THÊM / CHỈNH SỬA ĐỊA ĐIỂM GPS ────────────────────────── */}
      {locationModalOpen && createPortal(
        <div
          onClick={() => setLocationModalOpen(false)}
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 bg-[#1B4498] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-5 h-5 text-blue-200" />
                <h3 className="text-sm font-bold">
                  {modalForm.id ? 'Chỉnh Sửa Địa Điểm GPS' : 'Thêm Địa Điểm GPS Mới'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLocationModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLocationModal} className="p-5 space-y-4 overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Tên khuôn viên / Địa điểm *</label>
                <input
                  type="text"
                  required
                  value={modalForm.campusName}
                  onChange={(e) => setModalForm({ ...modalForm, campusName: e.target.value })}
                  placeholder="Ví dụ: Cơ sở 2 - Khu Giảng đường B"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1B4498]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">Địa chỉ chi tiết</label>
                  <button
                    type="button"
                    disabled={resolvingModalAddress}
                    onClick={() => fetchAddressByCoords(modalForm.latitude, modalForm.longitude, 'modal')}
                    className="text-[11px] font-bold text-[#1B4498] hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {resolvingModalAddress ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Đang chuyển tọa độ...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Tự điền từ tọa độ</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  value={modalForm.address}
                  onChange={(e) => setModalForm({ ...modalForm, address: e.target.value })}
                  placeholder="Tự động điền từ tọa độ GPS hoặc nhập thủ công..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 focus:outline-none focus:border-[#1B4498]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Vĩ độ (Latitude) *</label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={modalForm.latitude}
                    onChange={(e) => {
                      const nextLat = parseFloat(e.target.value) || 0;
                      setModalForm((prev) => ({ ...prev, latitude: nextLat }));
                      scheduleReverseGeocode(nextLat, modalForm.longitude, 'modal');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold text-emerald-700 bg-slate-50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Kinh độ (Longitude) *</label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={modalForm.longitude}
                    onChange={(e) => {
                      const nextLng = parseFloat(e.target.value) || 0;
                      setModalForm((prev) => ({ ...prev, longitude: nextLng }));
                      scheduleReverseGeocode(modalForm.latitude, nextLng, 'modal');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold text-emerald-700 bg-slate-50"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleLocateForModal}
                disabled={modalLocating}
                className="w-full py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {modalLocating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                <span>
                  {modalLocating
                    ? 'Đang lấy tọa độ GPS & tra địa chỉ...'
                    : 'Lấy Tọa Độ GPS Hiện Tại Của Tôi (Tự điền địa chỉ)'}
                </span>
              </button>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-700">Bán kính cho phép (Radius):</label>
                  <span className="font-mono font-black text-indigo-600">{modalForm.allowedRadius} mét</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="1000"
                  step="10"
                  value={modalForm.allowedRadius}
                  onChange={(e) => setModalForm({ ...modalForm, allowedRadius: parseInt(e.target.value, 10) || 150 })}
                  className="w-full accent-[#1B4498] cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Ghi chú</label>
                <textarea
                  rows="2"
                  value={modalForm.note}
                  onChange={(e) => setModalForm({ ...modalForm, note: e.target.value })}
                  placeholder="Phạm vi áp dụng (vd: các lớp thực hành, ca thi...)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={modalForm.activate}
                  onChange={(e) => setModalForm({ ...modalForm, activate: e.target.checked })}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span>Kích hoạt áp dụng ngay địa điểm này cho toàn hệ thống</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {modalSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{modalForm.id ? 'Cập Nhật Địa Điểm' : 'Lưu Địa Điểm Mới'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
