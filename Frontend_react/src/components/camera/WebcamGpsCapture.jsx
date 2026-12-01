import React, { useState, useEffect } from 'react';
import { useWebcam } from '../../hooks/useWebcam';
import { useGeolocation } from '../../hooks/useGeolocation';
import { Camera, MapPin, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function WebcamGpsCapture({
  onCapture,
  btnText = 'Chụp ảnh & Điểm danh',
  disabled = false,
  showGpsDetails = true
}) {
  const { videoRef, isStreaming, error: cameraError, startCamera, stopCamera, capturePhotoBlob } = useWebcam();
  const { coords, error: gpsError, loading: gpsLoading, refreshLocation } = useGeolocation();
  const [previewUrl, setPreviewUrl] = useState(null);
  const [capturedBlob, setCapturedBlob] = useState(null);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const handleTakeSnapshot = async () => {
    const blob = await capturePhotoBlob();
    if (blob) {
      setCapturedBlob(blob);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    }
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCapturedBlob(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (capturedBlob && onCapture) {
      onCapture({
        imageBlob: capturedBlob,
        latitude: coords?.latitude,
        longitude: coords?.longitude
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Khung Camera / Ảnh xem trước */}
      <div className="camera-wrapper relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-slate-950 border-2 border-[#1B4498]/30 shadow-sm">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Captured Preview"
            className="w-full h-full object-cover"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            {isStreaming && <div className="face-scanning-mesh" />}
          </>
        )}
      </div>

      {cameraError && (
        <div className="text-xs sm:text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Thông tin tọa độ GPS */}
      {showGpsDetails && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-start sm:items-center gap-2 text-slate-700 min-w-0">
            <MapPin size={18} className="text-[#1B4498] shrink-0 mt-0.5 sm:mt-0" />
            <div className="break-words">
              <b>GPS hiện tại:</b>{' '}
              {coords ? (
                <span className="font-mono">
                  {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
                  {coords.isSimulated && ' (Giảng đường demo)'}
                </span>
              ) : (
                <span className="text-slate-400">Đang dò tìm vệ tinh...</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={refreshLocation}
            disabled={gpsLoading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] w-full sm:w-auto rounded-xl bg-white hover:bg-blue-50 border border-slate-300 text-[#1B4498] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw size={14} className={gpsLoading ? 'animate-spin' : ''} />
            <span>Làm mới GPS</span>
          </button>
        </div>
      )}

      {/* Nút hành động */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {!previewUrl ? (
          <button
            type="button"
            onClick={handleTakeSnapshot}
            disabled={!isStreaming || disabled}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] w-full sm:w-auto rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Camera size={18} />
            <span>Chụp ảnh xác thực</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleRetake}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] w-full sm:w-auto rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
            >
              <span>Chụp lại</span>
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={disabled}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] w-full sm:w-auto rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 size={18} />
              <span>{btnText}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
