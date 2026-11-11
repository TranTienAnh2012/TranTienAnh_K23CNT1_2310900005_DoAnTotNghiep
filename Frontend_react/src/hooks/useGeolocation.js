import { useState, useEffect, useCallback } from 'react';

export function useGeolocation(initialMode = 'real') {
  const [simulationMode, setSimulationMode] = useState(initialMode); // 'real' | 'campus' | 'remote'
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const getCurrentLocation = useCallback((targetMode = simulationMode) => {
    if (targetMode === 'campus') {
      setCoords({
        latitude: 21.028511,
        longitude: 105.854444,
        accuracy: 5,
        isSimulated: true,
        label: 'Giả lập Tại Giảng Đường (Cách 0m)'
      });
      setError(null);
      setLoading(false);
      return;
    }

    if (targetMode === 'remote') {
      setCoords({
        latitude: 20.985200,
        longitude: 105.790500,
        accuracy: 15,
        isSimulated: true,
        label: 'Giả lập Tại Nhà / Ngoài Trường (Cách ~8.2km)'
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
  }, [simulationMode]);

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
