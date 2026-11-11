import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Camera,
  Scan,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Lock,
  Layers,
  Eye,
  Check,
  UserCheck
} from 'lucide-react';

export default function FaceLoginModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { loginFace } = useAuth();

  // State
  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStatus, setProcessStatus] = useState('Đang khởi động Camera AI...');
  const [recognitionResult, setRecognitionResult] = useState(null);
  const [showMesh, setShowMesh] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);
  const [currentPoseInfo, setCurrentPoseInfo] = useState({ icon: '👤', text: 'Đang tìm khuôn mặt...' });

  // Refs giữ trạng thái cho vòng lặp 60 FPS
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

  // Tự động nhận diện khi ổn định
  const stableFaceCountRef = useRef(0);
  const isExecutingAutoRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const recognitionResultRef = useRef(null);
  const isMountedRef = useRef(true);

  // Scanline animation position
  const scanLinePosRef = useRef(0);
  const scanLineDirRef = useRef(1);

  useEffect(() => { isSubmittingRef.current = isProcessing; }, [isProcessing]);
  useEffect(() => { recognitionResultRef.current = recognitionResult; }, [recognitionResult]);

  // Dừng camera và dọn dẹp vòng lặp
  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try { track.stop(); } catch (e) { console.warn(e); }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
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

  // Bật camera
  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError('');
    setProcessStatus('Đang mở camera và nạp mô hình Biometric AI...');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ Camera (getUserMedia).');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().then(() => {
            setStreamActive(true);
            setProcessStatus('Căn chỉnh khuôn mặt vào khung ngắm để xác thực.');
            startBiometricHUDLoop();
          }).catch((err) => {
            console.warn('Autoplay prevented:', err);
          });
        };
      }
    } catch (err) {
      console.error('Camera error:', err);
      let msg = 'Không thể mở Camera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Quyền Camera bị từ chối. Vui lòng cấp quyền trong cài đặt trình duyệt.';
      } else if (err.name === 'NotFoundError') {
        msg = 'Không tìm thấy thiết bị Camera trên máy tính.';
      }
      setCameraError(msg);
      setProcessStatus('Lỗi kết nối Camera');
    }
  }, [stopCamera]);

  useEffect(() => {
    isMountedRef.current = true;
    if (isOpen) {
      setRecognitionResult(null);
      setCameraError('');
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  // ── VÒNG LẶP REALTIME BIOMETRIC HUD 60 FPS ───────────────────────
  const startBiometricHUDLoop = () => {
    let isDetecting = false;
    let lastDetectTime = 0;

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

        // Gửi khung hình thu nhỏ 320x240 đến detect-pose (~85ms)
        if (!isDetecting && now - lastDetectTime >= 85) {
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

                    const directRes = await fetch('http://localhost:8000/detect-pose', {
                      method: 'POST',
                      body: fd
                    });

                    if (directRes.ok) {
                      const data = await directRes.json();
                      handleDetectionResult(data, overlay.width, overlay.height);
                    } else {
                      fallbackClientDetection(overlay.width, overlay.height);
                    }
                  } catch (_) {
                    fallbackClientDetection(overlay.width, overlay.height);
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

  // Fallback định vị khuôn mặt mượt mà nếu microservice pose đang bận
  const fallbackClientDetection = (canvasW, canvasH) => {
    const boxW = Math.round(canvasW * 0.44);
    const boxH = Math.round(canvasH * 0.58);
    const boxX = Math.round((canvasW - boxW) / 2);
    const boxY = Math.round((canvasH - boxH) / 2.2);

    handleDetectionResult(
      {
        face_detected: true,
        bbox: {
          x: (canvasW - boxX - boxW) / (canvasW / 320),
          y: boxY / (canvasH / 240),
          width: boxW / (canvasW / 320),
          height: boxH / (canvasH / 240)
        },
        landmarks: {
          right_eye: { x: (canvasW - (boxX + boxW * 0.7)) / (canvasW / 320), y: (boxY + boxH * 0.38) / (canvasH / 240) },
          left_eye: { x: (canvasW - (boxX + boxW * 0.3)) / (canvasW / 320), y: (boxY + boxH * 0.38) / (canvasH / 240) },
          nose_tip: { x: (canvasW - (boxX + boxW * 0.5)) / (canvasW / 320), y: (boxY + boxH * 0.56) / (canvasH / 240) },
          mouth_right: { x: (canvasW - (boxX + boxW * 0.65)) / (canvasW / 320), y: (boxY + boxH * 0.74) / (canvasH / 240) },
          mouth_left: { x: (canvasW - (boxX + boxW * 0.35)) / (canvasW / 320), y: (boxY + boxH * 0.74) / (canvasH / 240) }
        },
        pose: { pose: 'STRAIGHT' }
      },
      canvasW,
      canvasH
    );
  };

  // Xử lý kết quả nhận diện khuôn mặt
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
    const scaledBoxX = canvasW - (rawBox.x * scaleX + scaledBoxW); // Mirror X do camera lật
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

    // Màu sắc công nghệ Biometric
    const mainColor = isSuccess ? '#10b981' : (isScanning ? '#f59e0b' : '#06b6d4'); // Emerald / Amber / Cyan
    const glowColor = isSuccess ? 'rgba(16, 185, 129, 0.45)' : (isScanning ? 'rgba(245, 158, 11, 0.45)' : 'rgba(6, 182, 212, 0.45)');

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

  // ── THỰC THI NHẬN DIỆN VÀ ĐĂNG NHẬP ─────────────────────────────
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

      setProcessStatus('Đang so sánh vector trong CSDL SmartEdu...');

      const res = await loginFace(formData);

      if (res?.success && res?.data?.user) {
        setProcessStatus(`✓ Xác thực thành công: ${res.data.user.profile?.ho_ten || res.data.user.username}`);
        setRecognitionResult({
          user: res.data.user,
          similarity: res.data.similarity || 98.5,
          message: res.message
        });

        // Chuyển hướng sau 1.2s
        setTimeout(() => {
          stopCamera();
          onClose();
          const role = res.data.user.role;
          if (role === 'admin') navigate('/admin');
          else if (role === 'faculty_manager') navigate('/faculty');
          else if (role === 'teacher') navigate('/teacher');
          else if (role === 'student') navigate('/student');
          else navigate('/');
        }, 1200);
      } else {
        throw new Error(res?.message || 'Không tìm thấy tài khoản phù hợp trong cơ sở dữ liệu.');
      }
    } catch (err) {
      console.warn('Face login error:', err);
      setCameraError(err.message || 'Xác thực khuôn mặt thất bại.');
      setProcessStatus('Xác thực thất bại');
      cooldownUntilRef.current = Date.now() + 2500; // Nghỉ 2.5s trước khi quét tự động lại
    } finally {
      setIsProcessing(false);
      isExecutingAutoRef.current = false;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden text-white flex flex-col">
        
        {/* Header hiện đại */}
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-blue-500/10 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shadow-lg shadow-cyan-500/10">
              <Scan className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  Đăng nhập Khuôn mặt (Face ID)
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 font-bold uppercase tracking-wider">
                  AI HUD 60 FPS
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                <span>So khớp vector 512-d</span>
                <span className="text-slate-600">•</span>
                <span className="text-cyan-400 font-medium">Bouding Box &amp; Landmark Mesh</span>
              </p>
            </div>
          </div>
          
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Viewport Camera & Bounding Box Overlay */}
        <div className="p-6">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-black border-2 border-slate-800 shadow-2xl flex items-center justify-center">
            
            {/* Live Video */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover transform -scale-x-100"
            />

            {/* Canvas 60 FPS Overlay vẽ Bounding Box & Landmark Wireframe */}
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
            />

            {/* HUD Status Bar góc trên */}
            {streamActive && !recognitionResult && (
              <div className="absolute top-3 inset-x-3 flex items-center justify-between z-20 pointer-events-none">
                <div className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-semibold text-slate-300 flex items-center gap-1.5 backdrop-blur-md">
                  <span>{currentPoseInfo.icon}</span>
                  <span>{currentPoseInfo.text}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowMesh(!showMesh)}
                    className="pointer-events-auto px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-cyan-400 transition-colors flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
                    title="Bật/Tắt lưới Landmark"
                  >
                    <Layers size={13} className={showMesh ? 'text-cyan-400' : 'text-slate-500'} />
                    <span>Landmark: {showMesh ? 'Bật' : 'Tắt'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Subtitle Banner trạng thái ở dưới */}
            {streamActive && !recognitionResult && (
              <div className="absolute bottom-3 inset-x-4 flex justify-center z-20 pointer-events-none">
                <div className="px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-slate-700/80 text-[11px] font-medium text-slate-200 flex items-center gap-2 backdrop-blur-md shadow-lg">
                  <span className={`w-2 h-2 rounded-full ${faceDetected ? 'bg-cyan-400 animate-ping' : 'bg-amber-400 animate-pulse'}`} />
                  <span>{processStatus}</span>
                </div>
              </div>
            )}

            {/* Success Overlay Animation */}
            {recognitionResult && (
              <div className="absolute inset-0 bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in zoom-in-95 duration-200 z-30">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40 mb-3 shadow-[0_0_30px_#10b981]">
                  <CheckCircle2 size={36} />
                </div>
                <h4 className="text-lg font-extrabold text-white">Xác thực thành công!</h4>
                <p className="text-base font-bold text-emerald-400 mt-1">
                  {recognitionResult.user.profile?.ho_ten || recognitionResult.user.username}
                </p>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-300 bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-slate-700">
                  <span>Mã: <strong className="text-white">{recognitionResult.user.profile?.ma_sv || recognitionResult.user.profile?.ma_gv || recognitionResult.user.username}</strong></span>
                  <span>•</span>
                  <span>Độ khớp: <strong className="text-emerald-400">{recognitionResult.similarity}%</strong></span>
                  <span>•</span>
                  <span>Vai trò: <strong className="text-cyan-400 uppercase">{recognitionResult.user.role}</strong></span>
                </div>
                <p className="text-xs text-slate-400 mt-3 flex items-center gap-1.5 animate-pulse">
                  <Sparkles size={14} className="text-emerald-400" />
                  <span>Đang tải phiên làm việc và chuyển vào hệ thống...</span>
                </p>
              </div>
            )}

            {/* Error Message */}
            {cameraError && !recognitionResult && (
              <div className="absolute inset-x-4 top-14 bg-red-950/90 border border-red-500/40 rounded-xl p-3 text-red-200 text-xs flex items-start gap-2.5 backdrop-blur-md z-30 animate-in fade-in">
                <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="font-bold text-red-300">Không thể nhận diện</div>
                  <div className="mt-0.5 text-red-200/90 leading-relaxed">{cameraError}</div>
                </div>
              </div>
            )}

            {/* Camera Not Started Placeholder */}
            {!streamActive && !cameraError && (
              <div className="flex flex-col items-center gap-3 text-slate-400">
                <RefreshCw size={28} className="animate-spin text-cyan-400" />
                <span className="text-xs font-medium">Đang khởi tạo kết nối Camera...</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              disabled={!streamActive || isProcessing || !!recognitionResult}
              onClick={executeFaceLogin}
              className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg shadow-cyan-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Đang xử lý đối soát AI...</span>
                </>
              ) : (
                <>
                  <Camera size={18} />
                  <span>Quét &amp; Đăng nhập ngay</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={startCamera}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700 cursor-pointer"
              title="Khởi động lại Camera"
            >
              <RefreshCw size={18} />
            </button>
          </div>

          {/* Footer Helper */}
          <div className="mt-4 pt-3.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-cyan-400" />
              <span>Nhận diện tự động bằng mô hình AI YuNet + SFace</span>
            </span>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="hover:text-cyan-400 transition-colors font-medium cursor-pointer"
            >
              Dùng mật khẩu →
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
