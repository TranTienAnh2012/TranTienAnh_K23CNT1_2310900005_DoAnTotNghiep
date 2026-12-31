import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, Link } from 'react-router-dom';
import { studentService } from '../../services/studentService';
import { useGeolocation } from '../../hooks/useGeolocation';
import FallbackAttendanceModal from '../../components/attendance/FallbackAttendanceModal';
import toast from '../../utils/notify';
import {
  checkGpsInRange,
  DEFAULT_CAMPUS_LAT,
  DEFAULT_CAMPUS_LNG,
  DEFAULT_ALLOWED_RADIUS
} from '../../utils/gpsHelper';
import {
  openCameraStream,
  stopMediaStream,
  attachStreamToVideo,
  getCameraErrorMessage
} from '../../utils/cameraHelper';
import {
  Camera,
  ScanFace,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  X,
  Clock,
  LogIn,
  MapPin,
  Building,
  Award,
  Zap,
  BookOpen,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Navigation,
  CheckCircle,
  AlertTriangle,
  Lock,
  Unlock,
  GraduationCap,
  History,
  Layers,
  UserCheck
} from 'lucide-react';

function formatDateVi(dateStr) {
  if (!dateStr) return '---';
  const raw = String(dateStr).substring(0, 10);
  const parts = raw.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return raw;
}

function formatTimeVi(dateInput) {
  if (!dateInput) return '---';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function getLocalYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function evalClientClassWindow(session, nowDate) {
  const ymd = session.date_ymd || (session.ngay_hoc ? String(session.ngay_hoc).substring(0, 10) : null);
  const todayYmd = getLocalYmd(nowDate);

  // Nếu Admin đã duyệt mở lại cổng điểm danh cho buổi học này, dùng mốc reopen_until
  const reopenUntil = session.reopen_until ? new Date(session.reopen_until) : null;
  if (session.is_reopened && reopenUntil && !Number.isNaN(reopenUntil.getTime())) {
    const isExpired = nowDate.getTime() > reopenUntil.getTime();
    return {
      isExpired,
      isTooEarly: false,
      isInWindow: !isExpired,
      openLabel: '',
      isToday: ymd === todayYmd,
      isReopened: !isExpired,
      reopenUntilLabel: reopenUntil.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };
  }

  let startAt = session.start_at ? new Date(session.start_at) : null;
  let endAt = session.end_at ? new Date(session.end_at) : null;
  let openAt = session.checkin_open_at ? new Date(session.checkin_open_at) : null;

  if (!startAt || !endAt || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    const match = String(session.ca_hoc || '').match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
    const sh = match ? parseInt(match[1], 10) : 7;
    const sm = match ? parseInt(match[2], 10) : 0;
    const eh = match ? parseInt(match[3], 10) : 9;
    const em = match ? parseInt(match[4], 10) : 15;
    if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
      const [yy, mm, dd] = ymd.split('-').map(Number);
      startAt = new Date(yy, mm - 1, dd, sh, sm, 0);
      endAt = new Date(yy, mm - 1, dd, eh, em, 0);
      openAt = new Date(startAt.getTime() - 15 * 60000);
    }
  }

  if (!startAt || !endAt) {
    return { isExpired: false, isTooEarly: false, isInWindow: true, openLabel: '', isToday: ymd === todayYmd };
  }

  const nowMs = nowDate.getTime();
  const isToday = ymd === todayYmd;
  const isExpired = nowMs > endAt.getTime();
  const isTooEarly = !isExpired && (!isToday || (openAt && nowMs < openAt.getTime()));
  const openLabel =
    session.checkin_open_label ||
    (openAt ? openAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '');

  return {
    isExpired,
    isTooEarly,
    isInWindow: !isExpired && !isTooEarly,
    openLabel,
    isToday
  };
}

