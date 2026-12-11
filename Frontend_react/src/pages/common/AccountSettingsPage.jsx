import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Notification from '../../components/common/Notification';
import {
  Settings,
  KeyRound,
  Bell,
  Camera,
  CameraOff,
  Navigation,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  ScanFace,
  LayoutPanelLeft,
  Eye,
  EyeOff,
  Sparkles,
  Info,
  UserCircle2,
  RefreshCw,
  Sliders,
  Mail,
  Building2,
  GraduationCap,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import ChangePasswordModal from '../../components/auth/ChangePasswordModal';

const ROLE_PREFIX = {
  admin: 'admin',
  faculty_manager: 'faculty',
  teacher: 'teacher',
  student: 'student'
};

const BACKEND_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'
)
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

const FACE_AI_URL = (import.meta.env.VITE_FACE_AI_URL || 'http://localhost:8000').replace(/\/$/, '');
const AUTO_HOLD_MS = 2000; // Thời gian giữ yên khuôn mặt 2.0 giây trước khi tự động đối soát

const POSE_LABELS = {
  STRAIGHT: { icon: '👤', text: 'Nhìn thẳng' },
  TURN_LEFT: { icon: '👈', text: 'Quay trái' },
  TURN_RIGHT: { icon: '👉', text: 'Quay phải' },
  LOOK_UP: { icon: '👆', text: 'Ngước lên' },
  LOOK_DOWN: { icon: '👇', text: 'Cúi xuống' }
};

