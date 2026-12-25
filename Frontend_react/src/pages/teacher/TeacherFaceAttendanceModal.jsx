import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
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
  UserCheck,
  Users,
  X,
  User,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Building,
  Award,
  Zap,
  BookOpen,
  Calendar,
  Layers,
  ArrowRight,
  Search,
  Check,
  Sliders,
  AlertTriangle
} from 'lucide-react';
import { teacherService } from '../../services/teacherService';
import { useGeolocation } from '../../hooks/useGeolocation';
import FallbackAttendanceModal from '../../components/attendance/FallbackAttendanceModal';
import toast from '../../utils/notify';
import {
  checkGpsInRange,
  DEFAULT_CAMPUS_LAT,
  DEFAULT_CAMPUS_LNG,
  DEFAULT_ALLOWED_RADIUS
} from '../../utils/gpsHelper';

export default function TeacherFaceAttendanceModal({ session, onClose, onRefresh }) {
  // Tab 1: 'teacher' (Giảng viên vào giờ/tan ca) | Tab 2: 'student' (Giảng viên điểm danh cho SV gặp sự cố)
  const [activeTab, setActiveTab] = useState('teacher');
  const [actionType, setActionType] = useState('checkin');

  // Danh sách sinh viên của lớp học phần này
  const [attendees, setAttendees] = useState([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [studentFilter, setStudentFilter] = useState('all'); // 'all' | 'absent' | 'present'

  // Thông tin giảng viên hiện tại
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [sessionGhiChu, setSessionGhiChu] = useState(null);

  // Cấu hình GPS khuôn viên & định vị thực tế (bắt buộc cho mở lớp / tan ca / điểm danh SV)
  const [gpsConfig, setGpsConfig] = useState({
    campusName: 'Trường Đại học Nguyễn Trãi',
    campusLat: DEFAULT_CAMPUS_LAT,
    campusLng: DEFAULT_CAMPUS_LNG,
    allowedRadius: DEFAULT_ALLOWED_RADIUS
  });
  const {
    coords,
    error: gpsError,
    loading: gpsLoading,
    simulationMode,
    switchMode,
    refreshLocation
  } = useGeolocation('real', gpsConfig);

  const gpsStatus = useMemo(() => checkGpsInRange(coords, gpsConfig), [coords, gpsConfig]);
  const coordsRef = useRef(coords);
  const gpsStatusRef = useRef(gpsStatus);
  useEffect(() => { coordsRef.current = coords; }, [coords]);
  useEffect(() => { gpsStatusRef.current = gpsStatus; }, [gpsStatus]);

  const fetchGpsConfig = useCallback(async () => {
    try {
      const res = await teacherService.getGpsConfig();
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

  // Camera & Face AI State
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [showMesh, setShowMesh] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);
  const [currentPoseInfo, setCurrentPoseInfo] = useState({ icon: '👤', text: 'Chờ camera...' });
  const [autoStatusText, setAutoStatusText] = useState('Đang quét tìm khuôn mặt...');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Kết quả sau khi nhận diện thành công
  const [successResult, setSuccessResult] = useState(null);
  // Modal điểm danh dự phòng khi camera gặp sự cố (Chụp ảnh + Lý do + GPS -> Admin duyệt)
  const [showFallbackModal, setShowFallbackModal] = useState(false);

  const handleTeacherFallbackSubmit = async ({ file, reason, actionType: act, latitude, longitude }) => {
    const fd = new FormData();
    fd.append('evidence_image', file, file.name || `teacher_fallback_${Date.now()}.jpg`);
    fd.append('action_type', act || actionType);
    fd.append('reason', reason);
    fd.append('latitude', String(latitude));
    fd.append('longitude', String(longitude));

    const res = await teacherService.teacherFallbackCheckin(session.id, fd);
    if (!res?.success) {
      throw new Error(res?.message || 'Không thể gửi điểm danh dự phòng.');
    }
    setShowFallbackModal(false);
    setErrorMsg('');
    toast.success(res.message || 'Đã mở/đóng ca tạm và gửi minh chứng tới Admin duyệt!');
    setSuccessResult({
      type: 'teacher',
      actionType: act || actionType,
      data: res.data,
      message: res.message
    });
    fetchSessionDetails();
    if (onRefresh) onRefresh();
  };

  // Kiểm tra trạng thái đã đăng ký khuôn mặt trong database
  const isTeacherFaceRegistered = Boolean(
    teacherProfile?.has_face_registered === 1 ||
    teacherProfile?.has_face_registered === true ||
    teacherProfile?.has_face_registered ||
    teacherProfile?.face_embedding
  );
  const isSelectedStudentFaceRegistered = Boolean(
    selectedStudent?.has_face_registered === 1 ||
    selectedStudent?.has_face_registered === true ||
    selectedStudent?.has_face_registered ||
    selectedStudent?.face_embedding
  );

  // Refs giữ trạng thái mới nhất để vòng lặp 60 FPS không bị stale closure
  const activeTabRef = useRef(activeTab);
  const actionTypeRef = useRef(actionType);
  const teacherProfileRef = useRef(teacherProfile);
  const selectedStudentRef = useRef(selectedStudent);
  const successResultRef = useRef(successResult);
  const isSubmittingRef = useRef(isSubmitting);
  const errorMsgRef = useRef(errorMsg);
  const executeRecognitionRef = useRef(null);

  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);
  useEffect(() => { actionTypeRef.current = actionType; }, [actionType]);
  useEffect(() => { teacherProfileRef.current = teacherProfile; }, [teacherProfile]);
  useEffect(() => { selectedStudentRef.current = selectedStudent; }, [selectedStudent]);
  useEffect(() => { successResultRef.current = successResult; }, [successResult]);
  useEffect(() => { isSubmittingRef.current = isSubmitting; }, [isSubmitting]);
  useEffect(() => { errorMsgRef.current = errorMsg; }, [errorMsg]);

  // Video & Canvases cho Biometric HUD 60 FPS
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

  // Tự động trigger khi ổn định
  const stableFaceCountRef = useRef(0);
  const isExecutingAutoRef = useRef(false);
  const cooldownUntilRef = useRef(0);

  // 1. Tải danh sách sinh viên & thông tin buổi học
  const fetchSessionDetails = useCallback(async () => {
    if (!session?.id) return;
    try {
      setLoadingAttendees(true);
      const res = await teacherService.getSessionAttendance(session.id);
      if (res?.success && res?.data) {
        setAttendees(res.data.attendees || []);
        
        // Phân tích ghi_chu để lấy trạng thái checkin/checkout của giảng viên
        const currentSession = res.data.session || session;
        if (currentSession.ghi_chu) {
          try {
            const parsed = JSON.parse(currentSession.ghi_chu);
            setSessionGhiChu(parsed);
          } catch (e) {
            setSessionGhiChu({ text: currentSession.ghi_chu });
          }
        }
      }
    } catch (err) {
      console.warn('Lỗi tải thông tin sinh viên:', err.message);
    } finally {
      setLoadingAttendees(false);
    }
  }, [session?.id]);

  // 2. Lấy thông tin giảng viên đang đăng nhập
  const fetchTeacherProfile = useCallback(async () => {
    try {
      const res = await teacherService.getMyProfile();
      if (res?.success && res?.data) {
        setTeacherProfile(res.data);
      }
    } catch (err) {
      console.warn('Lỗi tải thông tin giảng viên:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchSessionDetails();
    fetchTeacherProfile();

    // Tạo canvas nhỏ để xử lý ảnh nhẹ (320x240)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 320;
    pCanvas.height = 240;
    processCanvasRef.current = pCanvas;

    // Tự động bật camera khi mở modal
    startCamera();

    return () => {
      stopCamera();
    };
  }, [fetchSessionDetails, fetchTeacherProfile]);

  // Điều khiển Camera
  const startCamera = async () => {
    setCameraLoading(true);
    setErrorMsg('');
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
    cooldownUntilRef.current = Date.now() + 1000;
    setAutoStatusText('Đang khởi động camera AI...');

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

  const stopCamera = () => {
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
  };

  // ── VÒNG LẶP REALTIME BIOMETRIC HUD 60 FPS ───────────────────────
  const FACE_AI_URL = (import.meta.env.VITE_FACE_AI_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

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

        // Gửi khung hình nhỏ (320x240, 50% JPEG) để phát hiện khuôn mặt realtime (~85ms; tự lùi 2s nếu mất kết nối)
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

        // Vẽ Overlay 60 FPS với LERP mượt mà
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
    const scaledBoxX = canvasW - (rawBox.x * scaleX + scaledBoxW); // Mirror X do lật camera
    const scaledBoxY = rawBox.y * scaleY;

    targetBoxRef.current = {
      x: scaledBoxX,
      y: scaledBoxY,
      width: scaledBoxW,
      height: scaledBoxH
    };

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

    const curTab = activeTabRef.current;
    const curTeacher = teacherProfileRef.current;
    const curStudent = selectedStudentRef.current;
    // Nếu vừa có kết quả thành công thì không hiển thị cảnh báo lỗi hoặc quét lại
    if (successResultRef.current) {
      setAutoStatusText('✓ Điểm danh thành công!');
      return;
    }

    const isCurTeacherReg = Boolean(
      curTeacher?.has_face_registered === 1 ||
      curTeacher?.has_face_registered === true ||
      curTeacher?.has_face_registered ||
      curTeacher?.face_embedding
    );

    // 1. Kiểm tra nếu chưa có khuôn mặt trong hệ thống thì thông báo ngay
    if (curTab === 'teacher') {
      if (curTeacher && !isCurTeacherReg) {
        setAutoStatusText('⚠️ Giảng viên chưa có khuôn mặt trong CSDL');
        const msg = `Chưa có dữ liệu khuôn mặt: Giảng viên ${curTeacher.ho_ten || ''} (${curTeacher.ma_gv || ''}) chưa đăng ký khuôn mặt trên hệ thống (FACE AI: Chưa quét). Vui lòng đăng ký trước!`;
        if (errorMsgRef.current !== msg) {
          errorMsgRef.current = msg;
          setErrorMsg(msg);
        }
        return;
      }
    } else if (curTab === 'student') {
      if (curStudent) {
        const isCurStudentReg = Boolean(
          curStudent.has_face_registered === 1 ||
          curStudent.has_face_registered === true ||
          curStudent.has_face_registered ||
          curStudent.face_embedding
        );
        if (!isCurStudentReg) {
          setAutoStatusText(`⚠️ Sinh viên ${curStudent.ho_ten} chưa có khuôn mặt`);
          const msg = `Chưa có dữ liệu khuôn mặt: Sinh viên ${curStudent.ho_ten} (${curStudent.ma_sv}) chưa đăng ký khuôn mặt trên hệ thống (FACE AI: Chưa quét).`;
          if (errorMsgRef.current !== msg) {
            errorMsgRef.current = msg;
            setErrorMsg(msg);
          }
          return;
        }
      }
    }

    // 1.5. Kiểm tra GPS Geofence trước khi tự động gửi nhận diện Face AI
    const curGps = gpsStatusRef.current;
    if (!curGps?.isWithinRange) {
      setAutoStatusText(
        curGps?.distanceMeters != null
          ? `⚠️ Ngoài phạm vi GPS (${curGps.distanceMeters}m > ${curGps.allowedRadius}m)`
          : '⚠️ Đang chờ định vị GPS hợp lệ...'
      );
      return;
    }

    // 2. Tự động nhận diện ngay lập tức khi phát hiện khuôn mặt ổn định (chỉ cần 2 frame)
    stableFaceCountRef.current += 1;
    if (
      stableFaceCountRef.current >= 2 &&
      Date.now() > cooldownUntilRef.current &&
      !isExecutingAutoRef.current &&
      !successResultRef.current &&
      !isSubmittingRef.current
    ) {
      if (curTab === 'teacher' && !isCurTeacherReg) {
        return;
      }
      if (curTab === 'student' && curStudent) {
        const isCurStudentReg = Boolean(
          curStudent.has_face_registered === 1 ||
          curStudent.has_face_registered === true ||
          curStudent.has_face_registered ||
          curStudent.face_embedding
        );
        if (!isCurStudentReg) return;
      }
      isExecutingAutoRef.current = true;
      if (executeRecognitionRef.current) {
        executeRecognitionRef.current();
      }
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
    const isCheckout = actionType === 'checkout';
    const mainColor = isCheckout ? '#f43f5e' : '#10b981'; // Rose hoặc Emerald neon
    const glowColor = isCheckout ? 'rgba(244, 63, 94, 0.45)' : 'rgba(16, 185, 129, 0.45)';

    ctx.save();

    // 1. 3D WIREFRAME MESH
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

    // 2. CORNER BRACKETS
    const cornerLength = Math.min(box.width, box.height) * 0.22;
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 10;
    ctx.lineCap = 'round';

    // Top-left
    ctx.beginPath();
    ctx.moveTo(box.x, box.y + cornerLength);
    ctx.lineTo(box.x, box.y);
    ctx.lineTo(box.x + cornerLength, box.y);
    ctx.stroke();

    // Top-right
    ctx.beginPath();
    ctx.moveTo(box.x + box.width - cornerLength, box.y);
    ctx.lineTo(box.x + box.width, box.y);
    ctx.lineTo(box.x + box.width, box.y + cornerLength);
    ctx.stroke();

    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(box.x, box.y + box.height - cornerLength);
    ctx.lineTo(box.x, box.y + box.height);
    ctx.lineTo(box.x + cornerLength, box.y + box.height);
    ctx.stroke();

    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(box.x + box.width - cornerLength, box.y + box.height);
    ctx.lineTo(box.x + box.width, box.y + box.height);
    ctx.lineTo(box.x + box.width, box.y + box.height - cornerLength);
    ctx.stroke();

    // 3. FLOATING BADGE TRÊN ĐẦU
    const badgeText = activeTab === 'teacher' 
      ? `GIẢNG VIÊN • ${actionType === 'checkin' ? 'VÀO CA' : 'TAN CA'}` 
      : (selectedStudent ? `SV: ${selectedStudent.ho_ten} (${selectedStudent.ma_sv})` : 'CHỌN SV ĐỂ ĐIỂM DANH');
    
    ctx.font = 'bold 12px Inter, sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const badgeW = textWidth + 24;
    const badgeH = 24;
    const badgeX = box.x + (box.width - badgeW) / 2;
    const badgeY = Math.max(10, box.y - 32);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 0;
    ctx.fillText(badgeText, badgeX + 12, badgeY + 16);

    ctx.restore();
  };

  // ── THỰC THI NHẬN DIỆN VÀ ĐIỂM DANH (CHECK-IN / CHECK-OUT) ──────
  const executeRecognition = async () => {
    if (!videoRef.current || isSubmittingRef.current) return;

    const curTab = activeTabRef.current;
    const curAction = actionTypeRef.current;
    const curTeacher = teacherProfileRef.current;
    const curStudent = selectedStudentRef.current;
    const isCurTeacherReg = Boolean(curTeacher?.has_face_registered || curTeacher?.face_embedding);

    if (curTab === 'teacher') {
      if (!isCurTeacherReg) {
        setErrorMsg(`Giảng viên ${curTeacher?.ho_ten || ''} (${curTeacher?.ma_gv || ''}) chưa có dữ liệu khuôn mặt trong cơ sở dữ liệu (FACE AI: Chưa quét). Vui lòng vào phân hệ "Đăng ký khuôn mặt" để hoàn tất đăng ký trước.`);
        isExecutingAutoRef.current = false;
        return;
      }
    }

    if (curTab === 'student' && curStudent) {
      const isCurStudentReg = Boolean(curStudent.has_face_registered || curStudent.face_embedding);
      if (!isCurStudentReg) {
        setErrorMsg(`Sinh viên ${curStudent.ho_ten} (${curStudent.ma_sv}) chưa có dữ liệu khuôn mặt trên hệ thống (FACE AI: Chưa quét).`);
        isExecutingAutoRef.current = false;
        return;
      }
    }

    const curCoords = coordsRef.current;
    const curGps = gpsStatusRef.current;
    if (!curGps?.isWithinRange || curCoords?.latitude == null || curCoords?.longitude == null) {
      setErrorMsg(curGps?.message || 'Vị trí không hợp lệ! Chưa xác định được tọa độ GPS tại địa điểm được gắn trong Admin.');
      isExecutingAutoRef.current = false;
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setAutoStatusText('Đang tự động đối soát nhận diện khuôn mặt AI + GPS...');

    try {
      // 1. Chụp snapshot chất lượng cao từ video gốc
      const video = videoRef.current;
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = video.videoWidth || 640;
      snapCanvas.height = video.videoHeight || 480;
      const snapCtx = snapCanvas.getContext('2d');
      snapCtx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);

      const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Không thể tạo file ảnh từ camera.');

      const formData = new FormData();
      formData.append('frame', blob, `${curTab}_${Date.now()}.jpg`);
      formData.append('action_type', curAction);
      formData.append('latitude', String(curCoords.latitude));
      formData.append('longitude', String(curCoords.longitude));

      if (curTab === 'teacher') {
        // Giờ 1: Giảng viên điểm danh
        const res = await teacherService.teacherCheckin(session.id, formData);
        if (res?.success) {
          setErrorMsg('');
          errorMsgRef.current = '';
          setAutoStatusText('✓ Điểm danh giảng viên thành công!');
          setSuccessResult({
            type: 'teacher',
            actionType: curAction,
            data: res.data,
            message: res.message
          });
          // Refresh dữ liệu nền
          fetchSessionDetails();
          if (onRefresh) onRefresh();
        } else {
          throw new Error(res?.message || 'Nhận diện giảng viên không thành công.');
        }
      } else {
        // Giờ 2: Điểm danh trợ giúp sinh viên
        if (curStudent?.id || curStudent?.sinh_vien_id) {
          formData.append('sinh_vien_id', curStudent.id || curStudent.sinh_vien_id);
        }
        const res = await teacherService.studentFaceCheckin(session.id, formData);
        if (res?.success) {
          const sId = res.data?.sinh_vien_id || (curStudent && (curStudent.id || curStudent.sinh_vien_id));
          const foundStudent = attendees.find((a) => (a.sinh_vien_id === sId || a.id === sId));
          const matchedStudent = {
            ...(foundStudent || {}),
            ...(curStudent || {}),
            id: sId,
            sinh_vien_id: sId,
            ho_ten: res.data?.ho_ten || curStudent?.ho_ten || foundStudent?.ho_ten,
            ma_sv: res.data?.ma_sv || curStudent?.ma_sv || foundStudent?.ma_sv,
            ten_lop: res.data?.ten_lop || curStudent?.ten_lop || foundStudent?.ten_lop,
            has_face_registered: true,
            trang_thai: 'Present'
          };
          setSelectedStudent(matchedStudent);
          setErrorMsg('');
          errorMsgRef.current = '';
          setAutoStatusText(`✓ Điểm danh thành công cho ${matchedStudent.ho_ten}!`);
          setSuccessResult({
            type: 'student',
            actionType: curAction,
            student: matchedStudent,
            data: res.data,
            message: res.message
          });
          // Cập nhật trạng thái sinh viên ngay lập tức trong danh sách
          setAttendees((prev) =>
            prev.map((a) => {
              if (a.sinh_vien_id === sId || a.id === sId) {
                return { ...a, trang_thai: 'Present', phuong_thuc: 'FaceAI', has_face_registered: 1, thoi_gian_checkin: new Date().toISOString() };
              }
              return a;
            })
          );
          if (onRefresh) onRefresh();
        } else {
          throw new Error(res?.message || 'Nhận diện sinh viên không thành công.');
        }
      }
    } catch (err) {
      console.error('Lỗi nhận diện:', err);
      const errMsg = err.response?.data?.message || err.message || 'Lỗi xử lý đối soát nhận diện khuôn mặt.';
      setErrorMsg(errMsg);
      setAutoStatusText(errMsg);
      cooldownUntilRef.current = Date.now() + 3500;
    } finally {
      setIsSubmitting(false);
      isExecutingAutoRef.current = false;
    }
  };

  useEffect(() => {
    executeRecognitionRef.current = executeRecognition;
  });

  // Reset để nhận diện tiếp cho người khác
  const handleResetForNext = () => {
    setSuccessResult(null);
    setErrorMsg('');
    errorMsgRef.current = '';
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
    cooldownUntilRef.current = Date.now() + 1200;
    if (activeTab === 'student') {
      setSelectedStudent(null);
    }
  };

  // Chọn sinh viên và kiểm tra khuôn mặt ngay
  const handleSelectStudent = (sv) => {
    setSelectedStudent(sv);
    const isReg = Boolean(
      sv.has_face_registered === 1 ||
      sv.has_face_registered === true ||
      sv.has_face_registered ||
      sv.face_embedding
    );
    if (!isReg) {
      const msg = `Chưa có dữ liệu khuôn mặt: Sinh viên ${sv.ho_ten} (${sv.ma_sv}) chưa đăng ký khuôn mặt trên hệ thống (FACE AI: Chưa quét).`;
      setErrorMsg(msg);
      errorMsgRef.current = msg;
      setAutoStatusText(`⚠️ Sinh viên ${sv.ho_ten} chưa có khuôn mặt`);
    } else {
      setErrorMsg('');
      errorMsgRef.current = '';
      setAutoStatusText(`Sẵn sàng nhận diện cho ${sv.ho_ten}`);
      stableFaceCountRef.current = 0;
      cooldownUntilRef.current = Date.now() + 400;
    }
  };

  // Lọc danh sách sinh viên
  const filteredStudents = attendees.filter((sv) => {
    const nameMatch =
      !studentSearchTerm ||
      sv.ho_ten?.toLowerCase().includes(studentSearchTerm.toLowerCase()) ||
      sv.ma_sv?.toLowerCase().includes(studentSearchTerm.toLowerCase());

    if (!nameMatch) return false;

    if (studentFilter === 'absent') {
      return sv.trang_thai === 'Absent' || !sv.trang_thai;
    }
    if (studentFilter === 'present') {
      return sv.trang_thai === 'Present' || sv.trang_thai === 'Late';
    }
    return true;
  });

  const presentCount = attendees.filter((a) => a.trang_thai === 'Present' || a.trang_thai === 'Late').length;
  const absentCount = attendees.length - presentCount;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6 bg-slate-900/75 backdrop-blur-md animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl xl:max-w-5xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* ── HEADER MODAL ────────────────────────────────────── */}
        <div className="bg-gradient-to-r from-[#1B4498] via-[#153578] to-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-start sm:items-center justify-between gap-3 border-b border-blue-900/50 shrink-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-blue-200 shadow-inner shrink-0">
              <ScanFace size={22} className="animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight text-white">
                  Xác Nhận Giờ Giảng Dạy & Trạm Điểm Danh AI
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Realtime YuNet + ArcFace
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-200 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span>{session.ma_mon ? `${session.ma_mon} - ${session.ten_mon}` : session.ten_mon}</span>
                <span className="opacity-50">•</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} className="text-blue-300 shrink-0" />
                  {session.phong_hoc || 'Phòng học NTU'}
                </span>
                <span className="opacity-50">•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} className="text-blue-300 shrink-0" />
                  {session.ca_hoc}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── SUB-HEADER: TÙY CHỌN CHỨC NĂNG & ACTION (CHECK-IN / CHECK-OUT) ── */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
          {/* Tabs chuyển chế độ */}
          <div className="flex flex-wrap items-center p-1 bg-slate-200/80 rounded-2xl gap-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('teacher');
                handleResetForNext();
              }}
              className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'teacher'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck size={15} className={activeTab === 'teacher' ? 'text-[#1B4498] shrink-0' : 'text-slate-400 shrink-0'} />
              <span>1. Giảng viên vào / tan ca</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('student');
                handleResetForNext();
              }}
              className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'student'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users size={15} className={activeTab === 'student' ? 'text-[#1B4498] shrink-0' : 'text-slate-400 shrink-0'} />
              <span>2. Điểm danh SV sự cố</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 shrink-0">
                {absentCount} vắng
              </span>
            </button>
          </div>

          {/* Toggle Check-in / Check-out */}
          <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-1.5 rounded-2xl border border-slate-200 shadow-sm w-full sm:w-auto justify-between sm:justify-start">
            <span className="text-xs text-slate-500 font-semibold shrink-0">Tác vụ:</span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setActionType('checkin')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  actionType === 'checkin'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <LogIn size={13} className="shrink-0" />
                <span>Check-in (Vào giờ)</span>
              </button>

              <button
                type="button"
                onClick={() => setActionType('checkout')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  actionType === 'checkout'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <LogOut size={13} className="shrink-0" />
                <span>Check-out (Tan ca)</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── BODY NỘI DUNG 2 CỘT ───────────────────────────────── */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* CỘT TRÁI: KHUNG CAMERA AI (Lg: 7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {/* Thanh trạng thái Geofence GPS bắt buộc */}
            <div
              className={`rounded-2xl border px-3.5 py-2.5 flex flex-col gap-2 text-xs ${
                gpsStatus.isWithinRange
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50/80 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Navigation
                    size={15}
                    className={`shrink-0 ${gpsStatus.isWithinRange ? 'text-emerald-600' : 'text-rose-600'}`}
                  />
                  <span className="font-bold truncate">
                    {gpsLoading
                      ? 'Đang lấy tọa độ GPS thiết bị...'
                      : gpsStatus.isWithinRange
                      ? `Vị trí hợp lệ (${gpsStatus.distanceMeters}m ≤ ${gpsConfig.allowedRadius}m • ${gpsConfig.campusName || 'Địa điểm Admin'})`
                      : gpsStatus.distanceMeters != null
                      ? `Vị trí không hợp lệ (${gpsStatus.distanceMeters}m > ${gpsConfig.allowedRadius}m)`
                      : 'Vị trí không hợp lệ — Chưa lấy được GPS'}
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => switchMode('real')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      simulationMode === 'real'
                        ? 'bg-[#1B4498] text-white'
                        : 'bg-white/80 text-slate-600 hover:bg-white border border-slate-200'
                    }`}
                  >
                    GPS Thật
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('campus')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      simulationMode === 'campus'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/80 text-slate-600 hover:bg-white border border-slate-200'
                    }`}
                    title="Mô phỏng đứng tại tọa độ Admin đã cấu hình"
                  >
                    Tại trường (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('remote')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      simulationMode === 'remote'
                        ? 'bg-rose-600 text-white'
                        : 'bg-white/80 text-slate-600 hover:bg-white border border-slate-200'
                    }`}
                  >
                    Ngoài trường
                  </button>
                  <button
                    type="button"
                    onClick={handleRefreshGpsAll}
                    className="p-1 rounded-lg bg-white/80 hover:bg-white text-slate-600 border border-slate-200 cursor-pointer"
                    title="Cập nhật lại cấu hình GPS từ Admin & định vị lại"
                  >
                    <RefreshCw size={12} className={gpsLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>
              {gpsError && simulationMode === 'real' && (
                <p className="text-[11px] text-rose-700">{gpsError}</p>
              )}
              {!gpsError && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-80">
                  <span className="truncate">Tâm: {gpsConfig.campusName || 'Khuôn viên đào tạo'}</span>
                  <span className="font-mono">
                    {coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : '---'}
                  </span>
                </div>
              )}
            </div>

            {/* Viewport Camera & HUD */}
            <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-800 shadow-inner group">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover transform -scale-x-100"
              />
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />

              {/* Lớp thông báo khi chưa bật camera */}
              {!isCameraActive && !cameraLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-slate-300 p-4 sm:p-6 text-center">
                  <Camera size={40} className="text-slate-500 mb-3" />
                  <p className="text-sm font-semibold text-white">Camera chưa được kích hoạt</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    Vui lòng cho phép quyền truy cập webcam để kích hoạt trạm quét Face AI 60 FPS.
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="mt-4 min-h-[42px] px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shadow-lg transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Camera size={15} />
                    <span>Bật Camera ngay</span>
                  </button>
                </div>
              )}

              {/* Lớp hiệu ứng loading camera */}
              {cameraLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 text-white">
                  <Loader2 size={36} className="animate-spin text-blue-400 mb-2" />
                  <p className="text-xs font-medium text-slate-300">Đang khởi tạo cảm biến nhận diện...</p>
                </div>
              )}

              {/* HUD Top Bar: Gọn gàng không chồng đè trên mobile */}
              {isCameraActive && (
                <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2 z-10">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700 text-white text-[10px] sm:text-xs font-medium shadow-md max-w-[180px] sm:max-w-none truncate">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                      <span className="truncate">{currentPoseInfo.icon} {currentPoseInfo.text}</span>
                    </div>

                    <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700 text-[11px] text-slate-300 font-mono shrink-0">
                      <span>YuNet: 85ms</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMesh(!showMesh)}
                    className={`px-2 sm:px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-semibold border backdrop-blur-md transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                      showMesh
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                        : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sliders size={11} className="shrink-0" />
                    <span className="hidden sm:inline">Lưới 3D Mesh</span>
                    <span className="sm:hidden">Mesh</span>
                  </button>
                </div>
              )}

              {/* Thông báo trạng thái đáy camera */}
              {isCameraActive && (
                <div className="absolute bottom-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2 bg-slate-950/75 backdrop-blur-md px-3 py-1.5 sm:py-2 rounded-xl border border-slate-800/80 text-[11px] sm:text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      (activeTab === 'teacher' && !isTeacherFaceRegistered) || (activeTab === 'student' && selectedStudent && !isSelectedStudentFaceRegistered)
                        ? 'bg-rose-500 animate-bounce'
                        : faceDetected 
                        ? 'bg-emerald-400' 
                        : 'bg-amber-400 animate-pulse'
                    }`} />
                    <span className="text-slate-200 font-medium truncate">
                      {activeTab === 'teacher' && !isTeacherFaceRegistered
                        ? '⚠️ Giảng viên chưa có khuôn mặt trong CSDL'
                        : activeTab === 'student' && selectedStudent && !isSelectedStudentFaceRegistered
                        ? `⚠️ Sinh viên ${selectedStudent.ho_ten} chưa có khuôn mặt`
                        : faceDetected
                        ? 'Đã phát hiện khuôn mặt (Tự động đối soát...)'
                        : autoStatusText}
                    </span>
                  </div>

                  <span className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${actionType === 'checkin' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {actionType === 'checkin' ? '🟢 VÀO CA' : '🔴 TAN CA'}
                  </span>
                </div>
              )}
            </div>

            {/* Thanh điều khiển nút chụp & reset */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                disabled={
                  !isCameraActive ||
                  isSubmitting ||
                  !gpsStatus.isWithinRange ||
                  (activeTab === 'teacher' && !isTeacherFaceRegistered) ||
                  (activeTab === 'student' && selectedStudent && !isSelectedStudentFaceRegistered)
                }
                onClick={executeRecognition}
                className={`flex-1 min-h-[44px] py-3 px-4 rounded-xl text-xs font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  !gpsStatus.isWithinRange ||
                  (activeTab === 'teacher' && !isTeacherFaceRegistered) ||
                  (activeTab === 'student' && selectedStudent && !isSelectedStudentFaceRegistered)
                    ? 'bg-slate-400 cursor-not-allowed shadow-none'
                    : actionType === 'checkin'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/20'
                    : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 shadow-rose-600/20'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin shrink-0" />
                    <span>Đang tự động đối soát dữ liệu AI + GPS...</span>
                  </>
                ) : !gpsStatus.isWithinRange ? (
                  <>
                    <MapPin size={16} className="shrink-0" />
                    <span>Khóa điểm danh: Ngoài phạm vi GPS cho phép</span>
                  </>
                ) : (
                  <>
                    <ScanFace size={16} className="shrink-0" />
                    <span>
                      {activeTab === 'teacher'
                        ? !isTeacherFaceRegistered
                          ? 'Chưa có Face AI (Cần đăng ký trước)'
                          : actionType === 'checkin'
                          ? 'Tự động nhận diện vào ca (Hoặc nhấn)'
                          : 'Tự động nhận diện tan ca (Hoặc nhấn)'
                        : !selectedStudent
                        ? 'Tự động quét & điểm danh SV'
                        : !isSelectedStudentFaceRegistered
                        ? 'SV chưa đăng ký Face AI'
                        : `Điểm danh tự động cho: ${selectedStudent.ho_ten}`}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={isCameraActive ? stopCamera : startCamera}
                className="min-h-[44px] py-3 px-3.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <Camera size={15} className="shrink-0" />
                <span>{isCameraActive ? 'Tắt Cam' : 'Bật Cam'}</span>
              </button>
            </div>

            {activeTab === 'teacher' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span className="text-slate-600">
                  Camera bị lỗi / không thể mở webcam?
                </span>
                <button
                  type="button"
                  onClick={() => setShowFallbackModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-[#1B4498] border border-slate-200 hover:border-blue-300 font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <AlertTriangle size={13} className="text-amber-500 shrink-0" />
                  <span>Điểm danh dự phòng (Chụp ảnh + Lý do)</span>
                </button>
              </div>
            )}

            {/* Lỗi nếu có */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 animate-shake">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span className="font-medium">{errorMsg}</span>
              </div>
            )}
          </div>

          {/* CỘT PHẢI: CHI TIẾT THEO TAB (Lg: 5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* THÔNG BÁO THÀNH CÔNG (POPUP KẾT QUẢ) */}
            {successResult && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 shadow-sm animate-fade-in">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
                    <CheckCircle2 size={20} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                      {successResult.actionType === 'checkin' ? 'Check-in thành công!' : 'Check-out thành công!'}
                    </h4>
                    <p className="text-[11px] text-emerald-700 font-medium">
                      {successResult.message}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-white/80 rounded-xl border border-emerald-100 text-xs space-y-1.5 text-slate-700 mb-3">
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="text-slate-500">Đối tượng:</span>
                    <span className="font-bold text-slate-900">
                      {successResult.type === 'teacher'
                        ? `Giảng viên ${successResult.data?.teacher_name || teacherProfile?.ho_ten}`
                        : `Sinh viên ${successResult.student?.ho_ten} (${successResult.student?.ma_sv})`}
                    </span>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span className="text-slate-500">Độ tin cậy Face AI:</span>
                    <span className="font-bold text-emerald-700">
                      {((successResult.data?.similarityScore || 0.95) * 100).toFixed(1)}%
                    </span>
                  </div>
                  {successResult.data?.distanceMeters != null && (
                    <div className="flex justify-between gap-1">
                      <span className="text-slate-500">Khoảng cách GPS:</span>
                      <span className="font-bold text-emerald-700 font-mono">
                        {successResult.data.distanceMeters}m (≤ {successResult.data.allowedRadius || gpsConfig.allowedRadius}m)
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-1">
                    <span className="text-slate-500">Thời gian:</span>
                    <span className="font-mono text-slate-800">
                      {new Date().toLocaleTimeString('vi-VN')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetForNext}
                  className="w-full min-h-[40px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm text-center"
                >
                  Tiếp tục thao tác
                </button>
              </div>
            )}

            {/* TAB 1: THÔNG TIN GIẢNG VIÊN VÀO GIỜ / TAN CA */}
            {activeTab === 'teacher' && (
              <div className="space-y-4">
                {/* Thẻ hồ sơ giảng viên */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-[#1B4498]/10 border border-[#1B4498]/20 text-[#1B4498] font-extrabold text-base flex items-center justify-center shadow-sm shrink-0">
                        {teacherProfile?.ho_ten ? teacherProfile.ho_ten.charAt(0) : 'GV'}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {teacherProfile?.ho_ten || 'Giảng viên'}
                        </h4>
                        <p className="text-xs text-slate-500">
                          Mã GV: <span className="font-mono font-semibold text-slate-700">{teacherProfile?.ma_gv || 'GV001'}</span>
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          Email: {teacherProfile?.email || 'giangvien@daihoc.edu.vn'}
                        </p>
                      </div>
                    </div>

                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                      isTeacherFaceRegistered
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}>
                      {isTeacherFaceRegistered ? '✓ Face AI: Đã có' : '⚠ Face AI: Chưa quét'}
                    </span>
                  </div>

                  {/* Cảnh báo nếu chưa đăng ký Face AI */}
                  {!isTeacherFaceRegistered && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1.5 animate-fade-in">
                      <div className="font-bold flex items-center gap-1.5 text-rose-900">
                        <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                        <span>Chưa có dữ liệu khuôn mặt trong cơ sở dữ liệu</span>
                      </div>
                      <p className="text-rose-700 text-[11px] leading-relaxed">
                        Tài khoản của bạn chưa được lưu mẫu vector khuôn mặt <b>(FACE AI: Chưa quét)</b>. Việc đăng ký dữ liệu khuôn mặt chỉ do <b>Quản trị viên (Admin / Phòng Đào tạo)</b> thực hiện — vui lòng liên hệ Quản trị viên để kích hoạt trước khi điểm danh vào giờ.
                      </p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">Check-in vào ca:</span>
                      <span className="font-bold text-slate-800">
                        {sessionGhiChu?.teacher_attendance?.checkin_at
                          ? new Date(sessionGhiChu.teacher_attendance.checkin_at).toLocaleTimeString('vi-VN')
                          : 'Chưa vào ca'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">Check-out tan ca:</span>
                      <span className="font-bold text-slate-800">
                        {sessionGhiChu?.teacher_attendance?.checkout_at
                          ? new Date(sessionGhiChu.teacher_attendance.checkout_at).toLocaleTimeString('vi-VN')
                          : 'Chưa tan ca'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hướng dẫn nhận diện */}
                <div className="p-4 rounded-2xl bg-[#1B4498]/5 border border-[#1B4498]/15 text-xs text-slate-900 space-y-2">
                  <h5 className="font-bold flex items-center gap-1.5 text-[#1B4498]">
                    <Sparkles size={14} className="text-[#1B4498] shrink-0" />
                    Chỉ dẫn nhận diện vào giờ giảng dạy
                  </h5>
                  <ul className="space-y-1.5 text-slate-600 list-disc list-inside">
                    <li>Nhìn thẳng trực diện vào camera và giữ cố định khoảng 1 giây.</li>
                    <li>Hệ thống sử dụng cảm biến nhận diện chống giả mạo (Anti-Spoofing).</li>
                    <li>Sau khi xác nhận vào ca, trạng thái buổi học sẽ chuyển sang <b>"Đang Điểm Danh"</b>.</li>
                    <li>Khi hết buổi học, vui lòng chuyển sang <b>Check-out</b> để xác nhận hoàn tất ca dạy.</li>
                  </ul>
                </div>
              </div>
            )}

            {/* TAB 2: ĐIỂM DANH SINH VIÊN GẶP SỰ CỐ */}
            {activeTab === 'student' && (
              <div className="space-y-3 flex-1 flex flex-col min-h-0">
                {/* Sinh viên đang được chọn */}
                {selectedStudent ? (
                  <div className="p-3 rounded-2xl bg-[#1B4498]/5 border border-[#1B4498]/20 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#1B4498] text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {selectedStudent.ho_ten ? selectedStudent.ho_ten.charAt(0) : 'SV'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 truncate">{selectedStudent.ho_ten}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white text-[#1B4498] border border-[#1B4498]/20">
                              {selectedStudent.ma_sv}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {selectedStudent.ten_lop || 'Lớp chuyên ngành'} • Trạng thái: {selectedStudent.trang_thai === 'Present' ? 'Đã có mặt' : 'Chưa điểm danh'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isSelectedStudentFaceRegistered
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {isSelectedStudentFaceRegistered ? '✓ Có Face AI' : '⚠ Chưa có khuôn mặt'}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudent(null);
                            setErrorMsg('');
                            errorMsgRef.current = '';
                            setAutoStatusText('Đang quét tìm khuôn mặt...');
                          }}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800 p-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
                        >
                          Bỏ chọn
                        </button>
                      </div>
                    </div>

                    {!isSelectedStudentFaceRegistered && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-2">
                        <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                        <span><b>Chưa có khuôn mặt:</b> Sinh viên {selectedStudent.ho_ten} ({selectedStudent.ma_sv}) chưa đăng ký khuôn mặt trên hệ thống (FACE AI: Chưa quét).</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#1B4498]/5 border border-[#1B4498]/20 text-slate-800 text-xs flex items-center gap-2.5">
                    <Sparkles size={16} className="shrink-0 text-[#1B4498]" />
                    <span><b>Chế độ AI tự động:</b> Sinh viên đứng trước camera để nhận diện tự động, hoặc nhấp chọn sinh viên gặp sự cố trong danh sách bên dưới.</span>
                  </div>
                )}

                {/* Ô tìm kiếm & Bộ lọc */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Tìm tên hoặc MSSV sinh viên..."
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-xs focus:outline-none focus:border-[#1B4498] focus:bg-white transition-colors"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setStudentFilter('all')}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        studentFilter === 'all' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Tất cả ({attendees.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentFilter('absent')}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        studentFilter === 'absent' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      Chưa có mặt ({absentCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentFilter('present')}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        studentFilter === 'present' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      Đã có mặt ({presentCount})
                    </button>
                  </div>
                </div>

                {/* Danh sách sinh viên cuộn mượt */}
                <div className="flex-1 overflow-y-auto max-h-[220px] space-y-1.5 pr-1">
                  {loadingAttendees ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      <Loader2 size={20} className="animate-spin mx-auto mb-1 text-[#1B4498]" />
                      <span>Đang nạp danh sách sinh viên...</span>
                    </div>
                  ) : filteredStudents.length === 0 ? (
                    <div className="py-6 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      Không tìm thấy sinh viên phù hợp
                    </div>
                  ) : (
                    filteredStudents.map((sv) => {
                      const isSelected = selectedStudent && (selectedStudent.sinh_vien_id === sv.sinh_vien_id || selectedStudent.id === sv.sinh_vien_id);
                      const isPresent = sv.trang_thai === 'Present' || sv.trang_thai === 'Late';

                      return (
                        <div
                          key={sv.sinh_vien_id || sv.id}
                          onClick={() => handleSelectStudent(sv)}
                          className={`p-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#1B4498]/5 border-[#1B4498] shadow-sm ring-1 ring-[#1B4498]'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${isPresent ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                              {sv.ho_ten ? sv.ho_ten.charAt(0) : 'S'}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 leading-snug truncate">{sv.ho_ten}</div>
                              <div className="text-[11px] text-slate-500 font-mono truncate">{sv.ma_sv} • {sv.ten_lop}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                Boolean(sv.has_face_registered || sv.face_embedding)
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-600 border-rose-200'
                              }`}
                            >
                              {Boolean(sv.has_face_registered || sv.face_embedding) ? '✓ Có Face' : '✗ Chưa có mặt'}
                            </span>

                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isPresent
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {isPresent ? 'Có mặt' : 'Vắng'}
                            </span>

                            {isSelected && (
                              <CheckCircle2 size={16} className="text-[#1B4498] shrink-0" />
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── FOOTER THÔNG TIN & TRẠNG THÁI CA HỌC ──────────────── */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Đã có mặt: <b className="text-slate-800">{presentCount}</b>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Chưa có mặt: <b className="text-slate-800">{absentCount}</b>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#1B4498]" />
              Tổng số SV: <b className="text-slate-800">{attendees.length}</b>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              Có Face AI: <b className="text-slate-800">{attendees.filter(a => a.has_face_registered || a.face_embedding).length}</b>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold transition-colors cursor-pointer"
            >
              Đóng cửa sổ
            </button>
          </div>
        </div>
      </div>

      <FallbackAttendanceModal
        isOpen={showFallbackModal}
        onClose={() => setShowFallbackModal(false)}
        role="teacher"
        actionType={actionType}
        sessionLabel={`${session?.ma_mon ? `${session.ma_mon} - ` : ''}${session?.ten_mon || ''} (${session?.ca_hoc || ''})`}
        gpsStatus={gpsStatus}
        coords={coords}
        gpsConfig={gpsConfig}
        gpsLoading={gpsLoading}
        onRefreshGps={handleRefreshGpsAll}
        onSubmit={handleTeacherFallbackSubmit}
      />
    </div>,
    document.body
  );
}