export default function ClassCheckin() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSessionId = searchParams.get('sessionId');

  // Bước 1 (chọn lớp/ca học) vs Bước 2 (khung Camera Face AI + GPS)
  const [activeSession, setActiveSession] = useState(null);
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'classes' | 'history'
  const [selectedClassId, setSelectedClassId] = useState('all');

  // Dữ liệu từ API
  const [studentInfo, setStudentInfo] = useState(null);
  const [enrolledClasses, setEnrolledClasses] = useState([]);
  const [todaySessions, setTodaySessions] = useState([]);
  const [allSessions, setAllSessions] = useState([]);
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [gateNotice, setGateNotice] = useState('');
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    const tick = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // GPS Coordinates & Cấu hình giảng đường
  const [gpsConfig, setGpsConfig] = useState({
    campusLat: DEFAULT_CAMPUS_LAT,
    campusLng: DEFAULT_CAMPUS_LNG,
    allowedRadius: DEFAULT_ALLOWED_RADIUS
  });
  const {
    coords,
    loading: gpsLoading,
    simulationMode,
    switchMode,
    refreshLocation
  } = useGeolocation('real', gpsConfig);

  const gpsStatus = useMemo(() => checkGpsInRange(coords, gpsConfig), [coords, gpsConfig]);
  const gpsStatusRef = useRef(gpsStatus);
  useEffect(() => {
    gpsStatusRef.current = gpsStatus;
  }, [gpsStatus]);

  const fetchGpsConfig = useCallback(async () => {
    try {
      const res = await studentService.getGpsConfig();
      const cfg = res?.success ? res.data : res?.data?.success ? res.data.data : null;
      if (cfg) setGpsConfig(cfg);
    } catch {
      // Giữ cấu hình hiện tại nếu tạm lỗi mạng
    }
  }, []);

  useEffect(() => {
    fetchGpsConfig();
  }, [fetchGpsConfig]);

  const handleRefreshGpsAll = useCallback(async () => {
    await fetchGpsConfig();
    refreshLocation();
  }, [fetchGpsConfig, refreshLocation]);

  // Video & Canvases (Bước 2)
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const processCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);

  // Smooth LERP HUD Tracking 60 FPS
  const targetBoxRef = useRef(null);
  const currentBoxRef = useRef(null);
  const targetLandmarksRef = useRef(null);
  const currentLandmarksRef = useRef(null);
  const lastPoseInfoRef = useRef({ icon: '👤', text: 'Chờ camera...' });

  // Biometric Controls
  const [showMesh, setShowMesh] = useState(true);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoStatusText, setAutoStatusText] = useState('Đang quét tìm khuôn mặt...');
  const [faceDetected, setFaceDetected] = useState(false);
  const [currentPoseInfo, setCurrentPoseInfo] = useState({ icon: '👤', text: 'Chờ camera...' });
  const [errorMsg, setErrorMsg] = useState('');
  const [checkinSuccessData, setCheckinSuccessData] = useState(null);
  const [showFallbackModal, setShowFallbackModal] = useState(false);
  const [myFallbackRequests, setMyFallbackRequests] = useState([]);

  const loadMyFallbackRequests = useCallback(async () => {
    try {
      const res = await studentService.getMyFallbackRequests();
      if (res?.success) {
        setMyFallbackRequests(Array.isArray(res.data) ? res.data : []);
      }
    } catch {
      // Ignore silent load error
    }
  }, []);

  const activeSessionFallback = useMemo(() => {
    if (!activeSession?.buoi_hoc_id) return null;
    return (
      myFallbackRequests.find((r) => String(r.buoi_hoc_id) === String(activeSession.buoi_hoc_id)) || null
    );
  }, [myFallbackRequests, activeSession?.buoi_hoc_id]);

  const handleStudentFallbackSubmit = async ({ file, reason, actionType, latitude, longitude }) => {
    if (!activeSession?.buoi_hoc_id) throw new Error('Không xác định được buổi học cần điểm danh.');
    const fd = new FormData();
    fd.append('evidence_image', file, file.name || `student_fallback_${Date.now()}.jpg`);
    fd.append('sessionId', String(activeSession.buoi_hoc_id));
    fd.append('action_type', actionType || 'checkin');
    fd.append('reason', reason);
    fd.append('latitude', String(latitude));
    fd.append('longitude', String(longitude));

    const res = await studentService.fallbackCheckinSession(fd);
    if (!res?.success) {
      throw new Error(res?.message || 'Không thể gửi yêu cầu điểm danh dự phòng.');
    }
    setShowFallbackModal(false);
    setErrorMsg('');
    stopCamera();
    toast.success(res.message || 'Đã gửi minh chứng điểm danh dự phòng tới Giảng viên và Admin!');
    await Promise.all([loadMyFallbackRequests(), loadSessionsData(true)]);
  };

  const stableFaceCountRef = useRef(0);
  const isExecutingAutoRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const activeSessionRef = useRef(activeSession);
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  // Nạp danh sách lớp học phần, ca học hôm nay & toàn bộ ca học
  const loadSessionsData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [todayRes, allRes] = await Promise.all([
        studentService.getTodaySessions({ scope: 'today' }),
        studentService.getTodaySessions({ scope: 'all' })
      ]);

      const todayList = Array.isArray(todayRes?.data) ? todayRes.data : [];
      const allList = Array.isArray(allRes?.data) ? allRes.data : [];

      setTodaySessions(todayList);
      setAllSessions(allList);
      if (todayRes?.studentInfo || allRes?.studentInfo) {
        setStudentInfo(todayRes?.studentInfo || allRes?.studentInfo);
      }
      if (Array.isArray(todayRes?.enrolledClasses || allRes?.enrolledClasses)) {
        setEnrolledClasses(todayRes?.enrolledClasses || allRes?.enrolledClasses);
      }

      // Đồng bộ lại thông tin activeSession nếu đang ở Bước 2 (ví dụ GV vừa đóng ca)
      if (activeSessionRef.current) {
        const updated = allList.find(
          (s) => String(s.buoi_hoc_id) === String(activeSessionRef.current.buoi_hoc_id)
        );
        if (updated) {
          setActiveSession(updated);
        }
      }

      // Xử lý deep-link ?sessionId=... (chỉ tự vào Bước 2 khi GV đã mở ca hợp lệ)
      if (initialSessionId && !deepLinkHandledRef.current && allList.length > 0) {
        deepLinkHandledRef.current = true;
        const matched = allList.find((s) => String(s.buoi_hoc_id) === String(initialSessionId));
        if (matched) {
          if (matched.can_checkin) {
            setActiveSession(matched);
            setGateNotice('');
          } else if (matched.already_attended) {
            setGateNotice(`Bạn đã điểm danh buổi học "${matched.ten_mon}" (${matched.ca_hoc}) trước đó.`);
          } else if (matched.session_gate_status === 'CLOSED') {
            setGateNotice(`Giảng viên đã đóng cổng điểm danh cho buổi học "${matched.ten_mon}".`);
          } else {
            setGateNotice(
              `Ca học "${matched.ten_mon}" (${matched.ca_hoc}) hiện chưa mở — vui lòng chờ Giảng viên nhận diện khuôn mặt để bắt đầu ca học.`
            );
          }
        }
      }
    } catch (err) {
      console.warn('Lỗi nạp danh sách buổi học:', err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [initialSessionId]);

  const loadHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const res = await studentService.getAttendanceHistory();
      setHistoryList(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.warn('Lỗi nạp lịch sử điểm danh:', err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessionsData(false);
    loadHistory();
    loadMyFallbackRequests();
  }, [loadSessionsData, loadHistory, loadMyFallbackRequests]);

  // Tự động làm mới mỗi 15 giây ở Bước 1 để phát hiện ngay khi Giảng viên quét mặt mở ca
  useEffect(() => {
    if (activeSession) return;
    const timer = setInterval(() => {
      loadSessionsData(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [activeSession, loadSessionsData]);

  // Khởi tạo process canvas
  useEffect(() => {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 320;
    pCanvas.height = 240;
    processCanvasRef.current = pCanvas;
  }, []);

  // Tắt camera an toàn
  const stopCamera = useCallback(() => {
    if (streamRef.current || videoRef.current) {
      stopMediaStream(streamRef.current, videoRef.current);
      streamRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    setIsCameraActive(false);
    setFaceDetected(false);
    targetBoxRef.current = null;
    currentBoxRef.current = null;
    targetLandmarksRef.current = null;
    currentLandmarksRef.current = null;
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Chuyển sang Bước 2 khi SV nhấp vào một ca học hợp lệ
  const handleEnterSessionTerminal = (session) => {
    if (!session) return;
    setErrorMsg('');
    setGateNotice('');

    const rt = evalClientClassWindow(session, nowClock);
    if (rt.isExpired) {
      setGateNotice(`Ca học "${session.ten_mon}" đã qua giờ kết thúc theo thời gian thực, không thể điểm danh.`);
      loadSessionsData(true);
      return;
    }
    if (rt.isTooEarly) {
      setGateNotice(
        `Chưa đến giờ điểm danh ca học "${session.ten_mon}". Cổng chỉ mở từ ${rt.openLabel} ngày ${formatDateVi(session.ngay_hoc)} (trước giờ học 15 phút).`
      );
      return;
    }
    if (studentInfo && !studentInfo.has_face_registered) {
      setGateNotice(
        'Tài khoản của bạn chưa đăng ký khuôn mặt Face AI. Bạn vẫn có thể vào trạm để gửi "Điểm danh dự phòng (Chụp ảnh + Lý do + GPS)" chờ Giảng viên / Admin duyệt.'
      );
    }
    if (session.already_attended) {
      setGateNotice(`Bạn đã điểm danh ca học "${session.ten_mon}" lúc ${formatTimeVi(session.thoi_gian_checkin)}.`);
      return;
    }
    if (session.session_gate_status === 'CLOSED') {
      setGateNotice(`Ca học "${session.ten_mon}" đã được Giảng viên đóng cổng điểm danh.`);
      return;
    }
    if (!session.teacher_started) {
      setGateNotice(
        `Giảng viên ${session.ten_giang_vien || ''} chưa nhận diện khuôn mặt để bắt đầu ca học "${session.ten_mon}". Vui lòng chờ giảng viên mở ca.`
      );
      return;
    }

    setActiveSession(session);
  };

  // Quay lại Bước 1
  const handleBackToList = () => {
    stopCamera();
    setActiveSession(null);
    setErrorMsg('');
    if (searchParams.get('sessionId')) {
      setSearchParams({});
    }
    loadSessionsData(true);
  };

  // Bật camera ở Bước 2
  const startCamera = async () => {
    if (!activeSession?.can_checkin) {
      setErrorMsg('Ca học này chưa được giảng viên mở điểm danh hoặc đã đóng.');
      return;
    }
    setCameraLoading(true);
    setErrorMsg('');
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
    cooldownUntilRef.current = Date.now() + 800;
    setAutoStatusText('Đang tự động quét khuôn mặt điểm danh...');

    try {
      const stream = await openCameraStream({
        width: 640,
        height: 480,
        facingMode: 'user'
      });
      if (!stream) return;
      streamRef.current = stream;
      if (videoRef.current) {
        await attachStreamToVideo(videoRef.current, stream);
        setIsCameraActive(true);
      }
      startBiometricHUDLoop();
    } catch (err) {
      setErrorMsg(getCameraErrorMessage(err));
      setIsCameraActive(false);
    } finally {
      setCameraLoading(false);
    }
  };

  const FACE_AI_URL = (import.meta.env.VITE_FACE_AI_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

  // Vòng lặp HUD 60 FPS
  const startBiometricHUDLoop = () => {
    let isDetecting = false;
    let lastDetectTime = 0;
    let nextIntervalMs = 85;

    const handleFaceAiOffline = () => {
      targetBoxRef.current = null;
      currentBoxRef.current = null;
      targetLandmarksRef.current = null;
      currentLandmarksRef.current = null;
      stableFaceCountRef.current = 0;
      setFaceDetected(false);
      setCurrentPoseInfo({ icon: '⚠️', text: 'Mất kết nối Face AI (:8000)' });
      setAutoStatusText('Không kết nối được Face AI (:8000) — đang thử kết nối lại...');
      nextIntervalMs = 2000;
    };

    const renderLoop = async () => {
      if (!videoRef.current || !overlayCanvasRef.current) {
        animationFrameRef.current = requestAnimationFrame(renderLoop);
        return;
      }

      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;

      if (video.readyState >= 2 && video.videoWidth > 0) {
        if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
          overlay.width = video.videoWidth;
          overlay.height = video.videoHeight;
        }

        const now = performance.now();
        if (!isDetecting && now - lastDetectTime >= nextIntervalMs) {
          isDetecting = true;
          lastDetectTime = now;

          if (!processCanvasRef.current) {
            processCanvasRef.current = document.createElement('canvas');
            processCanvasRef.current.width = 320;
            processCanvasRef.current.height = 240;
          }
          const pCanvas = processCanvasRef.current;
          const pCtx = pCanvas.getContext('2d');

          if (pCtx) {
            pCtx.drawImage(video, 0, 0, 320, 240);
            pCanvas.toBlob(
              async (blob) => {
                if (blob) {
                  try {
                    const fd = new FormData();
                    fd.append('file', blob, 'frame.jpg');
                    const directRes = await fetch(`${FACE_AI_URL}/detect-pose`, {
                      method: 'POST',
                      body: fd
                    });
                    if (directRes.ok) {
                      nextIntervalMs = 85;
                      const data = await directRes.json();
                      handleDetectionResult(data, overlay.width, overlay.height);
                    } else {
                      handleFaceAiOffline();
                    }
                  } catch (_) {
                    handleFaceAiOffline();
                  } finally {
                    isDetecting = false;
                  }
                } else {
                  isDetecting = false;
                }
              },
              'image/jpeg',
              0.5
            );
          } else {
            isDetecting = false;
          }
        }

        drawSmoothHUD(overlay);
      }

      animationFrameRef.current = requestAnimationFrame(renderLoop);
    };

    animationFrameRef.current = requestAnimationFrame(renderLoop);
  };

  const handleDetectionResult = (data, canvasW, canvasH) => {
    if (!data || !data.face_detected || !data.bbox) {
      setFaceDetected(false);
      targetBoxRef.current = null;
      targetLandmarksRef.current = null;
      setCurrentPoseInfo({ icon: '👤', text: 'Đang tìm khuôn mặt...' });
      stableFaceCountRef.current = 0;
      return;
    }

    setFaceDetected(true);
    const scaleX = canvasW / 320;
    const scaleY = canvasH / 240;

    const rawBox = data.bbox;
    const scaledBoxW = rawBox.width * scaleX;
    const scaledBoxH = rawBox.height * scaleY;
    const scaledBoxX = canvasW - (rawBox.x * scaleX + scaledBoxW);
    const scaledBoxY = rawBox.y * scaleY;

    targetBoxRef.current = { x: scaledBoxX, y: scaledBoxY, width: scaledBoxW, height: scaledBoxH };

    if (data.landmarks) {
      const lm = data.landmarks;
      targetLandmarksRef.current = {
        right_eye: { x: canvasW - lm.right_eye.x * scaleX, y: lm.right_eye.y * scaleY },
        left_eye: { x: canvasW - lm.left_eye.x * scaleX, y: lm.left_eye.y * scaleY },
        nose_tip: { x: canvasW - lm.nose_tip.x * scaleX, y: lm.nose_tip.y * scaleY },
        mouth_right: { x: canvasW - lm.mouth_right.x * scaleX, y: lm.mouth_right.y * scaleY },
        mouth_left: { x: canvasW - lm.mouth_left.x * scaleX, y: lm.mouth_left.y * scaleY }
      };
    }

    const pose = data.pose ? data.pose.pose : 'STRAIGHT';
    const poseMap = {
      STRAIGHT: { icon: '👤', text: 'Nhìn thẳng' },
      TURN_LEFT: { icon: '👈', text: 'Quay trái' },
      TURN_RIGHT: { icon: '👉', text: 'Quay phải' },
      LOOK_UP: { icon: '👆', text: 'Ngước lên' },
      LOOK_DOWN: { icon: '👇', text: 'Cúi xuống' }
    };
    const poseObj = poseMap[pose] || { icon: '🎯', text: pose };
    setCurrentPoseInfo(poseObj);
    lastPoseInfoRef.current = poseObj;

    const currentGps = gpsStatusRef.current;
    if (!currentGps?.isWithinRange) {
      stableFaceCountRef.current = 0;
      if (currentGps?.status === 'NO_GPS') {
        setAutoStatusText('Chờ tọa độ GPS trong khuôn viên giảng đường...');
      } else {
        setAutoStatusText(
          `Ngoài phạm vi giảng đường (${currentGps?.distanceMeters}m > ${currentGps?.allowedRadius}m) — Đã khóa!`
        );
      }
      return;
    }

    stableFaceCountRef.current += 1;
    setAutoStatusText(
      `GPS hợp lệ (${currentGps.distanceMeters}m)! Đang xác thực khuôn mặt (${stableFaceCountRef.current}/2)...`
    );

    if (
      stableFaceCountRef.current >= 2 &&
      Date.now() > cooldownUntilRef.current &&
      !isExecutingAutoRef.current &&
      !checkinSuccessData &&
      !isSubmitting
    ) {
      isExecutingAutoRef.current = true;
      executeCheckin();
    }
  };

  const drawSmoothHUD = (overlay) => {
    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    const targetBox = targetBoxRef.current;
    if (!targetBox) {
      currentBoxRef.current = null;
      currentLandmarksRef.current = null;
      return;
    }

    if (!currentBoxRef.current) {
      currentBoxRef.current = { ...targetBox };
    } else {
      const lerp = 0.4;
      currentBoxRef.current.x += (targetBox.x - currentBoxRef.current.x) * lerp;
      currentBoxRef.current.y += (targetBox.y - currentBoxRef.current.y) * lerp;
      currentBoxRef.current.width += (targetBox.width - currentBoxRef.current.width) * lerp;
      currentBoxRef.current.height += (targetBox.height - currentBoxRef.current.height) * lerp;
    }

    const box = currentBoxRef.current;
    const isGpsOk = Boolean(gpsStatusRef.current?.isWithinRange);
    const mainColor = isGpsOk ? '#10b981' : '#ef4444';
    const glowColor = isGpsOk ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)';

    ctx.save();

    if (showMesh && targetLandmarksRef.current) {
      const tLm = targetLandmarksRef.current;
      if (!currentLandmarksRef.current) {
        currentLandmarksRef.current = {
          right_eye: { ...tLm.right_eye },
          left_eye: { ...tLm.left_eye },
          nose_tip: { ...tLm.nose_tip },
          mouth_right: { ...tLm.mouth_right },
          mouth_left: { ...tLm.mouth_left }
        };
      } else {
        const cLm = currentLandmarksRef.current;
        const lLerp = 0.45;
        ['right_eye', 'left_eye', 'nose_tip', 'mouth_right', 'mouth_left'].forEach((k) => {
          cLm[k].x += (tLm[k].x - cLm[k].x) * lLerp;
          cLm[k].y += (tLm[k].y - cLm[k].y) * lLerp;
        });
      }

      const lm = currentLandmarksRef.current;
      const re = lm.right_eye;
      const le = lm.left_eye;
      const nose = lm.nose_tip;
      const mr = lm.mouth_right;
      const ml = lm.mouth_left;

      const foreheadL = { x: box.x + box.width * 0.7, y: box.y + box.height * 0.1 };
      const foreheadR = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.1 };
      const foreheadMid = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.05 };
      const templeL = { x: box.x + box.width * 0.92, y: box.y + box.height * 0.28 };
      const templeR = { x: box.x + box.width * 0.08, y: box.y + box.height * 0.28 };
      const cheekL = { x: box.x + box.width * 0.88, y: box.y + box.height * 0.62 };
      const cheekR = { x: box.x + box.width * 0.12, y: box.y + box.height * 0.62 };
      const jawL = { x: box.x + box.width * 0.75, y: box.y + box.height * 0.9 };
      const jawR = { x: box.x + box.width * 0.25, y: box.y + box.height * 0.9 };
      const chin = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.98 };
      const noseBridge = { x: (re.x + le.x) / 2, y: (re.y + le.y) / 2 - box.height * 0.05 };

      const meshLines = [
        [foreheadMid, foreheadL], [foreheadMid, foreheadR],
        [foreheadL, templeL], [foreheadR, templeR],
        [templeL, cheekL], [templeR, cheekR],
        [cheekL, jawL], [cheekR, jawR],
        [jawL, chin], [jawR, chin],
        [foreheadL, le], [foreheadR, re], [foreheadMid, noseBridge],
        [templeL, le], [templeR, re],
        [re, le], [re, noseBridge], [le, noseBridge],
        [noseBridge, nose], [re, nose], [le, nose],
        [cheekL, ml], [cheekR, mr],
        [cheekL, nose], [cheekR, nose],
        [nose, mr], [nose, ml],
        [mr, ml], [mr, jawR], [ml, jawL], [mr, chin], [ml, chin]
      ];

      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const [p1, p2] of meshLines) {
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();

      const allNodes = [foreheadMid, foreheadL, foreheadR, templeL, templeR, re, le, noseBridge, nose, cheekL, cheekR, mr, ml, jawL, jawR, chin];
      ctx.fillStyle = mainColor;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 8;
      for (const node of allNodes) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 2.5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    const cornerLength = Math.min(box.width, box.height) * 0.22;
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.moveTo(box.x, box.y + cornerLength); ctx.lineTo(box.x, box.y); ctx.lineTo(box.x + cornerLength, box.y);
    ctx.moveTo(box.x + box.width - cornerLength, box.y); ctx.lineTo(box.x + box.width, box.y); ctx.lineTo(box.x + box.width, box.y + cornerLength);
    ctx.moveTo(box.x + box.width, box.y + box.height - cornerLength); ctx.lineTo(box.x + box.width, box.y + box.height); ctx.lineTo(box.x + box.width - cornerLength, box.y + box.height);
    ctx.moveTo(box.x + cornerLength, box.y + box.height); ctx.lineTo(box.x, box.y + box.height); ctx.lineTo(box.x, box.y + box.height - cornerLength);
    ctx.stroke();

    const badgeH = 32;
    const badgeW = Math.max(240, box.width * 1.15);
    const badgeX = box.x + (box.width - badgeW) / 2;
    const badgeY = Math.max(10, box.y - badgeH - 10);

    ctx.shadowBlur = 0;
    ctx.fillStyle = isGpsOk ? 'rgba(6, 78, 59, 0.94)' : 'rgba(127, 29, 29, 0.94)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
    else ctx.rect(badgeX, badgeY, badgeW, badgeH);
    ctx.fill();

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';

    const currentGpsInfo = gpsStatusRef.current;
    const badgeText = isGpsOk
      ? `GPS HỢP LỆ (${currentGpsInfo?.distanceMeters ?? 0}m) • ${lastPoseInfoRef.current.text}`
      : `NGOÀI PHẠM VI GPS (${currentGpsInfo?.distanceMeters != null ? currentGpsInfo.distanceMeters + 'm' : 'Chưa có'})`;

    ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 20);
    ctx.restore();
  };

  const captureHighQualityBlob = () => {
    return new Promise((resolve) => {
      if (!videoRef.current) return resolve(null);
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92);
    });
  };

  const executeCheckin = async () => {
    const currentSession = activeSessionRef.current;
    if (!currentSession?.buoi_hoc_id) {
      setErrorMsg('Chưa chọn ca học cần điểm danh.');
      isExecutingAutoRef.current = false;
      return;
    }

    const currentGpsCheck = checkGpsInRange(coords, gpsConfig);
    if (!currentGpsCheck.isWithinRange) {
      setErrorMsg(currentGpsCheck.message);
      setAutoStatusText(
        `Ngoài phạm vi giảng đường (${currentGpsCheck.distanceMeters ?? 'Chưa có'}m > ${currentGpsCheck.allowedRadius}m) — Điểm danh bị chặn.`
      );
      isExecutingAutoRef.current = false;
      return;
    }

    setIsSubmitting(true);
    setAutoStatusText('Đang xác thực khuôn mặt Face AI + Tọa độ GPS...');
    setErrorMsg('');

    try {
      const blob = await captureHighQualityBlob();
      if (!blob) throw new Error('Không thể chụp khung hình từ camera.');

      const formData = new FormData();
      formData.append('sessionId', currentSession.buoi_hoc_id);
      formData.append('latitude', coords.latitude);
      formData.append('longitude', coords.longitude);
      formData.append('captured_image', blob, 'checkin.jpg');

      const res = await studentService.checkinSession(formData);
      const payload = res?.success ? res.data : res?.data?.success ? res.data.data : null;

      if (res?.success && payload) {
        stopCamera();
        setCheckinSuccessData(payload);
        cooldownUntilRef.current = Date.now() + 15000;
        stableFaceCountRef.current = 0;
        loadSessionsData(true);
        loadHistory();
      } else {
        throw new Error(res?.message || 'Điểm danh không thành công.');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || err.message || 'Lỗi đối soát sinh trắc học.');
      setAutoStatusText('Đang canh góc và thử lại...');
      cooldownUntilRef.current = Date.now() + 3000;
      stableFaceCountRef.current = 0;
    } finally {
      setIsSubmitting(false);
      isExecutingAutoRef.current = false;
    }
  };

  // Chỉ giữ lại các ca học chưa quá giờ kết thúc theo thời gian thực
  const liveTodaySessions = useMemo(
    () => todaySessions.filter((s) => !evalClientClassWindow(s, nowClock).isExpired),
    [todaySessions, nowClock]
  );

  const liveAllSessions = useMemo(
    () => allSessions.filter((s) => !evalClientClassWindow(s, nowClock).isExpired),
    [allSessions, nowClock]
  );

  // Lọc danh sách buổi học theo lớp học phần trong tab "Lớp học phần của tôi"
  const sessionsForSelectedClass = useMemo(() => {
    if (selectedClassId === 'all') return liveAllSessions;
    return liveAllSessions.filter((s) => String(s.lop_hoc_phan_id) === String(selectedClassId));
  }, [liveAllSessions, selectedClassId]);

  const openTodayCount = useMemo(
    () =>
      liveTodaySessions.filter((s) => {
        const rt = evalClientClassWindow(s, nowClock);
        return rt.isInWindow && s.can_checkin;
      }).length,
    [liveTodaySessions, nowClock]
  );

  // Helper render thẻ ca học chuẩn (tính trạng thái theo thời gian thực)
  const renderSessionCard = (s, showDate = false) => {
    const rt = evalClientClassWindow(s, nowClock);
    const isAttended = s.already_attended;
    const isClosed = s.session_gate_status === 'CLOSED';
    const isTooEarly = rt.isTooEarly;
    const isOpen = rt.isInWindow && s.teacher_started && !isClosed && !isAttended;

    return (
      <div
        key={s.buoi_hoc_id}
        className={`rounded-2xl border p-4 sm:p-5 transition-all flex flex-col justify-between gap-4 bg-white ${
          isOpen
            ? 'border-blue-400 ring-2 ring-blue-100 shadow-md'
            : isAttended
              ? 'border-emerald-200 bg-emerald-50/20'
              : 'border-slate-200/90'
        }`}
      >
        <div className="space-y-2.5">
          {/* Top badges */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-50 text-[#1B4498] border border-blue-100">
                {s.ma_lhp || s.ma_mon}
              </span>
              {showDate && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {formatDateVi(s.ngay_hoc)}
                </span>
              )}
            </div>

            {isAttended ? (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  s.trang_thai === 'Late'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {s.trang_thai === 'Late' ? 'Đã điểm danh (Đi muộn)' : 'Đã điểm danh (Có mặt)'}
              </span>
            ) : isClosed ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                <Lock className="w-3 h-3" />
                Đã kết thúc ca
              </span>
            ) : isTooEarly ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-[#1B4498] border border-blue-200">
                <Clock className="w-3 h-3" />
                Chưa đến giờ ({rt.isToday ? `Mở từ ${rt.openLabel}` : formatDateVi(s.ngay_hoc)})
              </span>
            ) : isOpen ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Đang mở điểm danh
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <Lock className="w-3 h-3" />
                Chờ giảng viên mở ca
              </span>
            )}
          </div>

          {/* Course & Session title */}
          <div>
            <h3 className="text-base font-bold text-slate-900 leading-snug">{s.ten_mon}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{s.ten_lhp}</p>
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#1B4498] shrink-0" />
              <span className="font-medium">{s.ca_hoc}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#1B4498] shrink-0" />
              <span className="font-medium">Phòng: {s.phong_hoc}</span>
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                Giảng viên: <strong className="text-slate-800">{s.ten_giang_vien || 'Đang cập nhật'}</strong>
              </span>
            </div>
          </div>

          {/* Gate info */}
          <div
            className={`rounded-xl px-3 py-2 text-[11px] border ${
              isOpen
                ? 'bg-blue-50/70 border-blue-200 text-[#1B4498]'
                : isAttended
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                  : isTooEarly
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : isClosed
                      ? 'bg-slate-50 border-slate-200 text-slate-500'
                      : 'bg-amber-50/60 border-amber-200/80 text-amber-800'
            }`}
          >
            {isAttended ? (
              <span>
                Ghi nhận lúc <strong>{formatTimeVi(s.thoi_gian_checkin)}</strong>
                {s.similarity_score ? ` • Độ khớp Face AI: ${(s.similarity_score * 100).toFixed(1)}%` : ''}
              </span>
            ) : isTooEarly ? (
              <span>
                Còn quá sớm để điểm danh. Khung giờ điểm danh chỉ mở từ{' '}
                <strong>{rt.openLabel}</strong> ngày <strong>{formatDateVi(s.ngay_hoc)}</strong> (trước giờ học 15 phút).
              </span>
            ) : isOpen ? (
              <span>
                Giảng viên đã xác thực khuôn mặt mở ca lúc{' '}
                <strong>{formatTimeVi(s.teacher_checkin_at)}</strong>. Bạn có thể vào điểm danh ngay.
              </span>
            ) : isClosed ? (
              <span>
                Giảng viên đã xác thực kết thúc ca
                {s.teacher_checkout_at ? ` lúc ${formatTimeVi(s.teacher_checkout_at)}` : ''}. Cổng điểm danh đã đóng.
              </span>
            ) : (
              <span>
                Đang trong khung giờ ca học nhưng giảng viên chưa quét khuôn mặt bắt đầu ca. Hệ thống sẽ tự mở ngay khi giảng viên xác thực.
              </span>
            )}
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-1">
          {isOpen ? (
            <button
              type="button"
              onClick={() => handleEnterSessionTerminal(s)}
              className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <ScanFace className="w-4 h-4 shrink-0" />
              <span>Vào Trạm Điểm Danh (Face AI + GPS)</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : isAttended ? (
            <div className="w-full py-2.5 px-4 min-h-[44px] flex items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold text-center">
              Hoàn tất điểm danh ca học này
            </div>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-not-allowed"
            >
              {isTooEarly ? <Clock className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {isClosed
                  ? 'Cổng điểm danh đã đóng'
                  : isTooEarly
                    ? `Chưa đến giờ (Mở từ ${rt.openLabel})`
                    : 'Chờ giảng viên mở ca'}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ── TOP HEADER & STEPPER ────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#1B4498]/10 border border-[#1B4498]/15 flex items-center justify-center text-[#1B4498] shrink-0">
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                Trạm Điểm Danh Buổi Học (Face AI + GPS)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 uppercase">
                {activeSession ? 'Bước 2 / 2 • Camera AI' : 'Bước 1 / 2 • Chọn Lớp & Ca'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeSession
                ? 'Đang mở trạm xác thực khuôn mặt & GPS cho ca học bạn đã chọn.'
                : 'Chọn đúng lớp học phần & ca học đã được giảng viên xác thực khuôn mặt mở ca để bắt đầu điểm danh.'}
            </p>
          </div>
        </div>

        {/* Live Clock + Step Indicator + Refresh */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end flex-wrap">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold bg-slate-50 text-slate-700 px-3 py-1.5 rounded-xl border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {nowClock.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} •{' '}
              {nowClock.toLocaleDateString('vi-VN')}
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs font-semibold bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className={!activeSession ? 'text-[#1B4498] font-bold' : 'text-slate-500'}>
              1. Chọn lớp &amp; ca
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            <span className={activeSession ? 'text-[#1B4498] font-bold' : 'text-slate-400'}>
              2. Quét Face AI
            </span>
          </div>

          {activeSession ? (
            <button
              type="button"
              onClick={handleBackToList}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Đổi ca học</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                loadSessionsData(false);
                loadHistory();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#1B4498]' : 'text-slate-500'}`} />
              <span>Làm mới</span>
            </button>
          )}
        </div>
      </div>

      {/* ── THẺ ĐỊNH DANH TÀI KHOẢN SINH VIÊN & LỚP SINH HOẠT (ĐỒNG BỘ NỀN TRẮNG) ─ */}
      {studentInfo && (
        <div className="bg-white rounded-2xl px-4 sm:px-5 py-3.5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 border border-[#1B4498]/15 flex items-center justify-center text-[#1B4498] shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm sm:text-base text-slate-900">{studentInfo.ho_ten}</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-mono font-semibold">
                  {studentInfo.ma_sv}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2.5 flex-wrap">
                <span>
                  Lớp sinh hoạt: <strong className="text-slate-700 font-semibold">{studentInfo.ten_lop || 'Chưa xếp lớp'}</strong>
                </span>
                {studentInfo.ten_khoa && (
                  <span>
                    • Khoa: <strong className="text-slate-700 font-semibold">{studentInfo.ten_khoa}</strong>
                  </span>
                )}
                <span>
                  • Đang theo học: <strong className="text-slate-700 font-semibold">{enrolledClasses.length} lớp học phần</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {studentInfo.has_face_registered ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Face AI đã kích hoạt
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Chưa đăng ký Face AI — Liên hệ Admin để cấp</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Thông báo nghiệp vụ (nếu mở link ca chưa bắt đầu hoặc chưa đăng ký mặt) */}
      {gateNotice && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{gateNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setGateNotice('')}
            className="text-amber-700 hover:text-amber-900 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ====================================================================
          BƯỚC 1: DANH SÁCH LỚP HỌC PHẦN & CA HỌC CỦA SINH VIÊN (CHƯA MỞ CAMERA)
      ==================================================================== */}
      {!activeSession ? (
        <div className="space-y-5">
          {/* Thanh chuyển Tab */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap md:flex-nowrap items-center gap-2 w-full md:w-auto" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'today'}
                onClick={() => setActiveTab('today')}
                className={`shrink-0 whitespace-nowrap min-h-[40px] md:min-h-0 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  activeTab === 'today'
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#1B4498]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Ca học hôm nay</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    activeTab === 'today' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {liveTodaySessions.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'classes'}
                onClick={() => setActiveTab('classes')}
                className={`shrink-0 whitespace-nowrap min-h-[40px] md:min-h-0 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  activeTab === 'classes'
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#1B4498]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Lớp học phần của tôi</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    activeTab === 'classes' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {enrolledClasses.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'history'}
                onClick={() => {
                  setActiveTab('history');
                  loadHistory();
                }}
                className={`shrink-0 whitespace-nowrap min-h-[40px] md:min-h-0 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#1B4498]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Lịch sử điểm danh</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    activeTab === 'history' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {historyList.length}
                </span>
              </button>
            </div>

            {openTodayCount > 0 && activeTab !== 'history' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Có {openTodayCount} ca đang mở điểm danh
              </span>
            )}
          </div>

          {/* TAB 1: CA HỌC HÔM NAY */}
          {activeTab === 'today' && (
            <div className="space-y-4">
              {loading ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1B4498] mx-auto mb-2" />
                  <p className="text-xs font-semibold">Đang kiểm tra lớp học &amp; ca học hôm nay của bạn...</p>
                </div>
              ) : liveTodaySessions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                  <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Hiện tại không còn ca học nào cần điểm danh trong hôm nay
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Các ca học đã qua giờ kết thúc được tự động ẩn khỏi màn hình điểm danh. Bạn có thể xem lịch sắp tới ở tab <strong>Lớp học phần của tôi</strong> hoặc tra cứu lại ở tab <strong>Lịch sử điểm danh</strong>.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setActiveTab('classes')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Xem các lớp học phần của tôi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Xem lịch sử điểm danh</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {liveTodaySessions.map((s) => renderSessionCard(s, false))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LỚP HỌC PHẦN CỦA TÔI -> CHỌN LỚP -> XEM CÁC CA HỌC */}
          {activeTab === 'classes' && (
            <div className="space-y-5">
              {/* Danh sách thẻ Lớp học phần SV đã đăng ký */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#1B4498]" />
                    Chọn Lớp Học Phần Bạn Đang Theo Học
                  </h2>
                  {selectedClassId !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedClassId('all')}
                      className="text-xs font-semibold text-[#1B4498] hover:underline cursor-pointer"
                    >
                      Hiển thị tất cả lớp
                    </button>
                  )}
                </div>

                {enrolledClasses.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Tài khoản của bạn chưa được ghi danh vào lớp học phần nào.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {enrolledClasses.map((cls) => {
                      const isSelected = String(selectedClassId) === String(cls.lop_hoc_phan_id);
                      const hasOpen = Number(cls.open_sessions_count) > 0;
                      return (
                        <button
                          key={cls.lop_hoc_phan_id}
                          type="button"
                          onClick={() =>
                            setSelectedClassId(isSelected ? 'all' : String(cls.lop_hoc_phan_id))
                          }
                          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 border-[#1B4498] ring-2 ring-blue-100'
                              : 'bg-slate-50/70 border-slate-200 hover:border-blue-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[11px] font-mono font-bold text-[#1B4498] bg-white px-2 py-0.5 rounded border border-blue-100">
                              {cls.ma_lhp}
                            </span>
                            {hasOpen ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Đang mở ca
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500">
                                {cls.attended_sessions_count}/{cls.total_sessions} buổi
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-sm text-slate-900 line-clamp-1">{cls.ten_mon}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            GV: {cls.ten_giang_vien || 'Đang cập nhật'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Danh sách các Ca học thuộc lớp đang chọn */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Danh sách ca học ({sessionsForSelectedClass.length} buổi)
                </h3>
                {sessionsForSelectedClass.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    Chưa có buổi học nào được xếp cho lớp học phần này.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {sessionsForSelectedClass.map((s) => renderSessionCard(s, true))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: LỊCH SỬ ĐIỂM DANH */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-4 h-4 text-[#1B4498]" />
                  Nhật ký điểm danh của tôi
                </h2>
                <span className="text-xs text-slate-500">{historyList.length} bản ghi</span>
              </div>

              {historyLoading ? (
                <div className="p-10 text-center text-slate-500 text-xs">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1B4498] mx-auto mb-2" />
                  Đang tải lịch sử điểm danh...
                </div>
              ) : historyList.length === 0 ? (
                <div className="p-10 text-center text-slate-500 text-xs">
                  Bạn chưa có dữ liệu điểm danh nào trên hệ thống.
                </div>
              ) : (
                <>
                  {/* Mobile History Cards (< md) */}
                  <div className="md:hidden p-3 space-y-3 bg-slate-50/40">
                    {historyList.map((row) => (
                      <div key={row.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[15px] font-bold text-slate-900 leading-snug">{row.ten_mon}</div>
                            <div className="text-[13px] font-mono text-slate-500 mt-0.5">{row.ma_lhp}</div>
                          </div>
                          {row.trang_thai === 'Present' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                              Có mặt
                            </span>
                          ) : row.trang_thai === 'Late' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                              Đi muộn
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                              Vắng
                            </span>
                          )}
                        </div>

                        <dl className="space-y-1.5 text-[13px] pt-2 border-t border-slate-100">
                          <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Ngày &amp; Ca học</dt>
                            <dd className="font-medium text-slate-800 text-right">
                              {formatDateVi(row.ngay_hoc)} • {row.ca_hoc}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Phòng học</dt>
                            <dd className="font-medium text-slate-800">{row.phong_hoc}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Giờ check-in</dt>
                            <dd className="font-mono font-semibold text-[#1B4498]">
                              {formatTimeVi(row.thoi_gian_checkin)}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Phương thức</dt>
                            <dd className="font-medium text-slate-800 text-right">
                              {row.phuong_thuc === 'FaceAI'
                                ? `Face AI${row.similarity_score ? ` (${(row.similarity_score * 100).toFixed(0)}%)` : ''}`
                                : 'GV duyệt thủ công'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>

                  {/* Desktop History Table (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-bold">
                          <th className="py-3 px-4">Môn học / LHP</th>
                          <th className="py-3 px-3">Ngày &amp; Ca học</th>
                          <th className="py-3 px-3">Phòng</th>
                          <th className="py-3 px-3">Giờ check-in</th>
                          <th className="py-3 px-3">Phương thức</th>
                          <th className="py-3 px-4">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyList.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{row.ten_mon}</div>
                              <div className="text-[11px] font-mono text-slate-500">{row.ma_lhp}</div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-semibold text-slate-800">{formatDateVi(row.ngay_hoc)}</div>
                              <div className="text-[11px] text-slate-500">{row.ca_hoc}</div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-slate-700 font-medium">
                              {row.phong_hoc}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-700">
                              {formatTimeVi(row.thoi_gian_checkin)}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1B4498] border border-blue-100">
                                {row.phuong_thuc === 'FaceAI'
                                  ? `Face AI${row.similarity_score ? ` (${(row.similarity_score * 100).toFixed(0)}%)` : ''}`
                                  : 'GV duyệt thủ công'}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {row.trang_thai === 'Present' ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Có mặt
                                </span>
                              ) : row.trang_thai === 'Late' ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Đi muộn
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  Vắng
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Hộp hướng dẫn quy trình chuẩn */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-bold text-[#1B4498] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Quy trình điểm danh chuẩn 3 lớp bảo mật
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                (1) Hệ thống xác định đúng các lớp học phần bạn đăng ký → (2) Giảng viên nhận diện khuôn mặt mở ca học → (3) Bạn nhấn vào ca đang mở để xác thực <strong>GPS giảng đường + Face AI</strong> (trong 15 phút đầu tính Đúng giờ, sau 15 phút tính Đi muộn).
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ====================================================================
           BƯỚC 2: TRẠM CAMERA FACE AI + GPS (ĐỒNG BỘ TONE TRẮNG - SLATE - #1B4498)
        ==================================================================== */
        <div className="space-y-4">
          {/* Tóm tắt ca học đang điểm danh */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  {activeSession.ma_lhp}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Unlock className="w-3 h-3" />
                  GV đã mở ca lúc {formatTimeVi(activeSession.teacher_checkin_at)}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {activeSession.ten_mon} — {activeSession.ten_lhp}
              </h2>
              <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-medium text-slate-700">{activeSession.ca_hoc}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  <span>Phòng <strong className="font-semibold text-slate-700">{activeSession.phong_hoc}</strong></span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>GV: <strong className="font-semibold text-slate-700">{activeSession.ten_giang_vien}</strong></span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMesh(!showMesh)}
                className={`px-3 py-2 min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  showMesh
                    ? 'bg-[#1B4498]/10 text-[#1B4498] border-[#1B4498]/25'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lưới 3D {showMesh ? 'Bật' : 'Tắt'}</span>
              </button>
              <button
                type="button"
                onClick={handleBackToList}
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại</span>
              </button>
            </div>
          </div>

          {/* Grid Camera + Giám sát 3 lớp */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Cột trái: Camera View */}
            <div className="lg:col-span-7 flex flex-col gap-3.5">
              <div
                className={`relative rounded-2xl overflow-hidden border transition-colors flex flex-col ${
                  isCameraActive
                    ? 'bg-slate-900 border-slate-300 shadow-md'
                    : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                <div
                  className={`relative aspect-[4/3] flex items-center justify-center overflow-hidden ${
                    isCameraActive ? 'bg-slate-900' : 'bg-slate-50/70'
                  }`}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover -scale-x-100 ${isCameraActive ? 'block' : 'hidden'}`}
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${isCameraActive ? 'block' : 'hidden'}`}
                  />

                  {!isCameraActive && (
                    <div className="w-full h-full p-4 sm:p-6 flex items-center justify-center">
                      <div className="w-full h-full rounded-xl border-2 border-dashed border-slate-200 bg-white/80 flex flex-col items-center justify-center text-center p-5 gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-[#1B4498]/10 border border-[#1B4498]/15 flex items-center justify-center text-[#1B4498]">
                          <Camera className="w-7 h-7" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">Sẵn sàng mở Camera điểm danh</p>
                          <p className="text-xs text-slate-500 max-w-sm mt-1 leading-relaxed">
                            Bấm <strong className="text-slate-700">Bật Camera Điểm Danh</strong> để hệ thống quét khuôn mặt bằng YuNet + ArcFace và đối soát tọa độ GPS phòng học.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {isSubmitting && (
                    <div className="absolute inset-0 bg-slate-900/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white z-20">
                      <Loader2 className="w-9 h-9 animate-spin text-white" />
                      <p className="text-xs font-bold tracking-wide text-slate-100 text-center px-4">
                        Đang đối soát khuôn mặt ArcFace &amp; GPS...
                      </p>
                    </div>
                  )}
                </div>

                {/* Trên < sm: thanh pill nằm dưới video; từ sm+ nổi gọn trên khung video khi camera đang mở */}
                {isCameraActive && (
                  <div className="sm:absolute sm:top-3 sm:left-3 sm:right-3 z-10 pointer-events-none px-3 py-2.5 sm:p-0 bg-slate-900 sm:bg-transparent border-t border-slate-800 sm:border-t-0 flex items-center justify-between gap-2 flex-wrap">
                    <div className="backdrop-blur-md px-3 py-1.5 rounded-full bg-slate-900/75 border border-white/15 text-white flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          gpsStatus.isWithinRange ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                        }`}
                      />
                      <span className="text-[11px] sm:text-xs font-semibold">{autoStatusText}</span>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase backdrop-blur-md border shrink-0 ${
                        gpsStatus.isWithinRange
                          ? 'bg-slate-900/75 text-emerald-300 border-emerald-400/30'
                          : 'bg-slate-900/80 text-rose-300 border-rose-400/40'
                      }`}
                    >
                      {gpsStatus.isWithinRange ? 'GPS Đạt • Sẵn sàng' : 'GPS Ngoài phạm vi'}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                {!isCameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={cameraLoading || !activeSession.can_checkin}
                    className="flex-1 min-w-[200px] py-3 px-4 min-h-[46px] rounded-xl font-bold bg-[#1B4498] hover:bg-[#153578] text-white flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer text-sm disabled:opacity-50"
                  >
                    {cameraLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                    <span>Bật Camera Điểm Danh (Tự Động)</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={executeCheckin}
                      disabled={isSubmitting || !gpsStatus.isWithinRange}
                      className={`flex-1 min-w-[210px] py-3 px-4 min-h-[46px] rounded-xl font-bold text-white flex items-center justify-center gap-2 shadow-sm transition-colors text-sm ${
                        !gpsStatus.isWithinRange
                          ? 'bg-slate-400 cursor-not-allowed'
                          : 'bg-[#1B4498] hover:bg-[#153578] cursor-pointer'
                      }`}
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : !gpsStatus.isWithinRange ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <ScanFace className="w-4 h-4" />
                      )}
                      <span>
                        {!gpsStatus.isWithinRange
                          ? `Khóa Điểm Danh (${gpsStatus.distanceMeters != null ? gpsStatus.distanceMeters + 'm' : 'Chờ GPS'})`
                          : 'Xác Thực & Điểm Danh Ngay'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="w-full sm:w-auto py-3 px-5 min-h-[46px] rounded-xl font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer text-sm inline-flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      <span>Tắt Camera</span>
                    </button>
                  </>
                )}
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span className="font-medium leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {/* Thanh điểm danh dự phòng khi Camera gặp sự cố */}
              {activeSessionFallback?.trang_thai === 'PENDING' ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Đã gửi điểm danh sự cố camera lúc {formatTimeVi(activeSessionFallback.submitted_at)} — Đang chờ Giảng viên / Admin duyệt
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Mốc thời gian &amp; GPS hợp lệ ({activeSessionFallback.distance_meters}m) của bạn đã được chốt. Bạn sẽ nhận thông báo Firebase ngay khi được phê duyệt.
                  </p>
                </div>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600">
                    Camera gặp sự cố / không quét được khuôn mặt?
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFallbackModal(true)}
                    disabled={!activeSession.can_checkin}
                    className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 text-[#1B4498] border border-slate-200 hover:border-blue-300 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Điểm danh dự phòng (Chụp ảnh + Lý do)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Cột phải: Kiểm soát 3 lớp (Nền trắng sạch đồng bộ giao diện SmartEdu) */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-extrabold tracking-wider uppercase text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#1B4498]" />
                    Kiểm soát 3 Lớp Bảo Mật
                  </h3>
                  <button
                    type="button"
                    onClick={handleRefreshGpsAll}
                    disabled={gpsLoading}
                    className="text-[11px] font-semibold text-slate-600 hover:text-[#1B4498] bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${gpsLoading ? 'animate-spin text-[#1B4498]' : ''}`} />
                    Làm mới GPS
                  </button>
                </div>

                {/* 3 Checkpoints — Trung tính + chỉ nhấn màu nhẹ theo trạng thái */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[10px] text-slate-500 font-bold uppercase">1. GV Mở Ca</div>
                    <div className="text-xs font-extrabold text-emerald-700 mt-0.5">Đã mở</div>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      gpsStatus.isWithinRange
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-rose-50/70 border-rose-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase text-slate-500">2. GPS</div>
                    <div
                      className={`text-xs font-extrabold mt-0.5 ${
                        gpsStatus.isWithinRange ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {gpsStatus.isWithinRange ? 'Hợp lệ' : 'Ngoài vùng'}
                    </div>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      faceDetected
                        ? 'bg-blue-50/70 border-blue-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase text-slate-500">3. Face AI</div>
                    <div className={`text-xs font-extrabold mt-0.5 ${faceDetected ? 'text-[#1B4498]' : 'text-slate-500'}`}>
                      {faceDetected ? 'Đã bắt nét' : 'Chờ quét'}
                    </div>
                  </div>
                </div>

                {/* GPS Banner — Tinted nhẹ, dễ đọc */}
                <div
                  className={`p-3.5 rounded-xl border text-xs flex flex-col gap-1 ${
                    gpsStatus.isWithinRange
                      ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50/60 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {gpsStatus.isWithinRange ? (
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>
                      {gpsStatus.isWithinRange
                        ? 'Đủ điều kiện vị trí giảng đường'
                        : 'Vị trí không hợp lệ — Ngoài bán kính cho phép'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{gpsStatus.message}</p>
                </div>

                {/* Thanh chọn chế độ vị trí GPS — Segmented Control đơn sắc sạch sẽ */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold flex items-center gap-1.5 text-slate-700">
                      <Navigation className="w-3.5 h-3.5 text-slate-400" /> Chế độ vị trí GPS:
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 font-medium">
                      {coords?.label || (simulationMode === 'real' ? 'GPS Trình duyệt' : simulationMode)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/60 text-[11px]">
                    <button
                      type="button"
                      onClick={() => switchMode('real')}
                      className={`py-2 px-2 min-h-[36px] rounded-lg font-semibold transition-all cursor-pointer ${
                        simulationMode === 'real'
                          ? 'bg-white text-[#1B4498] font-bold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      GPS Thật
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('campus')}
                      className={`py-2 px-2 min-h-[36px] rounded-lg font-semibold transition-all cursor-pointer ${
                        simulationMode === 'campus'
                          ? 'bg-white text-[#1B4498] font-bold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Tại Trường
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('remote')}
                      className={`py-2 px-2 min-h-[36px] rounded-lg font-semibold transition-all cursor-pointer ${
                        simulationMode === 'remote'
                          ? 'bg-white text-rose-700 font-bold shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Ngoài Trường
                    </button>
                  </div>
                </div>

                {/* Telemetry — Gộp 1 khối phẳng, chữ tối rõ nét */}
                <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 divide-y divide-slate-200/70 text-xs">
                  <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> Tọa độ thiết bị
                    </span>
                    <span className="font-mono text-slate-900 font-semibold">
                      {coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : 'Đang lấy...'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">Khoảng cách tới trường</span>
                    <span className={`font-mono font-bold ${gpsStatus.isWithinRange ? 'text-slate-900' : 'text-rose-600'}`}>
                      {gpsStatus.distanceMeters != null ? `${gpsStatus.distanceMeters} m` : '---'}
                      <span className="text-[11px] text-slate-400 font-normal ml-1">
                        (Tối đa {gpsConfig.allowedRadius}m)
                      </span>
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">Tư thế khuôn mặt</span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <span>{currentPoseInfo.icon}</span>
                      <span>{currentPoseInfo.text}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL XÁC NHẬN ĐIỂM DANH THÀNH CÔNG ─────────────────────────── */}
      {checkinSuccessData && createPortal(
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white text-slate-900 w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-2xl shadow-2xl border border-slate-200 flex flex-col items-center text-center gap-4 relative animate-dropdown-in">
            <button
              type="button"
              onClick={() => {
                setCheckinSuccessData(null);
                handleBackToList();
              }}
              aria-label="Đóng"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shrink-0">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  checkinSuccessData.trang_thai === 'Late'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {checkinSuccessData.trang_thai === 'Late'
                  ? 'Điểm danh thành công (Đi muộn)'
                  : 'Xác thực Điểm danh Đúng giờ'}
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 mt-2">
                {checkinSuccessData.sinh_vien || studentInfo?.ho_ten || 'Sinh viên'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Đã ghi nhận vào hệ thống điểm danh Face AI + GPS
              </p>
            </div>

            <div className="w-full bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5 shrink-0">
                  <BookOpen className="w-3.5 h-3.5 text-slate-400" /> Học phần:
                </span>
                <span className="font-bold text-slate-900 text-right">
                  {checkinSuccessData.mon_hoc || activeSession?.ten_mon}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5 shrink-0">
                  <Building className="w-3.5 h-3.5 text-slate-400" /> Phòng / Ca:
                </span>
                <span className="font-bold text-slate-900 text-right">
                  {checkinSuccessData.phong_hoc || activeSession?.phong_hoc} • {checkinSuccessData.ca_hoc || activeSession?.ca_hoc}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Thời gian:
                </span>
                <span className="font-mono font-bold text-[#1B4498]">
                  {formatTimeVi(checkinSuccessData.thoi_gian)} • {new Date().toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 flex items-center gap-1.5 shrink-0">
                  <Award className="w-3.5 h-3.5 text-slate-400" /> Độ khớp ArcFace:
                </span>
                <span className="font-mono font-extrabold text-emerald-600">
                  {((checkinSuccessData.similarityScore || 0.95) * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="w-full flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCheckinSuccessData(null);
                  handleBackToList();
                }}
                className="flex-1 min-w-[150px] py-2.5 px-4 min-h-[44px] rounded-xl font-bold bg-[#1B4498] hover:bg-blue-800 text-white transition-colors cursor-pointer text-xs"
              >
                Về danh sách lớp học
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheckinSuccessData(null);
                  handleBackToList();
                  setActiveTab('history');
                }}
                className="py-2.5 px-4 min-h-[44px] rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer text-xs inline-flex items-center justify-center gap-1"
              >
                <span>Lịch sử</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      <FallbackAttendanceModal
        isOpen={showFallbackModal}
        onClose={() => setShowFallbackModal(false)}
        role="student"
        actionType="checkin"
        sessionLabel={activeSession ? `${activeSession.ten_mon} — ${activeSession.ca_hoc}` : ''}
        gpsStatus={gpsStatus}
        coords={coords}
        gpsConfig={gpsConfig}
        gpsLoading={gpsLoading}
        onRefreshGps={handleRefreshGpsAll}
        onSubmit={handleStudentFallbackSubmit}
      />
    </div>
  );
}
