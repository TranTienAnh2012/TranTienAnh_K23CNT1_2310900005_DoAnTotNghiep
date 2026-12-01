import { useState, useEffect, useCallback } from 'react';

export function useGeolocation(initialMode = 'real', targetCampus = null) {
  const [simulationMode, setSimulationMode] = useState(initialMode); // 'real' | 'campus' | 'remote'
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const getCurrentLocation = useCallback((targetMode = simulationMode) => {
    const campusLat = targetCampus?.campusLat != null ? Number(targetCampus.campusLat) : 21.028511;
    const campusLng = targetCampus?.campusLng != null ? Number(targetCampus.campusLng) : 105.854444;

    if (targetMode === 'campus') {
      setCoords({
        latitude: campusLat,
        longitude: campusLng,
        accuracy: 5,
        isSimulated: true,
        label: `Giả lập Tại Giảng Đường (${targetCampus?.campusName || 'Khuôn viên đào tạo'})`
      });
      setError(null);
      setLoading(false);
      return;
    }

    if (targetMode === 'remote') {
      // Tự động tạo tọa độ lệch xa ~8-10km so với vị trí khuôn viên động
      setCoords({
        latitude: campusLat - 0.065,
        longitude: campusLng - 0.065,
        accuracy: 15,
        isSimulated: true,
        label: 'Giả lập Tại Nhà / Ngoài Trường (Cách ~8.5km)'
      });
      setError(null);
      setLoading(false);
      return;
    }

    // Chế độ 'real' - Lấy GPS thật từ thiết bị
    setLoading(true);
    setError(null);

    if (!('geolocation' in navigator)) {
      setError('Trình duyệt không hỗ trợ Geolocation HTML5.');
      setCoords(null);
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          isSimulated: false,
          label: 'GPS Thực tế (Trình duyệt)'
        });
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('[useGeolocation] Lỗi lấy GPS thực tế:', err.message);
        setCoords(null);
        setError(`Không thể lấy vị trí GPS: ${err.message || 'Bị từ chối quyền truy cập vị trí'}. Vui lòng cấp quyền hoặc chọn chế độ mô phỏng demo.`);
        setLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }, [simulationMode, targetCampus?.campusLat, targetCampus?.campusLng, targetCampus?.campusName]);

  useEffect(() => {
    getCurrentLocation(simulationMode);
  }, [simulationMode, getCurrentLocation]);

  const switchMode = (newMode) => {
    setSimulationMode(newMode);
    getCurrentLocation(newMode);
  };

  return {
    coords,
    error,
    loading,
    simulationMode,
    switchMode,
    refreshLocation: () => getCurrentLocation(simulationMode)
  };
}