export default function AccountSettingsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = user?.role || 'student';
  const prefix = ROLE_PREFIX[role] || 'student';
  const supportsFaceTest = role === 'student' || role === 'teacher' || role === 'faculty_manager';

  const resolveInitialTab = () => {
    const q = searchParams.get('tab');
    if (q === 'face-test' && supportsFaceTest) return 'face-test';
    if (q === 'devices') return 'devices';
    return 'security';
  };

  const [activeTab, setActiveTab] = useState(resolveInitialTab);
  const [accountProfile, setAccountProfile] = useState(user?.profile || {});

  // Đổi mật khẩu
  const [pwForm, setPwForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwNotice, setPwNotice] = useState({ type: '', text: '' });
  const [showOtpModal, setShowOtpModal] = useState(false);

  // Thiết bị & Thông báo
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [cameraStatus, setCameraStatus] = useState({ state: 'idle', msg: 'Chưa kiểm tra' });
  const [gpsStatus, setGpsStatus] = useState({ state: 'idle', msg: 'Chưa kiểm tra' });
  const [sidebarCollapsedDefault, setSidebarCollapsedDefault] = useState(() => {
    try {
      return localStorage.getItem('smartedu_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  // Biometric HUD 60 FPS + Tự động nhận diện với thời gian giữ ổn định (2.0s)
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const processCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);

  const targetBoxRef = useRef(null);
  const currentBoxRef = useRef(null);
  const targetLandmarksRef = useRef(null);
  const currentLandmarksRef = useRef(null);
  const holdStartRef = useRef(null);
  const isExecutingRef = useRef(false);
  const scanCompletedRef = useRef(false);
  const runFaceTestRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [showMesh, setShowMesh] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);
  const [poseInfo, setPoseInfo] = useState({ icon: '👤', text: 'Chờ camera...' });
  const [holdProgress, setHoldProgress] = useState(0); // 0 -> 100
  const [hudStatusText, setHudStatusText] = useState('Đưa khuôn mặt vào khung hình để tự động nhận diện...');
  const [testingFace, setTestingFace] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testError, setTestError] = useState('');

  const hasFaceRegistered = Boolean(
    accountProfile?.has_face_registered === 1 ||
    accountProfile?.has_face_registered === true ||
    accountProfile?.face_embedding
  );

  // Refs tránh stale closure trong vòng lặp requestAnimationFrame 60 FPS
  const showMeshRef = useRef(showMesh);
  const hasFaceRegisteredRef = useRef(hasFaceRegistered);
  const testingFaceRef = useRef(testingFace);
  const testResultRef = useRef(testResult);
  const holdProgressRef = useRef(holdProgress);

  useEffect(() => { showMeshRef.current = showMesh; }, [showMesh]);
  useEffect(() => { hasFaceRegisteredRef.current = hasFaceRegistered; }, [hasFaceRegistered]);
  useEffect(() => { testingFaceRef.current = testingFace; }, [testingFace]);
  useEffect(() => { testResultRef.current = testResult; }, [testResult]);
  useEffect(() => { holdProgressRef.current = holdProgress; }, [holdProgress]);

  useEffect(() => {
    const q = searchParams.get('tab');
    if (q === 'face-test' && supportsFaceTest) setActiveTab('face-test');
    else if (q === 'devices') setActiveTab('devices');
    else if (q === 'security') setActiveTab('security');
  }, [searchParams, supportsFaceTest]);

  useEffect(() => {
    authService
      .getCurrentUser()
      .then((res) => {
        const payload = res?.success !== undefined ? res : res?.data;
        if (payload?.success && payload?.data?.profile) {
          setAccountProfile(payload.data.profile);
        }
      })
      .catch(() => {});

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((res) => {
          if (res.state === 'granted') setGpsStatus({ state: 'ok', msg: 'Đã cấp quyền GPS cho trình duyệt' });
          else if (res.state === 'denied') setGpsStatus({ state: 'error', msg: 'Đang bị chặn quyền GPS trong trình duyệt' });
        })
        .catch(() => {});
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    targetBoxRef.current = null;
    currentBoxRef.current = null;
    targetLandmarksRef.current = null;
    currentLandmarksRef.current = null;
    holdStartRef.current = null;
    isExecutingRef.current = false;
    setFaceDetected(false);
    setHoldProgress(0);
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);
  useEffect(() => {
    if (activeTab !== 'face-test') stopCamera();
  }, [activeTab, stopCamera]);

  const switchTab = (next) => {
    setActiveTab(next);
    setSearchParams(next === 'security' ? {} : { tab: next });
  };

  // --- Đổi mật khẩu ---
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwNotice({ type: '', text: '' });
    if (!pwForm.oldPassword || !pwForm.newPassword) {
      setPwNotice({ type: 'error', text: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.' });
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwNotice({ type: 'error', text: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwNotice({ type: 'error', text: 'Xác nhận mật khẩu mới không trùng khớp.' });
      return;
    }

    setPwSaving(true);
    try {
      const res = await authService.changePassword(pwForm.oldPassword, pwForm.newPassword);
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        setPwNotice({ type: 'success', text: payload.message || 'Đổi mật khẩu thành công!' });
        setPwForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      } else {
        setPwNotice({ type: 'error', text: payload?.message || 'Không thể đổi mật khẩu.' });
      }
    } catch (err) {
      setPwNotice({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi đổi mật khẩu.' });
    } finally {
      setPwSaving(false);
    }
  };

  // --- Thực thi đối soát Face AI 1:1 (Chỉ kiểm thử) ---
  const handleRunFaceTest = useCallback(async () => {
    if (!videoRef.current || isExecutingRef.current) return;
    isExecutingRef.current = true;
    setTestingFace(true);
    setTestError('');
    setHudStatusText('Đang trích xuất vector 512 chiều & đối soát ArcFace...');

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Không chụp được khung hình từ Camera.');

      const formData = new FormData();
      formData.append('frame', blob, `face_test_${Date.now()}.jpg`);

      const res = await authService.testFaceVerify(formData);
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success && payload?.data) {
        setTestResult(payload.data);
        scanCompletedRef.current = true;
        setHoldProgress(100);
        if (payload.data.isMatch) {
          setHudStatusText(`✓ Khớp chủ tài khoản ${payload.data.ho_ten} (${payload.data.similarityPercent}%)`);
        } else if (!payload.data.isFaceRegistered) {
          setHudStatusText('⚠️ Tài khoản chưa có dữ liệu khuôn mặt mẫu');
        } else {
          setHudStatusText(`✕ KHÔNG KHỚP KHUÔN MẶT (${payload.data.similarityPercent}%)`);
        }
      } else {
        throw new Error(payload?.message || 'Không thể thực hiện kiểm tra nhận diện.');
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Lỗi kết nối dịch vụ Face AI. Vui lòng kiểm tra server Face AI đã chạy.';
      setTestError(msg);
      setHudStatusText('⚠️ ' + msg);
      scanCompletedRef.current = true;
    } finally {
      setTestingFace(false);
      isExecutingRef.current = false;
    }
  }, []);

  useEffect(() => {
    runFaceTestRef.current = handleRunFaceTest;
  }, [handleRunFaceTest]);

  // Đặt lại để quét thử lại (tự động đếm 2s từ đầu)
  const handleResetTest = () => {
    setTestResult(null);
    setTestError('');
    scanCompletedRef.current = false;
    holdStartRef.current = null;
    isExecutingRef.current = false;
    setHoldProgress(0);
    setHudStatusText('Đưa khuôn mặt vào khung hình, giữ yên 2 giây để tự động nhận diện...');
  };

  // --- Xử lý kết quả phát hiện khuôn mặt (Bounding Box + 5 Landmarks + Pose) ---
  const handleDetectionResult = useCallback((data, canvasW, canvasH) => {
    if (!data || !data.face_detected || !data.bbox) {
      setFaceDetected(false);
      targetBoxRef.current = null;
      targetLandmarksRef.current = null;
      setPoseInfo({ icon: '👤', text: 'Đang tìm khuôn mặt...' });
      if (!scanCompletedRef.current && !testingFaceRef.current) {
        holdStartRef.current = null;
        setHoldProgress(0);
        setHudStatusText('Đưa khuôn mặt vào khung hình để tự động nhận diện...');
      }
      return;
    }

    setFaceDetected(true);
    const scaleX = canvasW / 320;
    const scaleY = canvasH / 240;

    // Lật ngang theo gương video (-scale-x-100)
    const boxW = data.bbox.width * scaleX;
    const boxH = data.bbox.height * scaleY;
    const boxX = canvasW - (data.bbox.x * scaleX + boxW);
    const boxY = data.bbox.y * scaleY;

    targetBoxRef.current = { x: boxX, y: boxY, width: boxW, height: boxH };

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

    const poseKey = data.pose?.pose || 'STRAIGHT';
    setPoseInfo(POSE_LABELS[poseKey] || { icon: '🎯', text: poseKey });

    if (scanCompletedRef.current || testingFaceRef.current || isExecutingRef.current) {
      return;
    }

    if (!hasFaceRegisteredRef.current) {
      setHudStatusText('⚠️ Tài khoản chưa có mẫu Face AI — Liên hệ Admin để đăng ký');
      return;
    }

    // Yêu cầu giữ yên khuôn mặt trong AUTO_HOLD_MS (2.0 giây) rồi mới tự động gửi đối soát
    const now = Date.now();
    if (!holdStartRef.current) {
      holdStartRef.current = now;
    }
    const elapsed = now - holdStartRef.current;
    const pct = Math.min(100, Math.round((elapsed / AUTO_HOLD_MS) * 100));
    const remainSec = Math.max(0, (AUTO_HOLD_MS - elapsed) / 1000).toFixed(1);
    setHoldProgress(pct);

    if (elapsed < AUTO_HOLD_MS) {
      setHudStatusText(`Đang giữ ổn định khuôn mặt... Tự động nhận diện sau ${remainSec}s`);
    } else if (!isExecutingRef.current && runFaceTestRef.current) {
      runFaceTestRef.current();
    }
  }, []);

  // --- Vẽ Biometric HUD 60 FPS (Bounding Box + Corner Brackets + 3D Wireframe Mesh + 5 Landmarks + Laser + Badge) ---
  const drawSmoothHUD = useCallback((overlay) => {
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
      const lerp = 0.38;
      currentBoxRef.current.x += (targetBox.x - currentBoxRef.current.x) * lerp;
      currentBoxRef.current.y += (targetBox.y - currentBoxRef.current.y) * lerp;
      currentBoxRef.current.width += (targetBox.width - currentBoxRef.current.width) * lerp;
      currentBoxRef.current.height += (targetBox.height - currentBoxRef.current.height) * lerp;
    }

    const box = currentBoxRef.current;
    const res = testResultRef.current;
    const isTesting = testingFaceRef.current;

    // Màu sắc phản hồi trực quan theo trạng thái nhận diện
    let mainColor = '#38bdf8'; // Sky neon khi đang giữ ổn định quét
    let glowColor = 'rgba(56, 189, 248, 0.42)';
    if (res) {
      if (res.isMatch) {
        mainColor = '#10b981'; // Emerald neon khi khớp
        glowColor = 'rgba(16, 185, 129, 0.45)';
      } else {
        mainColor = '#f43f5e'; // Rose neon khi KHÔNG khớp
        glowColor = 'rgba(244, 63, 94, 0.48)';
      }
    } else if (isTesting) {
      mainColor = '#3b82f6';
      glowColor = 'rgba(59, 130, 246, 0.45)';
    }

    ctx.save();

    // 1. 3D WIREFRAME MESH + 5-POINT FACIAL LANDMARKS
    if (showMeshRef.current && targetLandmarksRef.current) {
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
        const lLerp = 0.42;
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

      // Vẽ các nút lưới sinh trắc học
      const meshNodes = [foreheadMid, foreheadL, foreheadR, templeL, templeR, noseBridge, cheekL, cheekR, jawL, jawR, chin];
      ctx.fillStyle = glowColor;
      for (const node of meshNodes) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 2, 0, 2 * Math.PI);
        ctx.fill();
      }

      // Vẽ nổi bật 5 điểm Landmark chính (2 mắt, đầu mũi, 2 khóe miệng)
      const primaryLandmarks = [re, le, nose, mr, ml];
      ctx.fillStyle = mainColor;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 10;
      for (const pt of primaryLandmarks) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.6, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    // 2. BOUNDING BOX MẢNH + 4 GÓC NEON (CORNER BRACKETS)
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x, box.y, box.width, box.height);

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

    // 3. TIA LASER QUÉT KHI ĐANG ĐẾM GIỮ ỔN ĐỊNH HOẶC ĐANG ĐỐI SOÁT
    if (!res && (holdStartRef.current || isTesting)) {
      const sweepRatio = (Math.sin(Date.now() / 280) + 1) / 2;
      const laserY = box.y + box.height * (0.1 + sweepRatio * 0.8);
      const grad = ctx.createLinearGradient(box.x, laserY, box.x + box.width, laserY);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.5, mainColor);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(box.x + 6, laserY);
      ctx.lineTo(box.x + box.width - 6, laserY);
      ctx.stroke();
    }

    // 4. FLOATING BADGE PHÍA TRÊN BOUNDING BOX
    let badgeText = `ĐANG QUÉT • ${holdProgressRef.current}%`;
    if (isTesting) {
      badgeText = 'ĐANG ĐỐI SOÁT ARCFACE 512D...';
    } else if (res) {
      badgeText = res.isMatch
        ? `✓ ${res.ho_ten || 'ĐẠT CHUẨN'} • ${res.similarityPercent}%`
        : !res.isFaceRegistered
        ? '⚠ CHƯA CÓ MẪU FACE AI'
        : `✕ KHÔNG KHỚP • ${res.similarityPercent}%`;
    } else if (!hasFaceRegisteredRef.current) {
      badgeText = '⚠ CHƯA ĐĂNG KÝ FACE AI';
    }

    ctx.font = 'bold 12px Inter, sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const badgeW = textWidth + 24;
    const badgeH = 24;
    const badgeX = Math.max(8, Math.min(overlay.width - badgeW - 8, box.x + (box.width - badgeW) / 2));
    const badgeY = Math.max(10, box.y - 32);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(badgeText, badgeX + 12, badgeY + 16);

    ctx.restore();
  }, []);

  // --- Khởi chạy vòng lặp 60 FPS Tracking + Detection ---
  const startTrackingLoop = useCallback(() => {
    let lastDetectTime = 0;
    let isDetecting = false;

    const renderLoop = (timestamp) => {
      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;

      if (video && overlay && video.readyState >= 2) {
        if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
          overlay.width = video.videoWidth || 640;
          overlay.height = video.videoHeight || 480;
        }

        if (!isDetecting && timestamp - lastDetectTime > 160) {
          isDetecting = true;
          lastDetectTime = timestamp;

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
                      const data = await directRes.json();
                      handleDetectionResult(data, overlay.width, overlay.height);
                    } else {
                      handleDetectionResult(null, overlay.width, overlay.height);
                    }
                  } catch (_) {
                    handleDetectionResult(null, overlay.width, overlay.height);
                  } finally {
                    isDetecting = false;
                  }
                } else {
                  isDetecting = false;
                }
              },
              'image/jpeg',
              0.55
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
  }, [drawSmoothHUD, handleDetectionResult]);

  const startCamera = async () => {
    setCameraError('');
    setTestError('');
    setTestResult(null);
    scanCompletedRef.current = false;
    holdStartRef.current = null;
    isExecutingRef.current = false;
    setHoldProgress(0);
    setHudStatusText('Đưa khuôn mặt vào khung hình, giữ yên 2 giây để tự động nhận diện...');
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ mở Camera (getUserMedia).');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      startTrackingLoop();
    } catch (err) {
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Trình duyệt đang chặn quyền truy cập Camera. Vui lòng bấm biểu tượng ổ khóa trên thanh địa chỉ và cho phép Camera.'
          : err.message || 'Không thể khởi động Camera.'
      );
    } finally {
      setCameraLoading(false);
    }
  };

  // --- Kiểm tra thiết bị & Thông báo ---
  const handleRequestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
    } catch (_) {}
  };

  const handleCheckCamera = async () => {
    setCameraStatus({ state: 'loading', msg: 'Đang kiểm tra Camera...' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getTracks().forEach((t) => t.stop());
      setCameraStatus({ state: 'ok', msg: 'Camera hoạt động tốt và đã được cấp quyền!' });
    } catch (err) {
      setCameraStatus({
        state: 'error',
        msg:
          err.name === 'NotAllowedError'
            ? 'Quyền Camera đang bị chặn. Hãy mở khóa quyền trên thanh địa chỉ trình duyệt.'
            : 'Không tìm thấy Camera hoặc thiết bị đang bận.'
      });
    }
  };

  const handleCheckGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus({ state: 'error', msg: 'Trình duyệt không hỗ trợ GPS Geolocation.' });
      return;
    }
    setGpsStatus({ state: 'loading', msg: 'Đang lấy tọa độ GPS...' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus({
          state: 'ok',
          msg: `GPS sẵn sàng (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`
        });
      },
      (err) => {
        setGpsStatus({
          state: 'error',
          msg: err.code === 1 ? 'Quyền định vị GPS đang bị từ chối.' : err.message || 'Không lấy được vị trí GPS.'
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const toggleSidebarPref = () => {
    const next = !sidebarCollapsedDefault;
    setSidebarCollapsedDefault(next);
    try {
      localStorage.setItem('smartedu_sidebar_collapsed', String(next));
    } catch (_) {}
  };

  const ownerAvatarSrc = testResult?.owner?.avatar_url
    ? testResult.owner.avatar_url.startsWith('http')
      ? testResult.owner.avatar_url
      : `${BACKEND_ORIGIN}${testResult.owner.avatar_url}`
    : null;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header gọn gàng */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-[#1B4498] flex items-center justify-center shrink-0">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
              Cài đặt Tài khoản, Bảo mật &amp; Nhận diện Face AI
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Đổi mật khẩu, kiểm tra nhận diện khuôn mặt Face AI và cấu hình thiết bị / thông báo trên cùng một nơi
            </p>
          </div>
        </div>

        <Link
          to={`/${prefix}/profile`}
          className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <UserCircle2 className="w-4 h-4 text-[#1B4498]" />
          <span>Xem Trang cá nhân</span>
        </Link>
      </div>

      {/* Tabs điều hướng trong Cài đặt */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2.5">
        <button
          type="button"
          onClick={() => switchTab('security')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'security'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Bảo mật &amp; Đổi mật khẩu</span>
        </button>

        {supportsFaceTest && (
          <button
            type="button"
            onClick={() => switchTab('face-test')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
              activeTab === 'face-test'
                ? 'bg-[#1B4498] text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ScanFace className="w-4 h-4" />
            <span>Test Nhận Diện Face AI</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === 'face-test'
                  ? 'bg-white/20 text-white'
                  : hasFaceRegistered
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {hasFaceRegistered ? 'Sẵn sàng' : 'Chưa có mẫu'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => switchTab('devices')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'devices'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Thiết bị, Thông báo &amp; Giao diện</span>
        </button>
      </div>

      {/* TAB 1: BẢO MẬT & ĐỔI MẬT KHẨU */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleChangePassword}
            className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#1B4498]" />
                <span>Đổi mật khẩu tài khoản</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowOtpModal(true)}
                className="text-xs font-bold text-[#1B4498] hover:underline cursor-pointer"
              >
                Đổi qua mã OTP Email ➔
              </button>
            </div>

            {pwNotice.text && (
              <Notification
                type={pwNotice.type}
                message={pwNotice.text}
                onClose={() => setPwNotice({ type: '', text: '' })}
              />
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Mật khẩu hiện tại *</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={pwForm.oldPassword}
                  onChange={(e) => setPwForm({ ...pwForm, oldPassword: e.target.value })}
                  placeholder="Nhập mật khẩu đang dùng..."
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1B4498]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Mật khẩu mới *</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  placeholder="Tối thiểu 6 ký tự..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1B4498]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Xác nhận mật khẩu mới *</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  placeholder="Nhập lại mật khẩu mới..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1B4498]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={pwSaving}
                className="px-6 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm"
              >
                {pwSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{pwSaving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-blue-50/70 rounded-2xl p-5 border border-blue-100 text-xs text-slate-700 space-y-2.5">
              <div className="font-bold text-[#1B4498] flex items-center gap-1.5 text-sm">
                <ShieldCheck className="w-4 h-4" />
                <span>Bảo mật tài khoản SmartEdu</span>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed list-disc pl-4">
                <li>Khuyến nghị sử dụng mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường và số.</li>
                <li>Có thể dùng nút <strong>&quot;Đổi qua mã OTP Email&quot;</strong> để xác thực 2 bước qua hộp thư cá nhân.</li>
                <li>Đăng ký hoặc thay đổi dữ liệu sinh trắc học khuôn mặt Face AI chỉ do <strong>Quản trị viên (Admin)</strong> thực hiện tập trung.</li>
              </ul>
            </div>

            {supportsFaceTest && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ScanFace className="w-4 h-4 text-[#1B4498]" />
                    <span>Kiểm tra nhận diện trước giờ học / thi</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Test độ khớp khuôn mặt Face AI (Bounding Box + Landmarks 60 FPS) ngay tại tab bên cạnh.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('face-test')}
                  className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-[#1B4498] text-[#1B4498] hover:text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  Test ngay ➔
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TEST NHẬN DIỆN KHUÔN MẶT AI (BIOMETRIC HUD 60 FPS + TỰ ĐỘNG QUÉT) */}
      {activeTab === 'face-test' && supportsFaceTest && (
        <div className="space-y-5">
          {/* Thanh trạng thái sẵn sàng 3 bước */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div
              className={`p-4 rounded-2xl border flex items-center gap-3 ${
                hasFaceRegistered
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50/80 border-amber-200 text-amber-900'
              }`}
            >
              {hasFaceRegistered ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <div className="text-xs">
                <div className="font-bold">1. Mẫu Face AI trong CSDL</div>
                <div className="opacity-80 mt-0.5">
                  {hasFaceRegistered ? 'Đã có mẫu Face AI (Admin đã duyệt)' : 'Chưa có mẫu — Liên hệ Admin để cấp'}
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border flex items-center gap-3 ${
                cameraActive
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <Camera className={`w-5 h-5 shrink-0 ${cameraActive ? 'text-emerald-600' : 'text-slate-400'}`} />
              <div className="text-xs">
                <div className="font-bold">2. Biometric HUD (YuNet + ArcFace)</div>
                <div className="opacity-80 mt-0.5">
                  {cameraActive
                    ? faceDetected
                      ? 'Đã khóa mục tiêu khuôn mặt (60 FPS)'
                      : 'Đang quét tìm khuôn mặt...'
                    : 'Nhấn "Bật Camera" để tự động nhận diện'}
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-2 ${
                gpsStatus.state === 'ok'
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : gpsStatus.state === 'error'
                  ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Navigation
                  className={`w-5 h-5 shrink-0 ${
                    gpsStatus.state === 'ok'
                      ? 'text-emerald-600'
                      : gpsStatus.state === 'error'
                      ? 'text-rose-600'
                      : 'text-[#1B4498]'
                  }`}
                />
                <div className="text-xs min-w-0">
                  <div className="font-bold">3. Quyền định vị GPS</div>
                  <div className="opacity-80 mt-0.5 truncate" title={gpsStatus.msg}>
                    {gpsStatus.msg}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCheckGps}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 text-[#1B4498] text-[11px] font-bold shrink-0 cursor-pointer"
              >
                Thử GPS
              </button>
            </div>
          </div>

          {/* Camera HUD 60 FPS + Kết quả nhận diện & Thông tin chủ tài khoản */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <ScanFace className="w-4 h-4 text-[#1B4498]" />
                  <span>Trạm Test Nhận Diện Face AI (Tự động 60 FPS)</span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowMesh((m) => !m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      showMesh
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                    title="Bật / Tắt khung lưới sinh trắc học 3D & 5 điểm Landmark"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>{showMesh ? 'Lưới & Landmark: Bật' : 'Lưới & Landmark: Tắt'}</span>
                  </button>
                  <span className="px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                    CHỈ ĐỌC
                  </span>
                </div>
              </div>

              {/* Viewport Camera + Canvas Overlay 60 FPS */}
              <div className="relative w-full aspect-[4/3] rounded-2xl bg-slate-950 overflow-hidden border-2 border-slate-800 shadow-inner">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover transform -scale-x-100"
                />
                <canvas
                  ref={overlayCanvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />

                {/* Top Pose Badge & Live Indicator */}
                {cameraActive && (
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <span className="px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-sm border border-white/15 text-white text-[11px] font-semibold inline-flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          testResult
                            ? testResult.isMatch
                              ? 'bg-emerald-400'
                              : 'bg-rose-500'
                            : faceDetected
                            ? 'bg-sky-400 animate-pulse'
                            : 'bg-amber-400 animate-pulse'
                        }`}
                      />
                      <span>{poseInfo.icon} {poseInfo.text}</span>
                    </span>

                    <span className="px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-sm border border-white/15 text-emerald-300 text-[10px] font-mono font-bold">
                      YuNet + ArcFace
                    </span>
                  </div>
                )}

                {/* Thanh tiến độ giữ yên tự động 2 giây ở chân khung camera */}
                {cameraActive && (
                  <div className="absolute bottom-0 inset-x-0 bg-slate-950/85 backdrop-blur-md px-3.5 py-2.5 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-100 font-semibold truncate">{hudStatusText}</span>
                      {!testResult && holdProgress > 0 && (
                        <span className="font-mono font-bold text-sky-300 shrink-0">{holdProgress}%</span>
                      )}
                    </div>
                    {!testResult && (
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${testingFace ? 100 : holdProgress}%` }}
                          className={`h-full rounded-full transition-all duration-150 ${
                            testingFace ? 'bg-blue-400 animate-pulse' : 'bg-sky-400'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                )}

                {!cameraActive && !cameraLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-slate-200 p-6 text-center">
                    <ScanFace className="w-12 h-12 text-sky-400/80 mb-3" />
                    <p className="text-sm font-bold text-white">Camera Biometric HUD chưa bật</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                      Bật Camera để kích hoạt khung Bounding Box + 5 điểm Landmark. Hệ thống sẽ tự động giữ ổn định 2 giây và đối soát khuôn mặt của bạn.
                    </p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-4 px-5 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Bật Camera Tự Động Nhận Diện</span>
                    </button>
                  </div>
                )}

                {cameraLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/80 text-white gap-2">
                    <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
                    <span className="text-xs font-semibold">Đang khởi động Camera HUD...</span>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {testResult || testError ? (
                  <button
                    type="button"
                    onClick={handleResetTest}
                    disabled={!cameraActive}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Quét lại để kiểm tra lần mới</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunFaceTest}
                    disabled={!cameraActive || testingFace || !hasFaceRegistered}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {testingFace ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Đang đối soát khuôn mặt...</span>
                      </>
                    ) : (
                      <>
                        <ScanFace className="w-4 h-4" />
                        <span>
                          {!hasFaceRegistered
                            ? 'Chưa có mẫu khuôn mặt (Liên hệ Admin)'
                            : 'Tự động quét sau 2s (Hoặc nhấn chụp ngay)'}
                        </span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={cameraActive ? stopCamera : startCamera}
                  className="min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  <span>{cameraActive ? 'Tắt Camera' : 'Bật Camera'}</span>
                </button>
              </div>
            </div>

            {/* Cột phải: Kết quả nhận diện + Thông tin chủ tài khoản / Cảnh báo không khớp */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Kết quả nhận diện &amp; Định danh tài khoản</span>
                </h3>

                {testError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{testError}</span>
                  </div>
                )}

                {!testResult && !testError && (
                  <div className="py-7 text-center text-xs text-slate-400 space-y-2">
                    <ScanFace className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="font-semibold text-slate-600">Đang chờ nhận diện tự động</p>
                    <p className="max-w-xs mx-auto leading-relaxed">
                      Khi bật Camera và nhìn thẳng vào khung Bounding Box trong <strong>2 giây</strong>, hệ thống sẽ tự động kiểm tra độ khớp và hiển thị thông tin chủ tài khoản.
                    </p>
                  </div>
                )}

                {testResult && (
                  <div className="space-y-4">
                    {/* Banner Khớp / Không khớp */}
                    <div
                      className={`p-4 rounded-2xl border flex items-start gap-3 ${
                        testResult.isMatch
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      {testResult.isMatch ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-sm font-extrabold">
                          {testResult.isMatch
                            ? 'NHẬN DIỆN THÀNH CÔNG — KHỚP CHỦ TÀI KHOẢN'
                            : !testResult.isFaceRegistered
                            ? 'CHƯA CÓ MẪU KHUÔN MẶT'
                            : 'CẢNH BÁO: KHUÔN MẶT KHÔNG KHỚP TÀI KHOẢN!'}
                        </div>
                        <p className="text-xs mt-1 leading-relaxed opacity-90">{testResult.message}</p>
                      </div>
                    </div>

                    {/* Thanh độ tương đồng */}
                    {testResult.isFaceRegistered && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-600">Độ tương đồng khuôn mặt:</span>
                          <span
                            className={`text-base font-black font-mono ${
                              testResult.isMatch ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {testResult.similarityPercent}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, Math.max(0, testResult.similarityPercent || 0))}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              testResult.isMatch ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>0%</span>
                          <span className="font-semibold text-slate-700">Ngưỡng đạt: ≥ {testResult.thresholdPercent}%</span>
                          <span>100%</span>
                        </div>
                      </div>
                    )}

                    {/* Thẻ thông tin chủ tài khoản sau khi nhận diện khớp */}
                    {testResult.isMatch && testResult.owner && (
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50/80 to-white border border-blue-200 space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-blue-100 border border-blue-200 text-[#1B4498] font-extrabold flex items-center justify-center shrink-0">
                            {ownerAvatarSrc ? (
                              <img
                                src={ownerAvatarSrc}
                                alt={testResult.owner.ho_ten}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              (testResult.owner.ho_ten || 'U').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                              Đã xác thực danh tính
                            </span>
                            <h4 className="text-sm font-extrabold text-slate-900 mt-1 truncate">
                              {testResult.owner.ho_ten}
                            </h4>
                            <p className="text-[11px] font-mono text-[#1B4498] font-bold">
                              {testResult.owner.roleLabel} • {testResult.owner.code} (@{testResult.owner.username})
                            </p>
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-blue-100 space-y-1.5 text-xs text-slate-700">
                          {testResult.owner.ten_khoa && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 inline-flex items-center gap-1">
                                <Building2 className="w-3.5 h-3.5 text-[#1B4498]" /> Khoa / Viện:
                              </span>
                              <span className="font-bold text-slate-800 text-right">{testResult.owner.ten_khoa}</span>
                            </div>
                          )}
                          {testResult.owner.ten_lop && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 inline-flex items-center gap-1">
                                <GraduationCap className="w-3.5 h-3.5 text-[#1B4498]" /> Lớp / Khóa:
                              </span>
                              <span className="font-bold text-slate-800">
                                {testResult.owner.ten_lop}
                                {testResult.owner.khoa_hoc ? ` (${testResult.owner.khoa_hoc})` : ''}
                              </span>
                            </div>
                          )}
                          {testResult.owner.chuc_vu && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500">Chức vụ / Học vị:</span>
                              <span className="font-bold text-slate-800">
                                {[testResult.owner.hoc_ham_hoc_vi, testResult.owner.chuc_vu].filter(Boolean).join(' • ')}
                              </span>
                            </div>
                          )}
                          {testResult.owner.email && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 inline-flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5 text-[#1B4498]" /> Email:
                              </span>
                              <span className="font-semibold text-slate-700 truncate">{testResult.owner.email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-blue-50/60 rounded-2xl p-4 border border-blue-100 text-xs text-slate-700 space-y-2">
                <div className="font-bold text-[#1B4498] flex items-center gap-1.5">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>Lưu ý trước giờ điểm danh / phòng thi</span>
                </div>
                <ul className="space-y-1.5 text-[11.5px] leading-relaxed list-disc pl-4">
                  <li>Chế độ kiểm thử <strong>không ghi nhận điểm danh</strong> và <strong>không sửa mẫu Face AI</strong>.</li>
                  <li>Giữ yên khuôn mặt trong khung xanh khoảng <strong>2 giây</strong> để hệ thống lấy mẫu ổn định và đối soát chính xác.</li>
                  <li>Nếu khuôn mặt không khớp hoặc chưa có mẫu, vui lòng liên hệ <strong>Quản trị viên (Admin / Phòng Đào tạo)</strong> để cập nhật ảnh khuôn mặt mẫu.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: THIẾT BỊ, THÔNG BÁO & GIAO DIỆN */}
      {activeTab === 'devices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3.5">
            <h2 className="text-sm font-extrabold text-slate-900 pb-2.5 border-b border-slate-100 flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#1B4498]" />
              <span>Kiểm tra Thiết bị (Điểm danh &amp; Phòng thi)</span>
            </h2>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div className="text-xs min-w-0">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#1B4498]" />
                  <span>Quyền Camera (Face AI)</span>
                </div>
                <p
                  className={`mt-0.5 text-[11px] ${
                    cameraStatus.state === 'ok'
                      ? 'text-emerald-700 font-semibold'
                      : cameraStatus.state === 'error'
                      ? 'text-rose-600 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {cameraStatus.msg}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckCamera}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 text-[#1B4498] text-xs font-bold shrink-0 cursor-pointer"
              >
                Kiểm tra
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div className="text-xs min-w-0">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#1B4498]" />
                  <span>Quyền Định vị GPS (Geofence)</span>
                </div>
                <p
                  className={`mt-0.5 text-[11px] ${
                    gpsStatus.state === 'ok'
                      ? 'text-emerald-700 font-semibold'
                      : gpsStatus.state === 'error'
                      ? 'text-rose-600 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {gpsStatus.msg}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckGps}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 text-[#1B4498] text-xs font-bold shrink-0 cursor-pointer"
              >
                Kiểm tra
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900 pb-2.5 border-b border-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1B4498]" />
                <span>Thông báo đẩy (FCM Web Push)</span>
              </h2>
              <div className="flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-slate-800">
                    Trạng thái:{' '}
                    <span
                      className={
                        notifPerm === 'granted'
                          ? 'text-emerald-700'
                          : notifPerm === 'denied'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }
                    >
                      {notifPerm === 'granted'
                        ? 'Đã bật thông báo trình duyệt'
                        : notifPerm === 'denied'
                        ? 'Đang bị chặn bởi trình duyệt'
                        : notifPerm === 'unsupported'
                        ? 'Trình duyệt không hỗ trợ'
                        : 'Chưa cấp quyền'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Nhận thông báo tức thì khi mở cổng điểm danh, lịch thi, điểm số hoặc tin từ Khoa / Giảng viên.
                  </p>
                </div>
                {notifPerm === 'default' && (
                  <button
                    type="button"
                    onClick={handleRequestNotification}
                    className="px-3.5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Bật ngay
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <LayoutPanelLeft className="w-4 h-4 text-[#1B4498]" />
                  <span>Thu gọn thanh menu trái mặc định</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lưu ưu tiên giao diện cho lần đăng nhập tiếp theo trên trình duyệt này.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleSidebarPref}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  sidebarCollapsedDefault ? 'bg-[#1B4498]' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
                    sidebarCollapsedDefault ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal isOpen={showOtpModal} onClose={() => setShowOtpModal(false)} />
    </div>
  );
}
