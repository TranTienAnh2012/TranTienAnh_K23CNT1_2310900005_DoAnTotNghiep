import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { studentService } from '../../services/studentService';
import { useGeolocation } from '../../hooks/useGeolocation';
import {
  checkGpsInRange,
  DEFAULT_CAMPUS_LAT,
  DEFAULT_CAMPUS_LNG,
  DEFAULT_ALLOWED_RADIUS
} from '../../utils/gpsHelper';
import {
  Camera,
  ScanFace,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  RefreshCw,
  UserCheck,
  X,
  Clock,
  MapPin,
  Building,
  Zap,
  Calendar,
  Layers,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  Navigation,
  CheckCircle,
  AlertTriangle,
  Lock,
  Unlock,
  GraduationCap,
  Ticket,
  Ban
} from 'lucide-react';

function formatDateVi(dateStr) {
  if (!dateStr) return '---';
  const raw = String(dateStr).substring(0, 10);
  const parts = raw.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return raw;
}

function formatTimeShort(t) {
  if (!t) return '---';
  return String(t).substring(0, 5);
}

function formatDateTimeVi(dateInput) {
  if (!dateInput) return '---';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} • ${d.toLocaleDateString('vi-VN')}`;
}

function getLocalYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function evalClientExamWindow(exam, nowDate) {
  const ymd = exam.date_ymd || (exam.ngay_thi ? String(exam.ngay_thi).substring(0, 10) : null);
  const todayYmd = getLocalYmd(nowDate);
  let startAt = exam.start_at ? new Date(exam.start_at) : null;
  let endAt = exam.end_at ? new Date(exam.end_at) : null;
  let openAt = exam.checkin_open_at ? new Date(exam.checkin_open_at) : null;

  if (!startAt || !endAt || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    const sm = String(exam.gio_bat_dau || '07:30').match(/^(\d{1,2}):(\d{2})/);
    const em = String(exam.gio_ket_thuc || '09:30').match(/^(\d{1,2}):(\d{2})/);
    if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd) && sm && em) {
      const [yy, mm, dd] = ymd.split('-').map(Number);
      startAt = new Date(yy, mm - 1, dd, parseInt(sm[1], 10), parseInt(sm[2], 10), 0);
      endAt = new Date(yy, mm - 1, dd, parseInt(em[1], 10), parseInt(em[2], 10), 0);
      openAt = new Date(startAt.getTime() - 30 * 60000);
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
    exam.checkin_open_label ||
    (openAt ? openAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '');

  return {
    isExpired,
    isTooEarly,
    isInWindow: !isExpired && !isTooEarly,
    openLabel,
    isToday
  };
}

export default function ExamCheckin() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialExamId = searchParams.get('examId');

  // Bước 1 (Lịch/Danh sách phòng thi) vs Bước 2 (Khung Camera xác thực phòng thi)
  const [activeExam, setActiveExam] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'open' | 'closed' | 'checked_in'

  // Dữ liệu từ API
  const [studentInfo, setStudentInfo] = useState(null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(true);
  const [gateNotice, setGateNotice] = useState('');
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    const tick = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // GPS Coordinates & Cấu hình khuôn viên thi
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
  } = useGeolocation('campus', gpsConfig);

  const gpsStatus = useMemo(() => checkGpsInRange(coords, gpsConfig), [coords, gpsConfig]);
  const gpsStatusRef = useRef(gpsStatus);
  useEffect(() => {
    gpsStatusRef.current = gpsStatus;
  }, [gpsStatus]);

  useEffect(() => {
    studentService
      .getGpsConfig()
      .then((res) => {
        const cfg = res?.success ? res.data : res?.data?.success ? res.data.data : null;
        if (cfg) setGpsConfig(cfg);
      })
      .catch(() => {});
  }, []);

  // Video & Canvases (Bước 2)
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const processCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);
  const detectionIntervalRef = useRef(null);

  // Smooth LERP HUD Tracking 60 FPS
  const targetBoxRef = useRef(null);
  const currentBoxRef = useRef(null);
  const targetLandmarksRef = useRef(null);
  const currentLandmarksRef = useRef(null);
  const lastPoseInfoRef = useRef({ icon: '👤', text: 'Chờ camera...' });

  // Biometrics Controls
  const [showMesh, setShowMesh] = useState(true);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoStatusText, setAutoStatusText] = useState('Đang quét tìm khuôn mặt thí sinh...');
  const [faceDetected, setFaceDetected] = useState(false);
  const [currentPoseInfo, setCurrentPoseInfo] = useState({ icon: '👤', text: 'Chờ camera...' });
  const [errorMsg, setErrorMsg] = useState('');

  // Thẻ xác nhận vào phòng thi điện tử (sau khi check-in hoặc xem lại)
  const [passCardData, setPassCardData] = useState(null);

  const stableFaceCountRef = useRef(0);
  const isExecutingAutoRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const activeExamRef = useRef(activeExam);
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    activeExamRef.current = activeExam;
  }, [activeExam]);

  // Nạp danh sách phòng thi / lịch thi của sinh viên
  const loadExams = useCallback(async (silent = false) => {
    try {
      if (!silent) setExamsLoading(true);
      const res = await studentService.getMyExams();
      const list = Array.isArray(res?.data) ? res.data : [];
      setExams(list);
      if (res?.studentInfo) setStudentInfo(res.studentInfo);

      if (activeExamRef.current) {
        const updated = list.find(
          (e) => String(e.ca_thi_id) === String(activeExamRef.current.ca_thi_id)
        );
        if (updated) setActiveExam(updated);
      }

      // Hỗ trợ deep-link ?examId=... (chỉ mở thẳng Bước 2 khi phòng thi đang mở hợp lệ)
      if (initialExamId && !deepLinkHandledRef.current && list.length > 0) {
        deepLinkHandledRef.current = true;
        const matched = list.find((e) => String(e.ca_thi_id) === String(initialExamId));
        if (matched) {
          if (matched.can_checkin) {
            setActiveExam(matched);
            setGateNotice('');
          } else if (matched.trang_thai === 'checkin') {
            setGateNotice(`Bạn đã check-in thành công phòng thi ${matched.phong_thi} (${matched.ten_mon}).`);
          } else if (matched.is_forbidden) {
            setGateNotice(`Học phần "${matched.ten_mon}" hiện đang ở trạng thái không đủ điều kiện dự thi (Cấm thi).`);
          } else {
            setGateNotice(`Phòng thi ${matched.phong_thi} (${matched.ten_mon}) hiện chưa mở cổng check-in. Vui lòng chờ giám thị.`);
          }
        }
      }
    } catch (err) {
      console.warn('Lỗi nạp danh sách ca thi:', err.message);
    } finally {
      if (!silent) setExamsLoading(false);
    }
  }, [initialExamId]);

  useEffect(() => {
    loadExams(false);
  }, [loadExams]);

  // Tự động làm mới mỗi 15 giây khi ở Bước 1 để cập nhật ngay khi giám thị mở cổng phòng thi
  useEffect(() => {
    if (activeExam) return;
    const timer = setInterval(() => {
      loadExams(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [activeExam, loadExams]);

  useEffect(() => {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 320;
    pCanvas.height = 240;
    processCanvasRef.current = pCanvas;
  }, []);

  // Tắt camera & dọn dẹp interval + RAF hoàn toàn
  const stopCamera = useCallback(() => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    targetBoxRef.current = null;
    currentBoxRef.current = null;
    targetLandmarksRef.current = null;
    currentLandmarksRef.current = null;
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
    setIsCameraActive(false);
    setFaceDetected(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Chuyển từ Bước 1 (chọn phòng thi) sang Bước 2 (mở giao diện camera)
  const handleSelectExamRoom = (exam) => {
    if (!exam) return;
    setErrorMsg('');
    setGateNotice('');

    if (exam.trang_thai === 'checkin') {
      setPassCardData({
        ho_ten: studentInfo?.ho_ten,
        ma_sv: studentInfo?.ma_sv,
        mon_thi: exam.ten_mon,
        so_bao_danh: exam.so_bao_danh,
        vi_tri_ngoi: exam.vi_tri_ngoi,
        phong_thi: exam.phong_thi,
        ngay_thi: exam.ngay_thi,
        gio_bat_dau: exam.gio_bat_dau,
        gio_ket_thuc: exam.gio_ket_thuc,
        thoi_gian_checkin: exam.thoi_gian_checkin,
        similarityScore: exam.similarity_score
      });
      return;
    }

    const rt = evalClientExamWindow(exam, nowClock);
    if (rt.isExpired) {
      setGateNotice(`Ca thi "${exam.ten_mon}" đã kết thúc theo thời gian thực, không thể check-in.`);
      loadExams(true);
      return;
    }
    if (rt.isTooEarly) {
      setGateNotice(
        `Còn quá sớm để check-in phòng thi "${exam.ten_mon}". Cổng chỉ mở trong ngày thi từ ${rt.openLabel} ngày ${formatDateVi(exam.ngay_thi)} (trước giờ thi 30 phút).`
      );
      return;
    }
    if (studentInfo && !studentInfo.has_face_registered) {
      setGateNotice('Bạn chưa đăng ký mẫu khuôn mặt Face AI. Vui lòng hoàn tất đăng ký khuôn mặt trước khi vào phòng thi.');
      return;
    }
    if (exam.is_forbidden) {
      setGateNotice(`Bạn không đủ điều kiện dự thi (cấm thi) học phần "${exam.ten_mon}".`);
      return;
    }
    if (!exam.is_active) {
      setGateNotice(`Cổng check-in phòng thi ${exam.phong_thi} hiện đang đóng. Vui lòng chờ giám thị mở cổng.`);
      return;
    }

    setActiveExam(exam);
  };

  const handleBackToSchedule = () => {
    stopCamera();
    setActiveExam(null);
    setErrorMsg('');
    if (searchParams.get('examId')) {
      setSearchParams({});
    }
    loadExams(true);
  };

  const mapPoseToDirection = (poseData) => {
    if (!poseData) return { icon: '👤', text: 'Đang theo dõi...' };
    const p = poseData.pose || '';
    const yaw = poseData.yaw || 0;
    const pitch = poseData.pitch || 0;

    if (p === 'STRAIGHT' || (Math.abs(yaw) < 12 && Math.abs(pitch) < 12)) {
      return { icon: '🎯', text: 'Nhìn thẳng (Chuẩn)' };
    }
    if (yaw < -12) return { icon: '⬅️', text: 'Quay phải' };
    if (yaw > 12) return { icon: '➡️', text: 'Quay trái' };
    if (pitch > 10) return { icon: '⬇️', text: 'Cúi xuống' };
    if (pitch < -10) return { icon: '⬆️', text: 'Ngửa lên' };
    return { icon: '👤', text: 'Chính diện' };
  };

  const startHUDAnimation = () => {
    const render = () => {
      const canvas = overlayCanvasRef.current;
      const video = videoRef.current;

      if (canvas && video && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const LERP_FACTOR = 0.25;
        if (targetBoxRef.current) {
          if (!currentBoxRef.current) {
            currentBoxRef.current = { ...targetBoxRef.current };
          } else {
            currentBoxRef.current.x += (targetBoxRef.current.x - currentBoxRef.current.x) * LERP_FACTOR;
            currentBoxRef.current.y += (targetBoxRef.current.y - currentBoxRef.current.y) * LERP_FACTOR;
            currentBoxRef.current.w += (targetBoxRef.current.w - currentBoxRef.current.w) * LERP_FACTOR;
            currentBoxRef.current.h += (targetBoxRef.current.h - currentBoxRef.current.h) * LERP_FACTOR;
          }
        } else {
          currentBoxRef.current = null;
        }

        if (targetLandmarksRef.current) {
          if (!currentLandmarksRef.current) {
            currentLandmarksRef.current = { ...targetLandmarksRef.current };
          } else {
            const cur = currentLandmarksRef.current;
            const tgt = targetLandmarksRef.current;
            Object.keys(tgt).forEach((k) => {
              if (cur[k] && tgt[k]) {
                cur[k].x += (tgt[k].x - cur[k].x) * LERP_FACTOR;
                cur[k].y += (tgt[k].y - cur[k].y) * LERP_FACTOR;
              } else if (tgt[k]) {
                cur[k] = { ...tgt[k] };
              }
            });
          }
        } else {
          currentLandmarksRef.current = null;
        }

        if (currentBoxRef.current) {
          const { x, y, w, h } = currentBoxRef.current;
          const poseInfo = lastPoseInfoRef.current;
          const isGpsOk = Boolean(gpsStatusRef.current?.isWithinRange);
          const strokeColor = !isGpsOk ? '#ef4444' : '#38bdf8';

          ctx.save();
          const bracketLen = Math.min(w, h) * 0.22;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = strokeColor;
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = 10;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          ctx.beginPath();
          ctx.moveTo(x, y + bracketLen); ctx.lineTo(x, y); ctx.lineTo(x + bracketLen, y);
          ctx.moveTo(x + w - bracketLen, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + bracketLen);
          ctx.moveTo(x, y + h - bracketLen); ctx.lineTo(x, y + h); ctx.lineTo(x + bracketLen, y + h);
          ctx.moveTo(x + w - bracketLen, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - bracketLen);
          ctx.stroke();

          if (showMesh && currentLandmarksRef.current) {
            const lm = currentLandmarksRef.current;
            const extraPts = {
              forehead: { x: x + w * 0.5, y: y + h * 0.12 },
              cheekLeft: { x: x + w * 0.14, y: y + h * 0.62 },
              cheekRight: { x: x + w * 0.86, y: y + h * 0.62 },
              chin: { x: x + w * 0.5, y: y + h * 0.97 },
              noseBridge: {
                x: ((lm.left_eye?.x || x + w * 0.35) + (lm.right_eye?.x || x + w * 0.65)) / 2,
                y: ((lm.left_eye?.y || y + h * 0.4) + (lm.right_eye?.y || y + h * 0.4)) / 2
              }
            };
            const resolvePt = (id) => lm[id] || extraPts[id] || { x, y };
            const connections = [
              ['forehead', 'noseBridge'],
              ['right_eye', 'left_eye'],
              ['right_eye', 'nose_tip'],
              ['left_eye', 'nose_tip'],
              ['noseBridge', 'nose_tip'],
              ['cheekLeft', 'nose_tip'],
              ['cheekRight', 'nose_tip'],
              ['nose_tip', 'mouth_right'],
              ['nose_tip', 'mouth_left'],
              ['mouth_right', 'mouth_left'],
              ['mouth_right', 'chin'],
              ['mouth_left', 'chin']
            ];

            ctx.lineWidth = 1.2;
            ctx.strokeStyle = isGpsOk ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.45)';
            ctx.beginPath();
            connections.forEach(([p1, p2]) => {
              const pt1 = resolvePt(p1);
              const pt2 = resolvePt(p2);
              ctx.moveTo(pt1.x, pt1.y);
              ctx.lineTo(pt2.x, pt2.y);
            });
            ctx.stroke();

            [lm.right_eye, lm.left_eye, lm.nose_tip, lm.mouth_right, lm.mouth_left, extraPts.forehead, extraPts.chin].forEach(
              (pt) => {
                if (!pt) return;
                ctx.fillStyle = strokeColor;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 2.5, 0, 2 * Math.PI);
                ctx.fill();
              }
            );
          }

          // Floating label (vẽ thẳng, không bị ngược chữ vì canvas không bị flip)
          const badgeText = isGpsOk
            ? `THÍ SINH • ${poseInfo.text}`
            : `NGOÀI PHẠM VI GPS PHÒNG THI`;
          ctx.font = 'bold 12px Inter, sans-serif';
          const badgeW = Math.max(200, ctx.measureText(badgeText).width + 24);
          const badgeH = 26;
          const badgeX = x + (w - badgeW) / 2;
          const badgeY = Math.max(10, y - badgeH - 10);

          ctx.shadowBlur = 0;
          ctx.fillStyle = isGpsOk ? 'rgba(15, 23, 42, 0.88)' : 'rgba(127, 29, 29, 0.92)';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
          else ctx.rect(badgeX, badgeY, badgeW, badgeH);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2);
          ctx.restore();
        }
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);
  };

  const fallbackClientDetection = (video) => {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const boxW = vw * 0.42;
    const boxH = boxW * 1.25;
    const boxX = (vw - boxW) / 2;
    const boxY = (vh - boxH) / 2;

    targetBoxRef.current = { x: boxX, y: boxY, w: boxW, h: boxH };
    targetLandmarksRef.current = {
      right_eye: { x: boxX + boxW * 0.32, y: boxY + boxH * 0.38 },
      left_eye: { x: boxX + boxW * 0.68, y: boxY + boxH * 0.38 },
      nose_tip: { x: boxX + boxW * 0.5, y: boxY + boxH * 0.55 },
      mouth_right: { x: boxX + boxW * 0.36, y: boxY + boxH * 0.74 },
      mouth_left: { x: boxX + boxW * 0.64, y: boxY + boxH * 0.74 }
    };

    const pose = { icon: '🎯', text: 'Nhìn thẳng (Chuẩn)' };
    lastPoseInfoRef.current = pose;
    setCurrentPoseInfo(pose);
    setFaceDetected(true);
  };

  const startDetectionLoop = () => {
    let isDetecting = false;
    if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);

    detectionIntervalRef.current = setInterval(async () => {
      if (!streamRef.current || !videoRef.current || isDetecting) return;
      const video = videoRef.current;
      if (video.readyState < 2 || video.videoWidth === 0) return;

      isDetecting = true;
      try {
        const pCanvas = processCanvasRef.current;
        if (!pCanvas) return;
        const pCtx = pCanvas.getContext('2d');
        pCtx.drawImage(video, 0, 0, pCanvas.width, pCanvas.height);

        const blob = await new Promise((resolve) => pCanvas.toBlob(resolve, 'image/jpeg', 0.5));
        if (!blob) return;

        const formData = new FormData();
        formData.append('file', blob, 'frame.jpg');

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 600);

        try {
          const res = await fetch('http://localhost:8000/detect-pose', {
            method: 'POST',
            body: formData,
            signal: controller.signal
          });
          clearTimeout(timeoutId);

          if (res.ok) {
            const data = await res.json();
            if (data.face_detected && data.bbox) {
              const scaleX = video.videoWidth / pCanvas.width;
              const scaleY = video.videoHeight / pCanvas.height;
              const bw = data.bbox.width * scaleX;
              const bh = data.bbox.height * scaleY;
              // Mirror X để khớp với video lật gương
              targetBoxRef.current = {
                x: video.videoWidth - (data.bbox.x * scaleX + bw),
                y: data.bbox.y * scaleY,
                w: bw,
                h: bh
              };

              if (data.landmarks) {
                const scaledLm = {};
                for (const [k, pt] of Object.entries(data.landmarks)) {
                  if (pt) {
                    scaledLm[k] = { x: video.videoWidth - pt.x * scaleX, y: pt.y * scaleY };
                  }
                }
                targetLandmarksRef.current = scaledLm;
              }

              const pose = mapPoseToDirection(data.pose);
              lastPoseInfoRef.current = pose;
              setCurrentPoseInfo(pose);
              setFaceDetected(true);

              const currentGps = gpsStatusRef.current;
              if (!currentGps?.isWithinRange) {
                stableFaceCountRef.current = 0;
                setAutoStatusText(
                  currentGps?.status === 'NO_GPS'
                    ? 'Chờ tọa độ GPS trong khuôn viên phòng thi...'
                    : `Ngoài phạm vi phòng thi (${currentGps?.distanceMeters}m > ${currentGps?.allowedRadius}m) — Đã khóa!`
                );
                return;
              }

              const isStraight = pose.text.includes('thẳng') || pose.text.includes('Chuẩn');
              if (isStraight && Date.now() > cooldownUntilRef.current) {
                stableFaceCountRef.current += 1;
                setAutoStatusText(
                  `GPS hợp lệ (${currentGps.distanceMeters}m)! Đang xác thực thí sinh (${stableFaceCountRef.current}/2)...`
                );
                if (stableFaceCountRef.current >= 2 && !isExecutingAutoRef.current) {
                  isExecutingAutoRef.current = true;
                  handleExecuteExamCheckin();
                }
              } else {
                stableFaceCountRef.current = 0;
                setAutoStatusText(
                  isStraight ? 'Vui lòng giữ yên khuôn mặt...' : 'Vui lòng nhìn thẳng vào camera...'
                );
              }
            } else {
              targetBoxRef.current = null;
              targetLandmarksRef.current = null;
              setFaceDetected(false);
              stableFaceCountRef.current = 0;
              setAutoStatusText('Đang quét tìm khuôn mặt thí sinh...');
              setCurrentPoseInfo({ icon: '👤', text: 'Chờ khuôn mặt...' });
            }
          } else {
            fallbackClientDetection(video);
          }
        } catch {
          fallbackClientDetection(video);
        }
      } catch (err) {
        console.warn('Detection error:', err);
      } finally {
        isDetecting = false;
      }
    }, 120);
  };

  const startCamera = async () => {
    if (!activeExamRef.current?.can_checkin) {
      setErrorMsg('Phòng thi này chưa mở cổng check-in hoặc bạn không đủ điều kiện.');
      return;
    }

    setCameraLoading(true);
    setErrorMsg('');
    stableFaceCountRef.current = 0;
    isExecutingAutoRef.current = false;
    cooldownUntilRef.current = Date.now() + 800;
    setAutoStatusText('Đang khởi động camera xác minh danh tính thí sinh...');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ truy cập Webcam');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current
            .play()
            .then(() => {
              setIsCameraActive(true);
              setCameraLoading(false);
              startDetectionLoop();
              startHUDAnimation();
            })
            .catch(() => {
              setCameraLoading(false);
            });
        };
      }
    } catch (err) {
      setErrorMsg('Không thể mở camera. Vui lòng cấp quyền truy cập camera trong trình duyệt.');
      setCameraLoading(false);
      setIsCameraActive(false);
    }
  };

  const handleExecuteExamCheckin = async () => {
    const currentExam = activeExamRef.current;
    if (isSubmitting || !currentExam?.ca_thi_id) {
      isExecutingAutoRef.current = false;
      return;
    }

    const currentGpsCheck = checkGpsInRange(coords, gpsConfig);
    if (!currentGpsCheck.isWithinRange) {
      setErrorMsg(currentGpsCheck.message);
      setAutoStatusText(
        `Ngoài phạm vi phòng thi (${currentGpsCheck.distanceMeters ?? 'Chưa có'}m > ${currentGpsCheck.allowedRadius}m) — Check-in bị chặn.`
      );
      isExecutingAutoRef.current = false;
      return;
    }

    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setErrorMsg('Camera chưa sẵn sàng, vui lòng thử lại.');
      isExecutingAutoRef.current = false;
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      const capCanvas = document.createElement('canvas');
      capCanvas.width = video.videoWidth;
      capCanvas.height = video.videoHeight;
      const cCtx = capCanvas.getContext('2d');
      cCtx.drawImage(video, 0, 0);

      const imageBlob = await new Promise((resolve) => capCanvas.toBlob(resolve, 'image/jpeg', 0.94));

      const formData = new FormData();
      formData.append('examId', currentExam.ca_thi_id);
      formData.append('latitude', coords.latitude);
      formData.append('longitude', coords.longitude);
      formData.append('captured_image', imageBlob, 'exam_checkin.jpg');

      const res = await studentService.checkinExam(formData);
      if (res?.success) {
        stopCamera();
        setPassCardData(res.data);
        loadExams(true);
      } else {
        setErrorMsg(res?.message || 'Check-in phòng thi không thành công. Vui lòng thử lại!');
        cooldownUntilRef.current = Date.now() + 3000;
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ điểm danh phòng thi.'
      );
      cooldownUntilRef.current = Date.now() + 3000;
    } finally {
      setIsSubmitting(false);
      isExecutingAutoRef.current = false;
      stableFaceCountRef.current = 0;
    }
  };

  // Chỉ giữ lại các ca thi còn hiệu lực (hôm nay & sắp tới, tự động ẩn hoàn toàn lịch thi cũ đã quá hạn)
  const liveExams = useMemo(
    () =>
      exams
        .map((ex) => {
          const rt = evalClientExamWindow(ex, nowClock);
          return {
            ...ex,
            _rt: rt,
            _canCheckinNow: rt.isInWindow && Boolean(ex.is_active) && !ex.is_forbidden && ex.trang_thai !== 'checkin'
          };
        })
        .filter((ex) => !ex._rt.isExpired),
    [exams, nowClock]
  );

  // Thống kê & bộ lọc danh sách phòng thi ở Bước 1
  const openCount = liveExams.filter((e) => e._canCheckinNow).length;
  const checkedInCount = liveExams.filter((e) => e.trang_thai === 'checkin').length;
  const closedCount = liveExams.filter((e) => !e._canCheckinNow && e.trang_thai !== 'checkin').length;

  const filteredExams = useMemo(() => {
    if (statusFilter === 'open') return liveExams.filter((e) => e._canCheckinNow);
    if (statusFilter === 'checked_in') return liveExams.filter((e) => e.trang_thai === 'checkin');
    if (statusFilter === 'closed') return liveExams.filter((e) => !e._canCheckinNow && e.trang_thai !== 'checkin');
    return liveExams;
  }, [liveExams, statusFilter]);

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ── HEADER BANNER & STEPPER ─────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-[#0b192e] via-[#1B4498] to-blue-800 rounded-2xl p-5 sm:p-7 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-sky-200 text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {activeExam
                ? 'Bước 2 / 2 • Trạm Xác Thực Thí Sinh Face AI'
                : 'Bước 1 / 2 • Lịch & Danh Sách Phòng Thi Học Phần'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Check-in Phòng Thi Học Phần
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
            {activeExam
              ? `Đang mở khung xác thực khuôn mặt Face AI + GPS cho phòng thi ${activeExam.phong_thi} (${activeExam.ten_mon}).`
              : 'Kiểm tra lịch thi, số báo danh và vị trí ngồi của bạn. Nhấn vào phòng thi đang mở cổng để khởi động Camera xác thực thí sinh.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sky-100 text-xs font-mono font-bold">
            <Clock className="w-3.5 h-3.5 text-sky-300" />
            <span>
              {nowClock.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} •{' '}
              {nowClock.toLocaleDateString('vi-VN')}
            </span>
          </div>

          {activeExam ? (
            <button
              type="button"
              onClick={handleBackToSchedule}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại lịch phòng thi</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                loadExams(false);
                refreshLocation();
              }}
              disabled={examsLoading || gpsLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${examsLoading ? 'animate-spin' : ''}`} />
              <span>Làm mới lịch thi</span>
            </button>
          )}
        </div>
      </div>

      {/* Thẻ thông tin thí sinh */}
      {studentInfo && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-[#1B4498] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="text-xs">
              <div className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                <span>{studentInfo.ho_ten}</span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {studentInfo.ma_sv}
                </span>
              </div>
              <div className="text-slate-500 mt-0.5">
                Lớp: <strong className="text-slate-700">{studentInfo.ten_lop || '---'}</strong>
                {studentInfo.ten_khoa ? ` • ${studentInfo.ten_khoa}` : ''}
              </div>
            </div>
          </div>

          <div>
            {studentInfo.has_face_registered ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Hồ sơ Face AI sẵn sàng dự thi
              </span>
            ) : (
              <Link
                to="/student/face-registration"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-xs font-bold transition-colors"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Chưa đăng ký khuôn mặt — Đăng ký ngay</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Thông báo nghiệp vụ */}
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
          BƯỚC 1: DANH SÁCH / LỊCH PHÒNG THI HỌC PHẦN (KHÔNG HIỂN THỊ CAMERA)
      ==================================================================== */}
      {!activeExam ? (
        <div className="space-y-5">
          {/* Bộ lọc nhanh */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'Lịch thi hiện tại & sắp tới', count: liveExams.length },
                { id: 'open', label: 'Đang mở phòng thi', count: openCount },
                { id: 'checked_in', label: 'Đã check-in', count: checkedInCount },
                { id: 'closed', label: 'Chưa đến giờ / Đóng', count: closedCount }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#1B4498] text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#1B4498]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                      statusFilter === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {openCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {openCount} phòng thi đang mở check-in
              </span>
            )}
          </div>

          {/* Danh sách thẻ phòng thi */}
          {examsLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-[#1B4498] mx-auto mb-2" />
              <p className="text-xs font-semibold">Đang tải lịch phòng thi của bạn...</p>
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">Hiện không có phòng thi nào sắp diễn ra</h3>
              <p className="text-xs text-slate-500">
                Các lịch thi cũ đã quá giờ kết thúc được tự động ẩn. Lịch thi mới trong hôm nay và sắp tới sẽ hiển thị tại đây khi Phòng Khảo thí xếp phòng thi cho bạn.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredExams.map((ex) => {
                const rt = ex._rt;
                const isOpen = ex._canCheckinNow;
                const isCheckedIn = ex.trang_thai === 'checkin';
                const isSuspicious = ex.trang_thai === 'suspicious';
                const isForbidden = ex.is_forbidden;
                const isTooEarly = rt.isTooEarly;

                return (
                  <div
                    key={ex.ca_thi_id}
                    className={`rounded-2xl border p-5 bg-white transition-all flex flex-col justify-between gap-4 ${
                      isOpen
                        ? 'border-blue-400 ring-2 ring-blue-100 shadow-md'
                        : isCheckedIn
                          ? 'border-emerald-200 bg-emerald-50/15'
                          : isForbidden
                            ? 'border-rose-200 bg-rose-50/20'
                            : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-50 text-[#1B4498] border border-blue-100">
                            {ex.ma_mon}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                            <Building className="w-3 h-3 text-[#1B4498]" />
                            Phòng {ex.phong_thi}
                          </span>
                        </div>

                        {isForbidden ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <Ban className="w-3 h-3" />
                            Cấm thi
                          </span>
                        ) : isCheckedIn ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã vào phòng thi
                          </span>
                        ) : isTooEarly ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-[#1B4498] border border-blue-200">
                            <Clock className="w-3 h-3" />
                            Chưa đến giờ ({rt.isToday ? `Mở từ ${rt.openLabel}` : formatDateVi(ex.ngay_thi)})
                          </span>
                        ) : isSuspicious && isOpen ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Cần xác minh lại
                          </span>
                        ) : isOpen ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Đang mở check-in
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <Lock className="w-3 h-3" />
                            Chờ giám thị mở cổng
                          </span>
                        )}
                      </div>

                      {/* Subject Title */}
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                          {ex.ten_mon}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {ex.ten_hoc_ky} {ex.nam_hoc ? `• ${ex.nam_hoc}` : ''}
                        </p>
                      </div>

                      {/* SBD + Vị trí ngồi */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Số báo danh</div>
                          <div className="text-base font-extrabold text-[#1B4498] font-mono mt-0.5">
                            {ex.so_bao_danh || 'Chưa cấp'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Vị trí ngồi</div>
                          <div className="text-base font-extrabold text-slate-900 mt-0.5">
                            {ex.vi_tri_ngoi || 'Theo SBD'}
                          </div>
                        </div>
                      </div>

                      {/* Schedule & Proctor details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#1B4498] shrink-0" />
                          <span>
                            Ngày thi: <strong className="text-slate-900">{formatDateVi(ex.ngay_thi)}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#1B4498] shrink-0" />
                          <span>
                            Giờ thi:{' '}
                            <strong className="text-slate-900">
                              {formatTimeShort(ex.gio_bat_dau)} – {formatTimeShort(ex.gio_ket_thuc)}
                            </strong>
                          </span>
                        </div>
                        {ex.ten_giam_thi && (
                          <div className="flex items-center gap-1.5 sm:col-span-2">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              Giám thị: <strong className="text-slate-800">{ex.ten_giam_thi}</strong>
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Status detail note */}
                      {isCheckedIn && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-800">
                          Đã check-in lúc <strong>{formatDateTimeVi(ex.thoi_gian_checkin)}</strong>
                          {ex.similarity_score
                            ? ` • Độ khớp Face AI: ${(ex.similarity_score * 100).toFixed(1)}%`
                            : ''}
                        </div>
                      )}
                      {isTooEarly && !isForbidden && !isCheckedIn && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
                          Chưa đến khung giờ check-in. Cổng phòng thi chỉ mở trong ngày thi từ{' '}
                          <strong>{rt.openLabel}</strong> ngày <strong>{formatDateVi(ex.ngay_thi)}</strong> (trước giờ thi 30 phút).
                        </div>
                      )}
                      {isSuspicious && isOpen && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800">
                          Lần quét trước chưa trùng khớp khuôn mặt. Bạn có thể quét lại nơi đủ ánh sáng hoặc liên hệ giám thị kiểm tra trực tiếp.
                        </div>
                      )}
                    </div>

                    {/* Action Button */}
                    <div>
                      {isOpen ? (
                        <button
                          type="button"
                          onClick={() => handleSelectExamRoom(ex)}
                          className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                        >
                          <ScanFace className="w-4 h-4 shrink-0" />
                          <span>Vào Phòng Thi &amp; Mở Camera Check-in</span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </button>
                      ) : isCheckedIn ? (
                        <button
                          type="button"
                          onClick={() => handleSelectExamRoom(ex)}
                          className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Ticket className="w-4 h-4 shrink-0" />
                          <span>Xem Thẻ Xác Nhận Vào Phòng Thi</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-not-allowed"
                        >
                          {isForbidden ? (
                            <Ban className="w-3.5 h-3.5 shrink-0" />
                          ) : isTooEarly ? (
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {isForbidden
                              ? 'Không đủ điều kiện dự thi'
                              : isTooEarly
                                ? `Chưa đến giờ (Mở từ ${rt.openLabel} • ${formatDateVi(ex.ngay_thi)})`
                                : 'Cổng phòng thi đang đóng'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quy chế phòng thi */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-[#1B4498] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              Quy trình &amp; Quy chế Check-in Phòng thi
            </div>
            <ul className="list-disc pl-5 text-[11px] text-slate-600 space-y-1 leading-relaxed">
              <li>Thí sinh kiểm tra đúng <strong>Phòng thi, Số báo danh và Vị trí ngồi</strong>, sau đó nhấp vào phòng thi đang mở cổng để khởi động Camera xác thực.</li>
              <li>Có mặt tại khu vực phòng thi trước giờ phát đề tối thiểu 15 phút để đảm bảo tín hiệu GPS nằm trong bán kính cho phép.</li>
              <li>Ảnh chụp xác thực được truyền trực tiếp về bảng Giám sát của Giám thị; trường hợp không khớp khuôn mặt hệ thống sẽ đánh dấu cảnh báo để giám thị kiểm tra thẻ sinh viên.</li>
            </ul>
          </div>
        </div>
      ) : (
        /* ====================================================================
           BƯỚC 2: TRẠM CAMERA NHẬN DIỆN KHUÔN MẶT & GPS PHÒNG THI
        ==================================================================== */
        <div className="space-y-5">
          {/* Thông báo lỗi */}
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Cảnh báo xác minh thí sinh</div>
                  <div className="mt-0.5">{errorMsg}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="text-rose-700 hover:text-rose-900 cursor-pointer"
                aria-label="Đóng lỗi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Thẻ tóm tắt phòng thi đang check-in */}
          <div className="bg-white rounded-2xl border border-blue-200 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-50 text-[#1B4498] border border-blue-100">
                  SBD: {activeExam.so_bao_danh || '---'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700">
                  Phòng {activeExam.phong_thi} • {activeExam.vi_tri_ngoi || 'Theo SBD'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Unlock className="w-3 h-3" /> Cổng đang mở
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {activeExam.ten_mon} ({activeExam.ma_mon})
              </h2>
              <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#1B4498]" />
                  {formatDateVi(activeExam.ngay_thi)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#1B4498]" />
                  {formatTimeShort(activeExam.gio_bat_dau)} – {formatTimeShort(activeExam.gio_ket_thuc)}
                </span>
                {activeExam.ten_giam_thi && (
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    Giám thị: {activeExam.ten_giam_thi}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleBackToSchedule}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Đổi phòng thi</span>
            </button>
          </div>

          {/* Main 2-Column Grid (Responsive) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Camera Terminal */}
            <div className="lg:col-span-7 bg-slate-950 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
              {/* Top bar */}
              <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isCameraActive ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-slate-500'
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-200 tracking-wider uppercase">
                    Terminal Xác Thực Thí Sinh
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMesh(!showMesh)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    showMesh
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Lưới 3D {showMesh ? 'Bật' : 'Tắt'}</span>
                </button>
              </div>

              {/* Video Area + Responsive Status Pill Bar */}
              <div className="relative flex flex-col bg-slate-950">
                <div className="relative aspect-[4/3] sm:aspect-[16/10] bg-slate-950 flex items-center justify-center overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover -scale-x-100 ${isCameraActive ? 'block' : 'hidden'}`}
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className={`absolute inset-0 w-full h-full pointer-events-none z-10 ${isCameraActive ? 'block' : 'hidden'}`}
                  />

                  {!isCameraActive && !cameraLoading && (
                    <div className="text-center p-5 sm:p-6 space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-sky-300 flex items-center justify-center mx-auto">
                        <ScanFace className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Camera Xác Thực Đang Chờ</h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                          Bật camera để hệ thống tự động đối chiếu khuôn mặt thí sinh với hồ sơ sinh trắc học và xác nhận vào phòng thi <strong>{activeExam.phong_thi}</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={startCamera}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-700 text-white text-xs font-bold shadow-lg transition-colors cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Bật Camera Check-in Phòng Thi</span>
                      </button>
                    </div>
                  )}

                  {cameraLoading && (
                    <div className="text-center space-y-2 text-slate-200">
                      <Loader2 className="w-9 h-9 animate-spin text-sky-400 mx-auto" />
                      <p className="text-xs font-semibold">Đang khởi tạo ống kính AI...</p>
                    </div>
                  )}

                  {isSubmitting && (
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center gap-2.5 text-white">
                      <Loader2 className="w-9 h-9 animate-spin text-sky-400" />
                      <p className="text-xs font-bold uppercase tracking-wider text-sky-200 text-center px-4">
                        Đang đối soát thí sinh ArcFace &amp; GPS...
                      </p>
                    </div>
                  )}
                </div>

                {/* Trên < sm (375px): đưa thanh trạng thái GPS/Face xuống dưới video để không che camera */}
                {isCameraActive && (
                  <div className="sm:absolute sm:bottom-3 sm:left-3 sm:right-3 z-20 bg-slate-900 sm:bg-slate-900/80 sm:backdrop-blur-md border-t sm:border border-slate-800 sm:border-white/10 sm:rounded-xl px-3.5 py-2.5 sm:py-2 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <span>{currentPoseInfo.icon}</span>
                      <span>{autoStatusText}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 ${
                        faceDetected ? 'bg-sky-500/20 text-sky-300' : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {faceDetected ? 'ONNX TRACKED' : 'SEARCHING'}
                    </span>
                  </div>
                )}
              </div>

              {/* Bottom Action Bar */}
              <div className="px-4 py-3.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="w-full sm:w-auto">
                  {isCameraActive && (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      Tắt Camera
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleExecuteExamCheckin}
                  disabled={!isCameraActive || isSubmitting || !gpsStatus.isWithinRange}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-white transition-colors ${
                    isCameraActive && !isSubmitting && gpsStatus.isWithinRange
                      ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-md'
                      : 'bg-slate-700 text-slate-300 cursor-not-allowed'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang xác thực...</span>
                    </>
                  ) : !gpsStatus.isWithinRange ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-300" />
                      <span>
                        Khóa Check-in ({gpsStatus.distanceMeters != null ? gpsStatus.distanceMeters + 'm' : 'Chờ GPS'})
                      </span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      <span>Xác Thực &amp; Vào Phòng Thi</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right: GPS Verification Panel */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#1B4498]" />
                    Kiểm Tra GPS Phòng Thi
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                      gpsStatus.isWithinRange
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {gpsStatus.isWithinRange ? 'Hợp lệ' : 'Ngoài phạm vi'}
                  </span>
                </div>

                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed ${
                    gpsStatus.isWithinRange
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {gpsStatus.isWithinRange ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{gpsStatus.message}</span>
                </div>

                {/* Chế độ vị trí GPS kiểm thử */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Navigation className="w-3.5 h-3.5 text-[#1B4498]" /> Chế độ vị trí GPS:
                    </span>
                    <button
                      type="button"
                      onClick={refreshLocation}
                      className="text-[#1B4498] hover:underline font-semibold cursor-pointer min-h-[28px]"
                    >
                      Cập nhật
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => switchMode('real')}
                      className={`flex-1 min-w-[90px] py-2 px-2 min-h-[40px] rounded-lg border font-bold transition-colors cursor-pointer ${
                        simulationMode === 'real'
                          ? 'bg-blue-50 text-[#1B4498] border-blue-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      GPS Thật
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('campus')}
                      className={`flex-1 min-w-[90px] py-2 px-2 min-h-[40px] rounded-lg border font-bold transition-colors cursor-pointer ${
                        simulationMode === 'campus'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Tại Trường
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('remote')}
                      className={`flex-1 min-w-[90px] py-2 px-2 min-h-[40px] rounded-lg border font-bold transition-colors cursor-pointer ${
                        simulationMode === 'remote'
                          ? 'bg-rose-50 text-rose-700 border-rose-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Tại Nhà
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">Tọa độ hiện tại:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : 'Đang lấy...'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">Khoảng cách tới điểm thi:</span>
                    <span className={`font-mono font-bold ${gpsStatus.isWithinRange ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {gpsStatus.distanceMeters != null ? `${gpsStatus.distanceMeters}m` : '---'} (Tối đa {gpsConfig.allowedRadius}m)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">Trạng thái Face AI:</span>
                    <span className={`font-bold ${gpsStatus.isWithinRange ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {gpsStatus.isWithinRange ? 'Đã mở khóa nhận diện' : 'Đang khóa do GPS'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL THẺ XÁC NHẬN VÀO PHÒNG THI ĐIỆN TỬ ────────────────────── */}
      {passCardData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-slate-200 text-center space-y-4 relative animate-dropdown-in">
            <button
              type="button"
              onClick={() => {
                setPassCardData(null);
                if (activeExam) handleBackToSchedule();
              }}
              aria-label="Đóng"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-[#1B4498] text-white inline-flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold uppercase tracking-wider">
                Xác Thực Thí Sinh Thành Công
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 mt-2">
                Thẻ Vào Phòng Thi Điện Tử
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Đã ghi nhận danh tính thí sinh trên bảng giám sát của Giám thị
              </p>
            </div>

            <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4 text-left space-y-3 text-xs">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-blue-100">
                <UserCheck className="w-5 h-5 text-[#1B4498] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Họ và tên thí sinh</div>
                  <div className="text-sm font-extrabold text-slate-900 break-words">
                    {passCardData.ho_ten || studentInfo?.ho_ten}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                  <div className="text-[10px] font-bold text-slate-400">SBD</div>
                  <div className="text-sm font-extrabold text-[#1B4498] font-mono break-all">
                    {passCardData.so_bao_danh || '---'}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                  <div className="text-[10px] font-bold text-slate-400">VỊ TRÍ</div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {passCardData.vi_tri_ngoi || 'Theo SBD'}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-blue-100">
                  <div className="text-[10px] font-bold text-slate-400">PHÒNG THI</div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {passCardData.phong_thi}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">Môn thi:</span>
                  <span className="font-bold text-slate-900 text-right">{passCardData.mon_thi}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">Thời gian check-in:</span>
                  <span className="font-mono font-bold text-[#1B4498] text-right">
                    {formatDateTimeVi(passCardData.thoi_gian_checkin)}
                  </span>
                </div>
                {passCardData.similarityScore && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 shrink-0">Độ khớp ArcFace:</span>
                    <span className="font-mono font-extrabold text-emerald-700">
                      {(passCardData.similarityScore * 100).toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPassCardData(null);
                if (activeExam) handleBackToSchedule();
              }}
              className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Quay lại Lịch Phòng Thi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
