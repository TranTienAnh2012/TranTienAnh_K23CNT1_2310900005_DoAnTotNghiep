import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
  Save,
  Lock
} from 'lucide-react';
import toast from '../../utils/notify';
import { studentService } from '../../services/studentService';
import {
  openCameraStream,
  stopMediaStream,
  attachStreamToVideo,
  getCameraErrorMessage
} from '../../utils/cameraHelper';

function formatClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

async function captureVideoFrameBlob(videoEl, maxWidth = 480, quality = 0.72) {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return null;
  const scale = Math.min(1, maxWidth / videoEl.videoWidth);
  const w = Math.round(videoEl.videoWidth * scale);
  const h = Math.round(videoEl.videoHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, w, h);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality));
}

export default function ProctoredQuizRoom({ assignment, onClose, onCompleted }) {
  const needsFaceGate = assignment.che_do_face_ai !== 'Off';
  const isFullProctor = assignment.che_do_face_ai === 'FullProctoring';

  const [stage, setStage] = useState('gate'); // 'gate' | 'exam' | 'result'
  const [starting, setStarting] = useState(false);
  const [gateError, setGateError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [poseInfo, setPoseInfo] = useState(null);
  const [holdProgress, setHoldProgress] = useState(0);

  // Exam state
  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState((assignment.thoi_luong_phut || 30) * 60);
  const [integrityScore, setIntegrityScore] = useState(100);
  const [violationCount, setViolationCount] = useState(0);
  const [proctorStatus, setProctorStatus] = useState('Đang giám sát khuôn mặt...');
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [lastSavedText, setLastSavedText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Result state
  const [resultData, setResultData] = useState(null);
  const [wasAutoSuspended, setWasAutoSuspended] = useState(false);

  // Refs for clean timers & 60 FPS Biometric HUD
  const streamRef = useRef(null);
  const gateVideoRef = useRef(null);
  const gateCanvasRef = useRef(null);
  const pipVideoRef = useRef(null);
  const answersRef = useRef(answers);
  const attemptRef = useRef(attempt);
  const submittingRef = useRef(false);
  const lastEventCooldownRef = useRef({});
  const consecutiveRef = useRef({ noFace: 0, lookAway: 0, spoof: 0 });
  const poseRef = useRef(null);
  const holdStartRef = useRef(null);
  const autoStartTriggeredRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  const isMountedRef = useRef(true);

  const stopCamera = useCallback(() => {
    if (streamRef.current || gateVideoRef.current || pipVideoRef.current) {
      stopMediaStream(streamRef.current, gateVideoRef.current);
      if (pipVideoRef.current) pipVideoRef.current.srcObject = null;
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setGateError('');
      if (streamRef.current) {
        setCameraReady(true);
        return streamRef.current;
      }
      const stream = await openCameraStream({
        width: 640,
        height: 480,
        facingMode: 'user',
        isCancelled: () => !isMountedRef.current
      });
      if (!stream) return null;
      if (!isMountedRef.current) {
        stopMediaStream(stream);
        return null;
      }
      streamRef.current = stream;
      if (gateVideoRef.current) {
        await attachStreamToVideo(gateVideoRef.current, stream);
      }
      setCameraReady(true);
      return stream;
    } catch (err) {
      if (!isMountedRef.current) return null;
      setGateError(getCameraErrorMessage(err));
      setCameraReady(false);
      return null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (needsFaceGate) {
      startCamera();
    }
    return () => {
      isMountedRef.current = false;
      stopCamera();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [needsFaceGate, startCamera, stopCamera]);

  // Attach existing camera stream to PiP video when entering exam stage
  useEffect(() => {
    if (stage === 'exam' && isFullProctor && streamRef.current && pipVideoRef.current) {
      pipVideoRef.current.srcObject = streamRef.current;
      pipVideoRef.current.play().catch(() => {});
    }
  }, [stage, isFullProctor]);

  const handleStartExam = useCallback(async () => {
    if (starting) return;
    setStarting(true);
    setGateError('');
    try {
      const formData = new FormData();
      if (needsFaceGate) {
        const blob = await captureVideoFrameBlob(gateVideoRef.current, 640, 0.85);
        if (!blob) {
          setGateError('Camera chưa sẵn sàng. Vui lòng đợi 1 giây và thử lại.');
          setStarting(false);
          autoStartTriggeredRef.current = false;
          return;
        }
        formData.append('frame', blob, 'start_gate.jpg');
      }

      const res = await studentService.startOnlineAttempt(assignment.id, formData);
      const d = res?.data;
      if (!d) throw new Error('Không nhận được dữ liệu đề thi.');

      setAttempt(d.attempt);
      setQuestions(d.questions || []);
      setAnswers(d.draft_answers || {});
      setRemainingSec(d.remaining_seconds || (assignment.thoi_luong_phut || 30) * 60);
      setIntegrityScore(d.attempt?.integrity_score ?? 100);
      setViolationCount(d.attempt?.so_vi_pham ?? 0);

      if (!isFullProctor) {
        stopCamera();
      }
      setStage('exam');
      toast.success(
        needsFaceGate
          ? 'Xác thực Face AI thành công! Bắt đầu tính giờ làm bài.'
          : 'Bắt đầu tính giờ làm bài!'
      );

      // Suggest fullscreen in FullProctoring mode
      if (isFullProctor && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      }
    } catch (err) {
      setGateError(err.message || 'Xác thực khuôn mặt không thành công.');
      autoStartTriggeredRef.current = false;
    } finally {
      setStarting(false);
    }
  }, [starting, needsFaceGate, assignment.id, assignment.thoi_luong_phut, isFullProctor, stopCamera]);

  // STAGE 1: 60 FPS Biometric HUD + Pose Detection Polling on Pre-Exam Gate
  useEffect(() => {
    if (stage !== 'gate' || !needsFaceGate || !cameraReady) return;

    let animId;
    let pollTimer;
    let cancelled = false;

    const pollPose = async () => {
      if (cancelled || starting) return;
      try {
        const blob = await captureVideoFrameBlob(gateVideoRef.current, 420, 0.65);
        if (!blob || cancelled) return;
        const fd = new FormData();
        fd.append('frame', blob, 'gate_pose.jpg');
        const res = await studentService.detectOnlinePose(fd);
        if (cancelled) return;
        poseRef.current = res;
        setPoseInfo(res);

        const goodFace =
          res?.face_detected &&
          (res?.face_count === undefined || res.face_count === 1) &&
          Math.abs(res?.pose?.yaw || 0) <= 18 &&
          Math.abs(res?.pose?.pitch || 0) <= 18 &&
          (res?.liveness?.is_live !== false);

        if (goodFace) {
          if (!holdStartRef.current) holdStartRef.current = Date.now();
          const elapsed = Date.now() - holdStartRef.current;
          const pct = Math.min(100, Math.round((elapsed / 1800) * 100));
          setHoldProgress(pct);
          if (pct >= 100 && !autoStartTriggeredRef.current) {
            autoStartTriggeredRef.current = true;
            handleStartExam();
          }
        } else {
          holdStartRef.current = null;
          setHoldProgress(0);
        }
      } catch {
        // Ignore transient poll errors
      }
    };

    pollTimer = setInterval(pollPose, 480);

    const drawHud = () => {
      const canvas = gateCanvasRef.current;
      const video = gateVideoRef.current;
      if (canvas && video && video.videoWidth > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const p = poseRef.current;
        if (p?.face_detected && p.bbox) {
          const [bx, by, bw, bh] = p.bbox;
          const mirroredX = canvas.width - bx - bw;
          const isSingle = p.face_count === undefined || p.face_count === 1;
          const isLive = p.liveness?.is_live !== false;
          const ok = isSingle && isLive && Math.abs(p.pose?.yaw || 0) <= 18;
          const color = ok ? '#10b981' : '#f59e0b';

          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          const cLen = Math.min(24, bw * 0.2);
          // 4 HUD corners
          ctx.beginPath();
          ctx.moveTo(mirroredX, by + cLen);
          ctx.lineTo(mirroredX, by);
          ctx.lineTo(mirroredX + cLen, by);
          ctx.moveTo(mirroredX + bw - cLen, by);
          ctx.lineTo(mirroredX + bw, by);
          ctx.lineTo(mirroredX + bw, by + cLen);
          ctx.moveTo(mirroredX + bw, by + bh - cLen);
          ctx.lineTo(mirroredX + bw, by + bh);
          ctx.lineTo(mirroredX + bw - cLen, by + bh);
          ctx.moveTo(mirroredX + cLen, by + bh);
          ctx.lineTo(mirroredX, by + bh);
          ctx.lineTo(mirroredX, by + bh - cLen);
          ctx.stroke();

          // Laser scan line
          const scanY = by + ((Date.now() % 1800) / 1800) * bh;
          ctx.strokeStyle = ok ? 'rgba(16, 185, 129, 0.7)' : 'rgba(245, 158, 11, 0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mirroredX + 6, scanY);
          ctx.lineTo(mirroredX + bw - 6, scanY);
          ctx.stroke();

          // 5 Landmarks
          if (Array.isArray(p.landmarks)) {
            ctx.fillStyle = color;
            p.landmarks.forEach(([lx, ly]) => {
              ctx.beginPath();
              ctx.arc(canvas.width - lx, ly, 3.5, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }
      }
      animId = requestAnimationFrame(drawHud);
    };
    animId = requestAnimationFrame(drawHud);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      cancelAnimationFrame(animId);
    };
  }, [stage, needsFaceGate, cameraReady, starting, handleStartExam]);

  // Helper: Trigger violation event to backend (with cooldown & optional JPEG evidence)
  const reportViolation = useCallback(
    async (eventType, description, extra = {}, captureEvidence = false) => {
      const att = attemptRef.current;
      if (!att || stage !== 'exam' || submittingRef.current) return;

      const now = Date.now();
      const last = lastEventCooldownRef.current[eventType] || 0;
      if (now - last < 6500) return;
      lastEventCooldownRef.current[eventType] = now;

      try {
        const fd = new FormData();
        fd.append('event_type', eventType);
        fd.append('description', description || eventType);
        if (extra.face_count !== undefined) fd.append('face_count', String(extra.face_count));
        if (extra.pose) fd.append('pose', JSON.stringify(extra.pose));
        fd.append('answers', JSON.stringify(answersRef.current || {}));

        if (captureEvidence && pipVideoRef.current) {
          const blob = await captureVideoFrameBlob(pipVideoRef.current, 420, 0.65);
          if (blob) fd.append('evidence', blob, `ev_${eventType}.jpg`);
        }

        const res = await studentService.logProctorEvent(att.id, fd);
        const d = res?.data;
        if (!d) return;

        if (d.integrity_score !== undefined) setIntegrityScore(d.integrity_score);
        if (d.so_vi_pham !== undefined) setViolationCount(d.so_vi_pham);

        const timeStr = new Date().toLocaleTimeString('vi-VN');
        setRecentAlerts((prev) => [{ type: eventType, text: description, at: timeStr }, ...prev].slice(0, 6));
        toast.error(`Cảnh báo AI Proctoring: ${description}`, { duration: 4000 });

        if (d.autoSubmitted) {
          submittingRef.current = true;
          stopCamera();
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          setWasAutoSuspended(true);
          setResultData({
            ...d.grade_summary,
            integrity_score: d.integrity_score,
            so_vi_pham: d.so_vi_pham
          });
          setStage('result');
          onCompleted?.();
        }
      } catch {
        // Silent fail on transient network issues
      }
    },
    [stage, stopCamera, onCompleted]
  );

  // Submit exam manually or on timeout
  const handleSubmitExam = useCallback(
    async (isTimeout = false) => {
      const att = attemptRef.current;
      if (!att || submittingRef.current) return;
      if (!isTimeout) {
        const answeredCount = Object.keys(answersRef.current || {}).filter((k) => {
          const v = answersRef.current[k];
          return Array.isArray(v) ? v.length > 0 : String(v || '').trim() !== '';
        }).length;
        if (
          !window.confirm(
            `Bạn đã trả lời ${answeredCount}/${questions.length} câu hỏi. Xác nhận nộp bài ngay bây giờ?`
          )
        ) {
          return;
        }
      }

      submittingRef.current = true;
      setSubmitting(true);
      try {
        const res = await studentService.submitOnlineAttempt(att.id, answersRef.current || {});
        stopCamera();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        setResultData(res?.data || null);
        setStage('result');
        toast.success(isTimeout ? 'Hết giờ! Hệ thống đã tự động nộp bài của bạn.' : res?.message || 'Nộp bài thành công!');
        onCompleted?.();
      } catch (err) {
        submittingRef.current = false;
        toast.error(err.message || 'Lỗi nộp bài. Vui lòng thử lại.');
      } finally {
        setSubmitting(false);
      }
    },
    [questions.length, stopCamera, onCompleted]
  );

  // STAGE 2: Countdown timer
  useEffect(() => {
    if (stage !== 'exam') return;
    const t = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          handleSubmitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [stage, handleSubmitExam]);

  // STAGE 2: Auto-save draft to MongoDB every 15 seconds
  useEffect(() => {
    if (stage !== 'exam' || !attempt?.id) return;
    const t = setInterval(async () => {
      if (submittingRef.current) return;
      try {
        await studentService.saveAttemptDraft(attempt.id, answersRef.current || {});
        setLastSavedText(`Đã lưu nháp ${new Date().toLocaleTimeString('vi-VN')}`);
      } catch {
        // Retry next interval
      }
    }, 15000);
    return () => clearInterval(t);
  }, [stage, attempt?.id]);

  // STAGE 2 — TIER 1: Browser Listeners (TAB_SWITCH, EXIT_FULLSCREEN, COPY_PASTE)
  useEffect(() => {
    if (stage !== 'exam' || !isFullProctor) return;

    const onVisChange = () => {
      if (document.hidden) {
        reportViolation('TAB_SWITCH', 'Chuyển sang tab/cửa sổ khác khi đang làm bài', {}, true);
      }
    };
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) {
        reportViolation('EXIT_FULLSCREEN', 'Thoát chế độ toàn màn hình trong lúc làm bài', {}, true);
      }
    };
    const onCopyPaste = (e) => {
      e.preventDefault();
      reportViolation('COPY_PASTE', 'Phát hiện thao tác sao chép / dán nội dung', {}, false);
    };

    document.addEventListener('visibilitychange', onVisChange);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);

    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
    };
  }, [stage, isFullProctor, reportViolation]);

  // STAGE 2 — TIER 2 (Pose/Multi-face/Liveness every 3.5s) & TIER 3 (1:1 Identity every 50s)
  useEffect(() => {
    if (stage !== 'exam' || !isFullProctor || !attempt?.id) return;

    const tier2Timer = setInterval(async () => {
      if (submittingRef.current || !pipVideoRef.current) return;
      try {
        const blob = await captureVideoFrameBlob(pipVideoRef.current, 420, 0.62);
        if (!blob) return;
        const fd = new FormData();
        fd.append('frame', blob, 'proctor_pose.jpg');
        const res = await studentService.detectOnlinePose(fd);
        if (!res || res.error) return;

        const faceCount = res.face_count !== undefined ? res.face_count : res.face_detected ? 1 : 0;

        if (faceCount === 0) {
          consecutiveRef.current.noFace += 1;
          setProctorStatus('Không phát hiện khuôn mặt!');
          if (consecutiveRef.current.noFace >= 2) {
            consecutiveRef.current.noFace = 0;
            reportViolation('NO_FACE', 'Không thấy khuôn mặt thí sinh trước camera', { face_count: 0 }, true);
          }
          return;
        }
        consecutiveRef.current.noFace = 0;

        if (faceCount >= 2) {
          setProctorStatus(`Phát hiện ${faceCount} khuôn mặt!`);
          reportViolation(
            'MULTI_FACE',
            `Phát hiện ${faceCount} khuôn mặt trong khung hình camera`,
            { face_count: faceCount },
            true
          );
          return;
        }

        if (res.liveness && res.liveness.is_live === false) {
          consecutiveRef.current.spoof += 1;
          setProctorStatus('Nghi vấn ảnh/video giả mạo!');
          if (consecutiveRef.current.spoof >= 2) {
            consecutiveRef.current.spoof = 0;
            reportViolation(
              'SPOOF_SUSPECTED',
              `Nghi vấn giả mạo khuôn mặt (${res.liveness.reason || 'anti-spoof'})`,
              { face_count: 1 },
              true
            );
          }
          return;
        }
        consecutiveRef.current.spoof = 0;

        const yaw = Math.abs(res.pose?.yaw || 0);
        const pitch = Math.abs(res.pose?.pitch || 0);
        if (yaw > 28 || pitch > 25) {
          consecutiveRef.current.lookAway += 1;
          setProctorStatus('Vui lòng nhìn thẳng vào màn hình!');
          if (consecutiveRef.current.lookAway >= 2) {
            consecutiveRef.current.lookAway = 0;
            reportViolation(
              'LOOK_AWAY',
              `Quay đầu / nhìn ra khỏi màn hình quá lâu (Yaw ${Math.round(yaw)}°, Pitch ${Math.round(pitch)}°)`,
              { face_count: 1, pose: res.pose },
              true
            );
          }
        } else {
          consecutiveRef.current.lookAway = 0;
          setProctorStatus('Giám sát ổn định (1 khuôn mặt hợp lệ)');
        }
      } catch {
        // Ignore transient errors
      }
    }, 3500);

    const tier3Timer = setInterval(async () => {
      if (submittingRef.current || !pipVideoRef.current || !attemptRef.current) return;
      try {
        const blob = await captureVideoFrameBlob(pipVideoRef.current, 480, 0.72);
        if (!blob) return;
        const fd = new FormData();
        fd.append('frame', blob, 'verify_mid.jpg');
        const res = await studentService.verifyAttemptIdentity(attemptRef.current.id, fd);
        const d = res?.data;
        if (!d || d.skipped) return;

        if (d.matched === false) {
          if (d.integrity_score !== undefined) setIntegrityScore(d.integrity_score);
          if (d.so_vi_pham !== undefined) setViolationCount(d.so_vi_pham);
          const msg = `Khuôn mặt không khớp chính chủ (${Math.round((d.similarity || 0) * 100)}%)`;
          setRecentAlerts((prev) => [{ type: 'FACE_MISMATCH', text: msg, at: new Date().toLocaleTimeString('vi-VN') }, ...prev].slice(0, 6));
          toast.error(`Cảnh báo nghiêm trọng: ${msg}`, { duration: 5000 });

          if (d.autoSubmitted) {
            submittingRef.current = true;
            stopCamera();
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            setWasAutoSuspended(true);
            setResultData({
              ...d.grade_summary,
              integrity_score: d.integrity_score,
              so_vi_pham: d.so_vi_pham
            });
            setStage('result');
            onCompleted?.();
          }
        }
      } catch {
        // Ignore transient network errors
      }
    }, 50000);

    return () => {
      clearInterval(tier2Timer);
      clearInterval(tier3Timer);
    };
  }, [stage, isFullProctor, attempt?.id, reportViolation, stopCamera, onCompleted]);

  const setAnswerForQuestion = (q, value) => {
    setAnswers((prev) => {
      if (q.type === 'MultipleChoice') {
        const current = Array.isArray(prev[q.question_id]) ? prev[q.question_id] : [];
        const exists = current.includes(value);
        return {
          ...prev,
          [q.question_id]: exists ? current.filter((x) => x !== value) : [...current, value]
        };
      }
      return { ...prev, [q.question_id]: value };
    });
  };

  const currentQuestion = questions[currentIdx];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-6xl min-h-[82vh] max-h-[95vh] flex flex-col shadow-2xl overflow-hidden">
        {/* ================= STAGE 1: PRE-EXAM FACE AI GATE ================= */}
        {stage === 'gate' && (
          <>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{assignment.tieu_de}</h2>
                <p className="text-xs text-slate-500">
                  {assignment.ma_lhp} • {assignment.ten_mon} • Thời lượng: {assignment.thoi_luong_phut} phút •{' '}
                  {assignment.so_cau_hoi} câu hỏi
                </p>
              </div>
              <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-200">
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#1B4498] font-bold text-sm">
                    <ShieldCheck className="w-5 h-5" />
                    Nội quy phòng làm bài trực tuyến (Không yêu cầu GPS)
                  </div>
                  <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-5">
                    <li>
                      Chế độ Face AI:{' '}
                      <strong>
                        {assignment.che_do_face_ai === 'FullProctoring'
                          ? 'Xác thực 1:1 đầu giờ + Giám sát 3 lớp xuyên suốt'
                          : assignment.che_do_face_ai === 'VerifyStart'
                          ? 'Xác thực khuôn mặt 1:1 đầu giờ'
                          : 'Không yêu cầu Face AI'}
                      </strong>
                    </li>
                    <li>
                      Xử lý vi phạm:{' '}
                      <strong className={assignment.che_do_xu_ly_vi_pham === 'AutoSubmit' ? 'text-rose-700' : 'text-amber-700'}>
                        {assignment.che_do_xu_ly_vi_pham === 'AutoSubmit'
                          ? `Tự động khóa & nộp bài ngay khi vượt quá ${assignment.gioi_han_vi_pham} lần vi phạm hoặc Integrity < 40`
                          : `Ghi log & gắn cờ đỏ gửi Giảng viên hậu kiểm (Ngưỡng cảnh báo: ${assignment.gioi_han_vi_pham} lần)`}
                      </strong>
                    </li>
                    <li>Bài làm của bạn được tự động lưu nháp mỗi 15 giây (chống mất dữ liệu khi rớt mạng).</li>
                    {isFullProctor && (
                      <li>
                        Không chuyển tab trình duyệt, không thoát toàn màn hình, giữ duy nhất khuôn mặt bạn trong khung hình.
                      </li>
                    )}
                  </ul>
                </div>

                {gateError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{gateError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleStartExam}
                    disabled={starting || (needsFaceGate && !cameraReady)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1B4498] text-white text-sm font-bold hover:bg-[#15367a] disabled:opacity-60 shadow-sm"
                  >
                    <Camera className="w-4 h-4" />
                    {starting
                      ? 'Đang xác thực Face AI...'
                      : needsFaceGate
                      ? 'Xác thực khuôn mặt & Bắt đầu làm bài'
                      : 'Bắt đầu làm bài ngay'}
                  </button>
                  <button
                    onClick={onClose}
                    className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
                  >
                    Quay lại
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                {needsFaceGate ? (
                  <div className="space-y-3">
                    <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border-2 border-[#1B4498]/30 shadow-lg">
                      <video
                        ref={gateVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover scale-x-[-1]"
                      />
                      <canvas
                        ref={gateCanvasRef}
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${cameraReady ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                        Biometric Gate 60 FPS
                      </div>
                      {poseInfo && (
                        <div className="absolute bottom-3 left-3 right-3 bg-black/65 backdrop-blur-xs rounded-xl p-2.5 text-white text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span>
                              {!poseInfo.face_detected
                                ? 'Vui lòng đưa khuôn mặt vào giữa khung hình'
                                : poseInfo.face_count >= 2
                                ? `Phát hiện ${poseInfo.face_count} người — Chỉ cho phép 1 thí sinh`
                                : poseInfo.liveness?.is_live === false
                                ? 'Cảnh báo: Không dùng ảnh chụp / điện thoại trước camera'
                                : 'Giữ nguyên khuôn mặt nhìn thẳng để tự động xác thực...'}
                            </span>
                            <span className="font-bold text-emerald-400">{holdProgress}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 transition-all duration-200"
                              style={{ width: `${holdProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
                    <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                    <div className="font-bold text-slate-800">Bài kiểm tra không yêu cầu Camera Face AI</div>
                    <p className="text-xs text-slate-500 mt-1">Bạn có thể nhấn nút "Bắt đầu làm bài ngay" để vào làm bài.</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ================= STAGE 2: ACTIVE EXAM WORKSPACE ================= */}
        {stage === 'exam' && (
          <>
            {/* Top Status Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 line-clamp-1">{assignment.tieu_de}</h2>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>{assignment.ma_lhp}</span>
                  {lastSavedText && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <Save className="w-3 h-3" /> {lastSavedText}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isFullProctor && (
                  <>
                    <div
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        integrityScore >= 80
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : integrityScore >= 50
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      Tin cậy: {integrityScore}/100 ({violationCount}/{assignment.gioi_han_vi_pham} vi phạm)
                    </div>
                    {!isFullscreen && (
                      <button
                        type="button"
                        onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold"
                      >
                        <Maximize2 className="w-3.5 h-3.5" /> Toàn màn hình
                      </button>
                    )}
                  </>
                )}

                <div
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sm font-bold ${
                    remainingSec <= 120
                      ? 'bg-rose-100 text-rose-700 animate-pulse'
                      : 'bg-blue-50 text-[#1B4498]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  {formatClock(remainingSec)}
                </div>

                <button
                  type="button"
                  onClick={() => handleSubmitExam(false)}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4498] text-white text-xs sm:text-sm font-bold hover:bg-[#15367a] disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Đang nộp...' : 'Nộp bài'}
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Main Question Area */}
              <div className="lg:col-span-8 xl:col-span-9 overflow-y-auto p-5 sm:p-6 flex flex-col justify-between gap-6">
                {currentQuestion ? (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] text-xs font-bold">
                        Câu {currentIdx + 1} / {questions.length} •{' '}
                        {currentQuestion.type === 'SingleChoice'
                          ? 'Chọn 1 đáp án'
                          : currentQuestion.type === 'MultipleChoice'
                          ? 'Chọn nhiều đáp án'
                          : 'Tự luận'}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">Trọng số: {currentQuestion.points}đ</span>
                    </div>

                    <div className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap select-none">
                      {currentQuestion.content}
                    </div>

                    {currentQuestion.type === 'Essay' ? (
                      <textarea
                        rows={8}
                        placeholder="Nhập câu trả lời tự luận của bạn tại đây..."
                        value={answers[currentQuestion.question_id] || ''}
                        onChange={(e) => setAnswerForQuestion(currentQuestion, e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 p-4 text-sm text-slate-800 focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 focus:outline-none"
                      />
                    ) : (
                      <div className="space-y-3">
                        {(currentQuestion.options || []).map((opt) => {
                          const curVal = answers[currentQuestion.question_id];
                          const selected =
                            currentQuestion.type === 'MultipleChoice'
                              ? Array.isArray(curVal) && curVal.includes(opt.key)
                              : curVal === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setAnswerForQuestion(currentQuestion, opt.key)}
                              className={`w-full text-left p-4 rounded-2xl border-2 transition flex items-start gap-3 ${
                                selected
                                  ? 'border-[#1B4498] bg-blue-50/70 shadow-xs'
                                  : 'border-slate-200 bg-white hover:border-blue-300'
                              }`}
                            >
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                  selected ? 'bg-[#1B4498] text-white' : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {opt.key}
                              </span>
                              <span className="text-sm text-slate-800 pt-0.5 select-none">{opt.text}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-slate-500 py-10">Không có câu hỏi nào.</div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Câu trước
                  </button>
                  <button
                    type="button"
                    disabled={currentIdx >= questions.length - 1}
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-40"
                  >
                    Câu tiếp <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right Sidebar: Mini Proctoring Camera + Question Map */}
              <div className="lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50/70 p-4 overflow-y-auto space-y-4">
                {isFullProctor && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1B4498]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                        AI Proctoring Live
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {assignment.che_do_xu_ly_vi_pham === 'AutoSubmit' ? 'Auto-Lock' : 'Flag-Review'}
                      </span>
                    </div>
                    <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video">
                      <video
                        ref={pipVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover scale-x-[-1]"
                      />
                    </div>
                    <div className="text-[11px] font-medium text-slate-600">{proctorStatus}</div>
                    {recentAlerts.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-100 max-h-28 overflow-y-auto">
                        {recentAlerts.map((al, i) => (
                          <div key={i} className="text-[11px] text-rose-700 bg-rose-50 rounded-lg px-2 py-1">
                            <span className="font-bold">[{al.at}]</span> {al.text}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div className="text-xs font-bold text-slate-700 mb-2">Danh sách câu hỏi</div>
                  <div className="grid grid-cols-5 gap-2">
                    {questions.map((q, idx) => {
                      const val = answers[q.question_id];
                      const answered = Array.isArray(val) ? val.length > 0 : String(val || '').trim() !== '';
                      const isCur = idx === currentIdx;
                      return (
                        <button
                          key={q.question_id || idx}
                          type="button"
                          onClick={() => setCurrentIdx(idx)}
                          className={`h-9 rounded-xl text-xs font-bold border transition ${
                            isCur
                              ? 'bg-[#1B4498] text-white border-[#1B4498] ring-2 ring-blue-200'
                              : answered
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= STAGE 3: RESULT SCREEN ================= */}
        {stage === 'result' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="max-w-2xl mx-auto text-center space-y-3">
              {wasAutoSuspended ? (
                <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
              )}

              <h2 className="text-2xl font-bold text-slate-900">
                {wasAutoSuspended
                  ? 'Bài làm đã bị hệ thống tự động khóa & nộp bài'
                  : 'Đã hoàn thành & nộp bài kiểm tra!'}
              </h2>
              <p className="text-sm text-slate-600">
                {wasAutoSuspended
                  ? 'Hệ thống AI Proctoring phát hiện số lần vi phạm vượt ngưỡng cho phép của chế độ Auto-Submit. Kết quả và ảnh bằng chứng đã được gửi tới Giảng viên.'
                  : resultData?.has_essay
                  ? 'Phần trắc nghiệm đã được chấm tự động. Phần tự luận đang chờ Giảng viên chấm điểm.'
                  : 'Hệ thống đã tự động chấm điểm và ghi nhận kết quả của bạn.'}
              </p>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">Điểm Trắc nghiệm</div>
                  <div className="text-2xl font-bold text-[#1B4498] mt-1">
                    {resultData?.diem_trac_nghiem ?? '--'}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">Tổng điểm hiện tại</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {resultData?.tong_diem !== null && resultData?.tong_diem !== undefined
                      ? resultData.tong_diem
                      : 'Chờ chấm TL'}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">Độ tin cậy AI</div>
                  <div className="text-2xl font-bold text-slate-800 mt-1">
                    {resultData?.integrity_score ?? integrityScore}/100
                  </div>
                </div>
              </div>
            </div>

            {resultData?.cho_xem_dap_an && resultData?.questions?.length > 0 && (
              <div className="max-w-3xl mx-auto space-y-3">
                <h3 className="text-sm font-bold text-slate-800">Xem lại đáp án</h3>
                {resultData.questions.map((q, idx) => {
                  const det = resultData.details?.find((d) => d.question_id === q.question_id);
                  return (
                    <div key={q.question_id || idx} className="rounded-xl border border-slate-200 p-4 bg-white space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900">
                          Câu {idx + 1}. {q.content}
                        </div>
                        {q.type !== 'Essay' && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                              det?.is_correct ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {det?.is_correct ? 'Đúng' : 'Sai'}
                          </span>
                        )}
                      </div>
                      {q.type !== 'Essay' && (
                        <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                          <span>
                            Bạn chọn:{' '}
                            <strong>
                              {Array.isArray(det?.student_answer)
                                ? det.student_answer.join(', ') || '(Trống)'
                                : det?.student_answer || '(Trống)'}
                            </strong>
                          </span>
                          <span>
                            Đáp án đúng:{' '}
                            <strong className="text-emerald-700">{(q.correct_answers || []).join(', ')}</strong>
                          </span>
                        </div>
                      )}
                      {q.explanation && <p className="text-xs text-blue-700 bg-blue-50 rounded-lg px-2.5 py-1.5">{q.explanation}</p>}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="text-center pt-2">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-bold hover:bg-[#15367a]"
              >
                Đóng & Quay về danh sách
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
