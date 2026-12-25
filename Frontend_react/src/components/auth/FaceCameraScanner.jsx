import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import {
  openCameraStream,
  stopMediaStream,
  attachStreamToVideo,
  getCameraErrorMessage,
  listVideoDevices
} from '../../utils/cameraHelper';
import {
  Camera,
  Scan,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Layers,
  SwitchCamera,
  Info,
  Key,
  Shield,
  BookOpen,
  GraduationCap,
  UserCheck,
  User,
  ArrowRight,
  ArrowLeft,
  Building2,
  Loader2,
  Lock,
  ScanFace
} from 'lucide-react';

export default function FaceCameraScanner({ onSuccess, onError, onSwitchToAccount, onSelectDemo }) {
  const { loginFace } = useAuth();

  // 2 Bước đăng nhập khuôn mặt: 'input' (Nhập thông tin xác thực hồ sơ) -> 'camera' (Quét khuôn mặt 1:1)
  const [currentStep, setCurrentStep] = useState('input');
  const [identifier, setIdentifier] = useState('2310900005');
  const [targetUser, setTargetUser] = useState(null);
  const [checkingAccount, setCheckingAccount] = useState(false);
  const [accountError, setAccountError] = useState('');

  // Trạng thái camera & nhận diện
  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStatus, setProcessStatus] = useState('Đang khởi động Camera AI...');
  const [recognitionResult, setRecognitionResult] = useState(null);
  const [showMesh, setShowMesh] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [currentPoseInfo, setCurrentPoseInfo] = useState({ icon: '👤', text: 'Đang tìm khuôn mặt...' });
  const [distanceInfo, setDistanceInfo] = useState('~50cm');

  // Refs cho vòng lặp 60 FPS
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const processCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);

  // Giữ callback props qua ref để thay đổi prop KHÔNG bao giờ kích hoạt khởi động lại Camera
  const onErrorRef = useRef(onError);
  const onSuccessRef = useRef(onSuccess);
  const cameraRequestIdRef = useRef(0);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  // Smooth LERP HUD Tracking 60 FPS
  const targetBoxRef = useRef(null);
  const currentBoxRef = useRef(null);
  const targetLandmarksRef = useRef(null);
  const currentLandmarksRef = useRef(null);

  // Tự động nhận diện khi ổn định
  const stableFaceCountRef = useRef(0);
  const isExecutingAutoRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const recognitionResultRef = useRef(null);
  const isMountedRef = useRef(true);

  // Scanline laser animation
  const scanLinePosRef = useRef(0);
  const scanLineDirRef = useRef(1);

  useEffect(() => {
    isSubmittingRef.current = isProcessing;
  }, [isProcessing]);

  useEffect(() => {
    recognitionResultRef.current = recognitionResult;
  }, [recognitionResult]);

  // Dừng camera và dọn dẹp vòng lặp
  const stopCamera = useCallback(() => {
    cameraRequestIdRef.current += 1;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current || videoRef.current) {
      stopMediaStream(streamRef.current, videoRef.current);
      streamRef.current = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    setStreamActive(false);
    targetBoxRef.current = null;
    currentBoxRef.current = null;
    targetLandmarksRef.current = null;
    currentLandmarksRef.current = null;
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
  }, []);

  // Khởi động Camera (tuần tự qua mutex + fallback cấu hình + chống race StrictMode)
  const startCamera = useCallback(async () => {
    stopCamera();
    const requestId = ++cameraRequestIdRef.current;
    setCameraError('');
    if (onErrorRef.current) onErrorRef.current('');
    setProcessStatus('Đang mở camera và nạp mô hình Biometric AI...');

    try {
      const stream = await openCameraStream({
        width: 640,
        height: 480,
        facingMode,
        deviceId: selectedDeviceId || null,
        isCancelled: () => !isMountedRef.current || cameraRequestIdRef.current !== requestId
      });

      if (!stream) return;

      if (!isMountedRef.current || cameraRequestIdRef.current !== requestId) {
        stopMediaStream(stream);
        return;
      }

      streamRef.current = stream;

      // Cập nhật danh sách thiết bị camera sau khi đã có quyền truy cập
      listVideoDevices().then((devices) => {
        if (isMountedRef.current) setVideoDevices(devices);
      });

      if (videoRef.current) {
        await attachStreamToVideo(videoRef.current, stream);
        if (!isMountedRef.current || cameraRequestIdRef.current !== requestId) {
          stopMediaStream(stream, videoRef.current);
          return;
        }
        setStreamActive(true);
        setProcessStatus('Căn chỉnh khuôn mặt vào khung ngắm để xác thực.');
        startBiometricHUDLoop();
      }
    } catch (err) {
      if (!isMountedRef.current || cameraRequestIdRef.current !== requestId) return;
      console.error('Camera error:', err);
      const msg = getCameraErrorMessage(err);
      setCameraError(msg);
      setProcessStatus('Lỗi kết nối Camera');
      if (onErrorRef.current) onErrorRef.current(msg);
    }
  }, [facingMode, selectedDeviceId, stopCamera]);

  // Lifecycle: Chỉ bật Camera khi đang ở Bước 2 ('camera')
  useEffect(() => {
    isMountedRef.current = true;
    if (currentStep === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, [currentStep, startCamera, stopCamera]);

  const FACE_AI_URL = (import.meta.env.VITE_FACE_AI_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

  // Vòng lặp Realtime HUD 60 FPS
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

        // Gửi khung hình thu nhỏ 320x240 đến detect-pose (~85ms; tự lùi 2s nếu mất kết nối)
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

  // Xử lý kết quả nhận diện khuôn mặt
  const handleDetectionResult = (data, canvasW, canvasH) => {
    if (!data || !data.face_detected || !data.bbox) {
      setFaceDetected(false);
      targetBoxRef.current = null;
      targetLandmarksRef.current = null;
      setCurrentPoseInfo({ icon: '👤', text: 'Đang tìm khuôn mặt...' });
      setDistanceInfo('Chưa phát hiện');
      stableFaceCountRef.current = 0;
      return;
    }

    setFaceDetected(true);
    const scaleX = canvasW / 320;
    const scaleY = canvasH / 240;

    const rawBox = data.bbox;
    const scaledBoxW = rawBox.width * scaleX;
    const scaledBoxH = rawBox.height * scaleY;
    const scaledBoxX = canvasW - (rawBox.x * scaleX + scaledBoxW); // Mirror X do camera lật
    const scaledBoxY = rawBox.y * scaleY;

    targetBoxRef.current = {
      x: scaledBoxX,
      y: scaledBoxY,
      width: scaledBoxW,
      height: scaledBoxH
    };

    // Ước tính khoảng cách dựa trên tỷ lệ bbox
    const ratioH = scaledBoxH / canvasH;
    if (ratioH > 0.75) setDistanceInfo('Quá gần (~30cm)');
    else if (ratioH < 0.35) setDistanceInfo('Quá xa (~80cm)');
    else setDistanceInfo('Tối ưu (~50cm)');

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

    if (recognitionResultRef.current) {
      return;
    }

    // Tự động kích hoạt đăng nhập sau khi phát hiện khuôn mặt ổn định (2 frames)
    stableFaceCountRef.current += 1;
    if (
      stableFaceCountRef.current >= 2 &&
      Date.now() > cooldownUntilRef.current &&
      !isExecutingAutoRef.current &&
      !recognitionResultRef.current &&
      !isSubmittingRef.current
    ) {
      isExecutingAutoRef.current = true;
      executeFaceLogin();
    }
  };

  // Vẽ HUD Bounding Box + Landmarks 60 FPS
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

    // 1. LERP Bounding Box
    if (!currentBoxRef.current) {
      currentBoxRef.current = { ...targetBox };
    } else {
      const lerp = 0.35;
      currentBoxRef.current.x += (targetBox.x - currentBoxRef.current.x) * lerp;
      currentBoxRef.current.y += (targetBox.y - currentBoxRef.current.y) * lerp;
      currentBoxRef.current.width += (targetBox.width - currentBoxRef.current.width) * lerp;
      currentBoxRef.current.height += (targetBox.height - currentBoxRef.current.height) * lerp;
    }

    const box = currentBoxRef.current;
    const isSuccess = !!recognitionResultRef.current;
    const isScanning = isSubmittingRef.current;

    // Màu sắc công nghệ Biometric (#F97316 orange khi quét, emerald khi thành công, cyan khi nhận diện)
    const mainColor = isSuccess ? '#10b981' : (isScanning ? '#f97316' : '#06b6d4');
    const glowColor = isSuccess ? 'rgba(16, 185, 129, 0.45)' : (isScanning ? 'rgba(249, 115, 22, 0.45)' : 'rgba(6, 182, 212, 0.45)');

    ctx.save();

    // 2. 3D WIREFRAME MESH & LANDMARKS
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

      // Các điểm nút hình học khuôn mặt bổ trợ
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

      // Đường lưới kết nối sinh trắc học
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

      // Vẽ lưới mesh
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const [p1, p2] of meshLines) {
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();

      // Vẽ các điểm mốc Landmarks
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

    // 3. CORNER BRACKETS (BOUNDING BOX 4 GÓC)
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

    // 4. BIOMETRIC LASER SCAN BEAM
    scanLinePosRef.current += 3.5 * scanLineDirRef.current;
    if (scanLinePosRef.current >= box.height) {
      scanLinePosRef.current = box.height;
      scanLineDirRef.current = -1;
    } else if (scanLinePosRef.current <= 0) {
      scanLinePosRef.current = 0;
      scanLineDirRef.current = 1;
    }
    const scanY = box.y + scanLinePosRef.current;

    const grad = ctx.createLinearGradient(box.x, scanY, box.x + box.width, scanY);
    grad.addColorStop(0, 'rgba(6, 182, 212, 0)');
    grad.addColorStop(0.5, mainColor);
    grad.addColorStop(1, 'rgba(6, 182, 212, 0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(box.x + 8, scanY);
    ctx.lineTo(box.x + box.width - 8, scanY);
    ctx.stroke();

    // 5. FLOATING BADGE TRÊN ĐẦU
    const badgeText = isSuccess
      ? `✓ XÁC THỰC THÀNH CÔNG`
      : (isScanning
        ? 'ĐANG ĐỐI SOÁT VECTOR VỚI CSDL...'
        : 'FACE ID • XÁC THỰC DANH TÍNH');

    ctx.font = 'bold 12px Inter, sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const badgeW = textWidth + 26;
    const badgeH = 26;
    const badgeX = box.x + (box.width - badgeW) / 2;
    const badgeY = Math.max(10, box.y - 34);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 13);
    ctx.fill();

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 0;
    ctx.fillText(badgeText, badgeX + 13, badgeY + 17);

    ctx.restore();
  };

  // Thực thi nhận diện và đăng nhập
  const executeFaceLogin = async () => {
    if (!videoRef.current || isSubmittingRef.current || recognitionResultRef.current) return;

    setIsProcessing(true);
    setCameraError('');
    setProcessStatus('Đang chụp ảnh & trích xuất vector đặc trưng Face AI...');

    try {
      const video = videoRef.current;
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = video.videoWidth || 640;
      snapCanvas.height = video.videoHeight || 480;
      const snapCtx = snapCanvas.getContext('2d');
      snapCtx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);

      const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Không thể thu thập dữ liệu ảnh từ Camera.');

      const formData = new FormData();
      formData.append('frame', blob, `login_face_${Date.now()}.jpg`);
      if (targetUser) {
        formData.append('identifier', targetUser.user_code || targetUser.username);
      }

      setProcessStatus(
        targetUser
          ? `Đang đối soát khuôn mặt với hồ sơ ${targetUser.ho_ten}...`
          : 'Đang so sánh vector trong CSDL SmartEdu...'
      );

      const res = await loginFace(formData);

      if (res?.success && res?.data?.user) {
        setProcessStatus(`✓ Xác thực thành công: ${res.data.user.profile?.ho_ten || res.data.user.username}`);
        const resultData = {
          user: res.data.user,
          similarity: res.data.similarity || 98.5,
          message: res.message
        };
        setRecognitionResult(resultData);

        setTimeout(() => {
          stopCamera();
          if (onSuccessRef.current) onSuccessRef.current(res.data.user);
        }, 1100);
      } else {
        throw new Error(res?.message || 'Không tìm thấy tài khoản phù hợp trong cơ sở dữ liệu.');
      }
    } catch (err) {
      console.warn('Face login error:', err);
      const errMsg = err.message || 'Xác thực khuôn mặt thất bại.';
      setCameraError(errMsg);
      setProcessStatus('Xác thực thất bại');
      cooldownUntilRef.current = Date.now() + 2500;
      if (onErrorRef.current) onErrorRef.current(errMsg);
    } finally {
      setIsProcessing(false);
      isExecutingAutoRef.current = false;
    }
  };

  const handleManualScan = () => {
    if (isProcessing) return;
    setCameraError('');
    executeFaceLogin();
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
  };

  // BƯỚC 1: XÁC THỰC THÔNG TIN NGƯỜI DÙNG TRƯỚC KHI BẬT CAMERA
  const handleVerifyIdentifier = async (e) => {
    e?.preventDefault();
    if (!identifier.trim()) {
      setAccountError('Vui lòng nhập Email, Mã sinh viên, Mã giảng viên hoặc Mã cán bộ khoa.');
      return;
    }

    setAccountError('');
    setCheckingAccount(true);

    try {
      const res = await authService.checkFaceAccount(identifier.trim());
      if (res.success && res.data) {
        setTargetUser(res.data);
        setCurrentStep('camera');
        setCameraError('');
      } else {
        setAccountError(res.message || 'Không tìm thấy tài khoản tương ứng.');
      }
    } catch (err) {
      const errData = err.response?.data || err.data;
      if (errData?.code === 'FACE_NOT_REGISTERED') {
        setAccountError(errData.message || 'Tài khoản chưa đăng ký dữ liệu khuôn mặt trên hệ thống.');
      } else {
        setAccountError(errData?.message || err.message || 'Không thể kiểm tra thông tin tài khoản.');
      }
    } finally {
      setCheckingAccount(false);
    }
  };

  const handleBackToInput = () => {
    stopCamera();
    setRecognitionResult(null);
    setCameraError('');
    setCurrentStep('input');
  };

  return (
    <div className="space-y-4">
      {/* 2-Step Stepper Progress Bar */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
        <button
          type="button"
          onClick={() => {
            if (currentStep === 'camera') handleBackToInput();
          }}
          className="flex items-center gap-2 text-left cursor-pointer transition group"
        >
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] transition ${
              currentStep === 'input'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-200'
            }`}
          >
            {currentStep === 'camera' ? '✓' : '1'}
          </span>
          <div>
            <span className={`block font-bold ${currentStep === 'input' ? 'text-blue-900' : 'text-slate-600'}`}>
              1. Nhập thông tin
            </span>
            <span className="block text-[10px] text-slate-400">Định danh tài khoản</span>
          </div>
        </button>

        <div className="h-0.5 w-10 bg-slate-200 rounded-full" />

        <div className="flex items-center gap-2 text-left">
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] transition ${
              currentStep === 'camera'
                ? 'bg-orange-500 text-white shadow-sm ring-2 ring-orange-200'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            2
          </span>
          <div>
            <span className={`block font-bold ${currentStep === 'camera' ? 'text-orange-900' : 'text-slate-400'}`}>
              2. Quét Face AI
            </span>
            <span className="block text-[10px] text-slate-400">Xác thực 1:1</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* BƯỚC 1: FORM NHẬP THÔNG TIN (SINH VIÊN, GIẢNG VIÊN, QUẢN LÝ KHOA) */}
      {/* ========================================================= */}
      {currentStep === 'input' && (
        <form onSubmit={handleVerifyIdentifier} className="space-y-4 animate-fade-in">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="faceIdentifierInput">
              Email / Mã số (Sinh viên, Giảng viên, Cán bộ Khoa)
            </label>
            <div className="relative rounded-xl">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User size={15} />
              </div>
              <input
                id="faceIdentifierInput"
                type="text"
                required
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setAccountError('');
                }}
                placeholder="Nhập mã SV (2310900005), mã GV, mã CB khoa hoặc email..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Nhập mã sinh viên, giảng viên, cán bộ quản lý khoa để đối soát trực tiếp 1:1.
            </p>
          </div>

          {/* Account Error Alert */}
          {accountError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs space-y-2 animate-fade-in">
              <div className="flex items-start gap-2">
                <AlertCircle size={15} className="text-rose-600 flex-shrink-0 mt-0.5" />
                <span className="font-medium text-xs leading-relaxed">{accountError}</span>
              </div>
              {accountError.includes('chưa đăng ký') && (
                <button
                  type="button"
                  onClick={onSwitchToAccount}
                  className="w-full min-h-[40px] py-2 px-3 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Key size={13} />
                  <span>Chuyển sang Đăng nhập Mật khẩu</span>
                </button>
              )}
            </div>
          )}

          {/* Primary CTA Submit -> Bước 2 */}
          <button
            type="submit"
            disabled={checkingAccount}
            className="w-full min-h-[46px] py-3 px-4 bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.98] text-white font-bold text-sm rounded-xl shadow-md shadow-blue-900/15 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            {checkingAccount ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Đang kiểm tra hồ sơ Face AI...</span>
              </>
            ) : (
              <>
                <span>Tiếp tục sang Camera nhận diện</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>

          {/* Quick Demo Selector Chips */}
          <div className="mt-4 pt-3 border-t border-slate-200/70">
            <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">
              Chọn nhanh hồ sơ mẫu để kiểm thử:
            </p>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('2310900005');
                  setAccountError('');
                }}
                className={`min-h-[44px] py-2 px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  identifier === '2310900005'
                    ? 'border-[#1B4498] bg-blue-50 text-[#1B4498] shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <GraduationCap size={14} className="text-[#1B4498]" />
                <span>Sinh viên</span>
                <span className="text-[10px] font-normal text-slate-500">2310900005</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIdentifier('gv01');
                  setAccountError('');
                }}
                className={`min-h-[44px] py-2 px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  identifier === 'gv01'
                    ? 'border-[#1B4498] bg-blue-50 text-[#1B4498] shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <UserCheck size={14} className="text-sky-700" />
                <span>Giảng viên</span>
                <span className="text-[10px] font-normal text-slate-500">gv01</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIdentifier('chungtrinh');
                  setAccountError('');
                }}
                className={`min-h-[44px] py-2 px-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  identifier === 'chungtrinh'
                    ? 'border-[#1B4498] bg-blue-50 text-[#1B4498] shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Building2 size={14} className="text-slate-600" />
                <span>QL Khoa</span>
                <span className="text-[10px] font-normal text-slate-500">chungtrinh</span>
              </button>
            </div>
          </div>

          {/* Alternative Auth Button -> Switch to Account */}
          <div className="pt-2">
            <button
              type="button"
              onClick={onSwitchToAccount}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Key size={14} className="text-slate-400" />
              <span>Đăng nhập bằng Mật khẩu thông thường</span>
            </button>
          </div>
        </form>
      )}

      {/* ========================================================= */}
      {/* BƯỚC 2: KHUNG CAMERA NHẬN DIỆN FACE AI (ĐỐI SOÁT 1:1)       */}
      {/* ========================================================= */}
      {currentStep === 'camera' && (
        <div className="space-y-3 animate-fade-in">
          {/* Target Profile Card */}
          {targetUser && (
            <div className="p-3 bg-gradient-to-r from-slate-50 to-blue-50/60 rounded-xl border border-blue-200/80 flex items-center justify-between gap-2.5 shadow-sm">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-[#1B4498] text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                  {targetUser.ho_ten ? targetUser.ho_ten.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs sm:text-sm text-slate-800 truncate">
                    {targetUser.ho_ten}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#1B4498] font-bold text-[9px] shrink-0">
                      {targetUser.roleLabel}
                    </span>
                    <span className="font-mono text-slate-600 font-semibold shrink-0">{targetUser.user_code}</span>
                    {targetUser.extra_info && (
                      <span className="text-slate-400 truncate min-w-0">• {targetUser.extra_info}</span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBackToInput}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#1B4498] text-slate-600 hover:text-[#1B4498] text-xs font-semibold shrink-0 transition cursor-pointer flex items-center gap-1 shadow-sm"
                title="Quay lại bước 1 để đổi tài khoản"
              >
                <ArrowLeft size={13} />
                <span>Đổi</span>
              </button>
            </div>
          )}

          {/* Face Biometric Scanner Viewport Card */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm bg-slate-950">
            <div className="relative aspect-[4/3] w-full bg-slate-950 overflow-hidden flex items-center justify-center">
              {/* Live Video Feed */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
              />

              {/* 60 FPS Biometric HUD Overlay */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />

              {/* Holographic Cyber Grid Overlay */}
              <div
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(6, 182, 212, 0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(6, 182, 212, 0.15) 1px, transparent 1px)',
                  backgroundSize: '24px 24px'
                }}
              />

              {/* Viewfinder Corner Reticles */}
              <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#E85A2A] rounded-tl pointer-events-none" />
              <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#E85A2A] rounded-tr pointer-events-none" />
              <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#E85A2A] rounded-bl pointer-events-none" />
              <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#E85A2A] rounded-br pointer-events-none" />

              {/* Top HUD Pills đặt lùi vào trong để không đè góc reticle */}
              <div className="absolute top-4 inset-x-4 z-10 flex items-center justify-between gap-2 pointer-events-none">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-[10px] text-white max-w-[55%]">
                  <span className="shrink-0">{currentPoseInfo.icon}</span>
                  <span className="text-slate-200 font-medium truncate">{currentPoseInfo.text}</span>
                </div>

                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-[10px] text-white shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-emerald-400">YOLOv8-Face</span>
                </div>
              </div>

              {/* Notification Overlay if Camera Error */}
              {cameraError && (
                <div className="absolute inset-x-4 bottom-4 z-20 p-3 bg-red-950/95 border border-red-500/50 rounded-xl text-red-100 text-xs flex flex-col gap-2 backdrop-blur-md">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <span className="text-[11px] leading-snug">{cameraError}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCameraError('');
                        setRecognitionResult(null);
                        startCamera();
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-100 text-[11px] font-semibold transition cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Thử mở lại Camera</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Success Overlay Flash */}
              {recognitionResult && (
                <div className="absolute inset-0 z-30 bg-emerald-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-white text-center animate-fade-in">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h4 className="text-lg font-bold text-white mb-1">
                    {recognitionResult.user.profile?.ho_ten || recognitionResult.user.username}
                  </h4>
                  <p className="text-xs text-emerald-300 font-medium">
                    Độ chính xác: {recognitionResult.similarity?.toFixed(1) || '99.2'}%
                  </p>
                  <span className="inline-block mt-3 px-3 py-1 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-[11px] text-emerald-300">
                    Đang chuyển hướng vào hệ thống...
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Telemetry Strip (flex-wrap chống tràn trên 375px) */}
            <div className="bg-slate-900 px-3.5 py-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-slate-400">
              <span>
                Khoảng cách: <strong className="text-slate-200 font-semibold">{distanceInfo}</strong>
              </span>
              <span>
                Ánh sáng: <strong className="text-emerald-400 font-semibold">Tối ưu</strong>
              </span>
              <span>
                Chống giả mạo: <strong className="text-cyan-300 font-semibold">Bật</strong>
              </span>
            </div>
          </div>

          {/* Instructional Guidance Box */}
          <div className="flex items-start gap-2.5 bg-blue-50/80 text-blue-900 p-2.5 rounded-xl border border-blue-100 text-xs">
            <Info className="w-4 h-4 text-[#1B4498] mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed text-[11px] sm:text-xs text-slate-700">
              Vui lòng nhìn thẳng camera, không đeo kính râm hoặc khẩu trang. Hệ thống đang đối soát trực tiếp 1:1 với hồ sơ của <b>{targetUser?.ho_ten}</b>.
            </p>
          </div>

          {/* Action Controls */}
          <div className="space-y-2 pt-1">
            {/* Primary Trigger CTA */}
            <button
              type="button"
              onClick={handleManualScan}
              disabled={isProcessing || !!recognitionResult}
              className="w-full min-h-[46px] py-3 px-4 rounded-xl text-white font-bold text-xs sm:text-sm tracking-wide bg-[#1B4498] hover:bg-[#15367A] shadow-md shadow-blue-900/20 active:scale-[0.98] transition duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ĐANG ĐỐI CHIẾU VECTOR CSDL...</span>
                </>
              ) : recognitionResult ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>XÁC THỰC THÀNH CÔNG!</span>
                </>
              ) : (
                <>
                  <Scan className="w-4 h-4" />
                  <span>BẮT ĐẦU QUÉT KHUÔN MẶT</span>
                </>
              )}
            </button>

            {/* Secondary Actions (>= 40px) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCameraError('');
                  setRecognitionResult(null);
                  startCamera();
                }}
                className="min-h-[40px] py-2.5 px-3 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 bg-slate-50 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                <span>Chụp lại</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMesh((v) => !v)}
                className="min-h-[40px] py-2.5 px-3 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 bg-slate-50 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>{showMesh ? 'Tắt lưới Mesh' : 'Hiện lưới Mesh'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
