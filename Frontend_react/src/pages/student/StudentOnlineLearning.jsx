import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X
} from 'lucide-react';
import toast from '../../utils/notify';
import { studentService } from '../../services/studentService';
import ProctoredQuizRoom from '../../components/online/ProctoredQuizRoom';
import {
  openCameraStream,
  stopMediaStream,
  attachStreamToVideo,
  getCameraErrorMessage
} from '../../utils/cameraHelper';

function formatStudySec(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}p ${String(r).padStart(2, '0')}s`;
}

function toYoutubeEmbed(url = '') {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : '';
    }
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (u.pathname.includes('/embed/')) return url;
    }
  } catch {
    return '';
  }
  return '';
}

async function captureFrame(videoEl) {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return null;
  const scale = Math.min(1, 560 / videoEl.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(videoEl.videoWidth * scale);
  canvas.height = Math.round(videoEl.videoHeight * scale);
  canvas.getContext('2d').drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8));
}

function LessonStudyModal({ lesson, onClose, onUpdated }) {
  const [verifiedThisSession, setVerifiedThisSession] = useState(!lesson.yeu_cau_face_ai);
  const [needRecheck, setNeedRecheck] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [studiedSec, setStudiedSec] = useState(lesson.progress?.thoi_gian_da_hoc_giay || 0);
  const [completed, setCompleted] = useState(Boolean(lesson.progress?.da_hoan_thanh));
  const [verifiedOkCount, setVerifiedOkCount] = useState(lesson.progress?.so_lan_xac_thuc_ok || 0);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const minSeconds = Math.max(60, (lesson.thoi_luong_toi_thieu_phut || 10) * 60);

  const isMountedRef = useRef(true);

  const stopCamera = useCallback(() => {
    if (streamRef.current || videoRef.current) {
      stopMediaStream(streamRef.current, videoRef.current);
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setVerifyError('');
      const stream = await openCameraStream({
        width: 640,
        height: 480,
        facingMode: 'user',
        isCancelled: () => !isMountedRef.current
      });
      if (!stream) return;
      if (!isMountedRef.current) {
        stopMediaStream(stream);
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        await attachStreamToVideo(videoRef.current, stream);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setVerifyError(getCameraErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (!verifiedThisSession || needRecheck) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, [verifiedThisSession, needRecheck, startCamera, stopCamera]);

  const handleVerifyPresence = async () => {
    setVerifying(true);
    setVerifyError('');
    try {
      const blob = await captureFrame(videoRef.current);
      if (!blob) {
        setVerifyError('Camera chưa sẵn sàng. Vui lòng thử lại.');
        setVerifying(false);
        return;
      }
      const fd = new FormData();
      fd.append('frame', blob, 'lesson_presence.jpg');
      const res = await studentService.verifyLessonPresence(lesson.id, fd);
      toast.success(res?.message || 'Xác thực hiện diện Face AI thành công!');
      setVerifiedThisSession(true);
      setNeedRecheck(false);
      setVerifiedOkCount((c) => c + 1);
      if (res?.data?.progress?.da_hoan_thanh) setCompleted(true);
      stopCamera();
      onUpdated?.();
    } catch (err) {
      setVerifyError(err.message || 'Xác thực khuôn mặt chưa khớp.');
    } finally {
      setVerifying(false);
    }
  };

  // Study timer (1s local tick + 30s server heartbeat) & periodic Face AI prompt
  useEffect(() => {
    if (!verifiedThisSession || needRecheck) return;

    const tick = setInterval(() => {
      if (!document.hidden) {
        setStudiedSec((s) => s + 1);
      }
    }, 1000);

    const hb = setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await studentService.sendLessonHeartbeat(lesson.id, 30);
        if (res?.data?.da_hoan_thanh) {
          setCompleted(true);
          onUpdated?.();
        }
      } catch {
        // Ignore transient errors
      }
    }, 30000);

    let recheckTimer = null;
    if (lesson.yeu_cau_face_ai && !completed) {
      const intervalMs = Math.max(1, Number(lesson.chu_ky_kiem_tra_phut) || 5) * 60 * 1000;
      recheckTimer = setInterval(() => {
        setNeedRecheck(true);
      }, intervalMs);
    }

    return () => {
      clearInterval(tick);
      clearInterval(hb);
      if (recheckTimer) clearInterval(recheckTimer);
    };
  }, [verifiedThisSession, needRecheck, lesson.id, lesson.yeu_cau_face_ai, lesson.chu_ky_kiem_tra_phut, completed, onUpdated]);

  const embedUrl = toYoutubeEmbed(lesson.video_url);
  const pct = completed ? 100 : Math.min(100, Math.round((studiedSec / minSeconds) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-blue-100 text-[#1B4498] text-xs font-bold">{lesson.ma_lhp}</span>
              <span className="text-xs text-slate-500">{lesson.ten_mon}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">{lesson.tieu_de}</h2>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-slate-200"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        {/* Study Progress Bar */}
        <div className="px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <Clock className="w-4 h-4 text-[#1B4498] shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600">
                  Thời gian học: <strong>{formatStudySec(studiedSec)}</strong> / {lesson.thoi_luong_toi_thieu_phut} phút
                </span>
                <span className="font-bold text-[#1B4498]">{pct}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${completed ? 'bg-emerald-500' : 'bg-[#1B4498]'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {lesson.yeu_cau_face_ai && (
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1B4498] font-semibold">
                Face AI xác thực: {verifiedOkCount} lần
              </span>
            )}
            {completed ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Đã hoàn thành
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">Đang tính giờ học</span>
            )}
          </div>
        </div>

        {/* Face AI Gate or Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {!verifiedThisSession || needRecheck ? (
            <div className="max-w-lg mx-auto text-center space-y-4 py-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] text-xs font-bold">
                <Camera className="w-4 h-4" />
                {needRecheck ? 'Kiểm tra hiện diện Face AI định kỳ' : 'Xác thực khuôn mặt Face AI trước khi vào học'}
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {needRecheck
                  ? 'Hệ thống tạm dừng tính giờ — vui lòng xác nhận bạn vẫn đang theo dõi bài giảng'
                  : 'Nhìn thẳng vào Camera để mở khóa bài giảng và bắt đầu ghi nhận thời gian học'}
              </h3>
              <div className="rounded-2xl overflow-hidden bg-slate-950 aspect-video border-2 border-blue-200 shadow-md">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
              </div>
              {verifyError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">{verifyError}</div>
              )}
              <button
                onClick={handleVerifyPresence}
                disabled={verifying}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-bold hover:bg-[#15367a] disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                {verifying ? 'Đang đối soát Face AI...' : 'Xác thực khuôn mặt & Tiếp tục học'}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {lesson.video_url && (
                <div className="rounded-2xl overflow-hidden bg-slate-950 aspect-video border border-slate-200">
                  {embedUrl ? (
                    <iframe
                      src={embedUrl}
                      title={lesson.tieu_de}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video src={lesson.video_url} controls className="w-full h-full" />
                  )}
                </div>
              )}

              {lesson.tai_lieu_url && (
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                  <div className="flex items-center gap-3">
                    <FileText className="w-6 h-6 text-teal-700" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">Tài liệu / Slide bài giảng đính kèm</div>
                      <div className="text-xs text-slate-600 truncate max-w-md">{lesson.tai_lieu_url}</div>
                    </div>
                  </div>
                  <a
                    href={lesson.tai_lieu_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 shrink-0"
                  >
                    Mở tài liệu <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {lesson.mo_ta && (
                <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-4 text-sm text-slate-700">
                  <strong className="text-[#1B4498]">Mục tiêu bài học: </strong>
                  {lesson.mo_ta}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 p-5 bg-white text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {lesson.noi_dung || 'Bài giảng sử dụng video / tài liệu đính kèm phía trên.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function StudentOnlineLearning() {
  const [activeTab, setActiveTab] = useState('assignments');
  const [assignments, setAssignments] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [hasFaceAi, setHasFaceAi] = useState(true);
  const [loading, setLoading] = useState(true);

  const [activeQuiz, setActiveQuiz] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [viewingResult, setViewingResult] = useState(null);
  const [loadingResult, setLoadingResult] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [aRes, lRes] = await Promise.all([
        studentService.getOnlineAssignments(),
        studentService.getOnlineLessons()
      ]);
      setAssignments(aRes?.data || []);
      setLessons(lRes?.data || []);
      if (aRes?.meta?.has_face_ai !== undefined) setHasFaceAi(Boolean(aRes.meta.has_face_ai));
    } catch (err) {
      toast.error(err.message || 'Không thể tải dữ liệu Học & Làm bài trực tuyến.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAttemptResult = async (attemptId) => {
    setLoadingResult(true);
    try {
      const res = await studentService.getOnlineAttemptResult(attemptId);
      setViewingResult(res?.data || null);
    } catch (err) {
      toast.error(err.message || 'Không thể xem kết quả bài làm.');
    } finally {
      setLoadingResult(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] text-xs font-semibold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              HỌC TRỰC TUYẾN & LÀM BÀI AI PROCTORING
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Học E-Learning & Kiểm tra Trực tuyến</h1>
            <p className="text-sm text-slate-600 mt-1">
              Làm bài tập/kiểm tra trực tuyến từ xa với xác thực khuôn mặt Face AI 1:1 (không yêu cầu GPS) và theo dõi bài giảng số của các lớp học phần bạn đang học.
            </p>
          </div>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 self-start sm:self-center"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>

        {!hasFaceAi && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-800">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Bạn chưa có dữ liệu khuôn mặt Face AI.</strong> Các bài kiểm tra hoặc bài giảng yêu cầu Face AI cần được Quản trị viên đăng ký khuôn mặt trước.
              </div>
            </div>
            <Link
              to="/student/settings?tab=face-test"
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shrink-0 text-center"
            >
              Kiểm tra Face AI
            </Link>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-sm inline-flex w-full sm:w-auto">
        <button
          onClick={() => setActiveTab('assignments')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
            activeTab === 'assignments' ? 'bg-[#1B4498] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Bài tập & Kiểm tra ({assignments.length})
        </button>
        <button
          onClick={() => setActiveTab('lessons')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
            activeTab === 'lessons' ? 'bg-[#1B4498] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Bài giảng E-Learning ({lessons.length})
        </button>
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              Đang tải danh sách bài tập & kiểm tra...
            </div>
          ) : assignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
              <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <div className="font-semibold text-slate-800">Hiện chưa có bài tập / kiểm tra trực tuyến nào</div>
              <p className="text-xs mt-1">Khi giảng viên phát hành bài kiểm tra cho lớp học phần bạn đang học, bài sẽ hiện tại đây.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {assignments.map((a) => {
                const latestAttempt = a.my_attempts?.[0] || null;
                return (
                  <div
                    key={a.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-300 transition"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                            {a.ma_lhp}
                          </span>
                          {a.che_do_face_ai === 'FullProctoring' ? (
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1B4498] border border-blue-200 text-xs font-semibold">
                              AI Proctoring 3 lớp
                            </span>
                          ) : a.che_do_face_ai === 'VerifyStart' ? (
                            <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold">
                              Xác thực Face AI đầu giờ
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">
                              Bài luyện tập thường
                            </span>
                          )}
                        </div>
                        {a.best_score !== null && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <Award className="w-3.5 h-3.5" /> Điểm: {a.best_score}/{a.tong_diem}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{a.tieu_de}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {a.ten_mon} • GV: {a.ten_giang_vien}
                      </p>
                      {a.mo_ta && <p className="text-sm text-slate-600 mt-2 line-clamp-2">{a.mo_ta}</p>}

                      <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" /> {a.thoi_luong_phut} phút
                        </span>
                        <span>• {a.so_cau_hoi} câu hỏi</span>
                        <span>
                          • Đã làm: {a.my_attempts?.length || 0}/{a.so_lan_lam_toi_da} lượt
                        </span>
                      </div>

                      {latestAttempt && (
                        <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Lượt gần nhất:{' '}
                            <strong
                              className={
                                latestAttempt.trang_thai === 'BiDinhChi'
                                  ? 'text-rose-600'
                                  : latestAttempt.trang_thai === 'DaCham'
                                  ? 'text-emerald-700'
                                  : 'text-[#1B4498]'
                              }
                            >
                              {latestAttempt.trang_thai === 'DangLam'
                                ? 'Đang làm dở'
                                : latestAttempt.trang_thai === 'DaNop'
                                ? 'Đã nộp (Chờ chấm TL)'
                                : latestAttempt.trang_thai === 'DaCham'
                                ? `Đã chấm (${latestAttempt.tong_diem}đ)`
                                : 'Bị đình chỉ (Auto-Submit)'}
                            </strong>
                          </span>
                          <span className="text-slate-500">
                            Tin cậy AI: <strong>{latestAttempt.integrity_score}/100</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      {a.can_start ? (
                        <button
                          onClick={() => setActiveQuiz(a)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B4498] text-white text-xs sm:text-sm font-bold hover:bg-[#15367a]"
                        >
                          <Play className="w-4 h-4" />
                          {a.active_attempt ? 'Tiếp tục làm bài' : 'Vào làm bài ngay'}
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          {a.is_expired ? 'Bài kiểm tra đã đóng' : 'Đã hết lượt làm bài'}
                        </span>
                      )}

                      {latestAttempt && latestAttempt.trang_thai !== 'DangLam' && (
                        <button
                          onClick={() => openAttemptResult(latestAttempt.id)}
                          disabled={loadingResult}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem kết quả
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: E-LEARNING LESSONS */}
      {activeTab === 'lessons' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              Đang tải bài giảng trực tuyến...
            </div>
          ) : lessons.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <div className="font-semibold text-slate-800">Chưa có bài giảng E-Learning nào</div>
              <p className="text-xs mt-1">Giảng viên chưa đăng tải bài giảng số cho các lớp học phần của bạn.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {lessons.map((l) => {
                const prog = l.progress || {};
                return (
                  <div
                    key={l.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-300 transition"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                            {l.ma_lhp} • Bài {l.thu_tu}
                          </span>
                          {l.yeu_cau_face_ai && (
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1B4498] border border-blue-200 text-xs font-semibold">
                              Xác thực Face AI
                            </span>
                          )}
                        </div>
                        {prog.da_hoan_thanh && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{l.tieu_de}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {l.ten_mon} • GV: {l.ten_giang_vien} • Tối thiểu {l.thoi_luong_toi_thieu_phut} phút
                      </p>
                      {l.mo_ta && <p className="text-sm text-slate-600 mt-2 line-clamp-2">{l.mo_ta}</p>}

                      <div className="mt-4">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600">
                            Đã học: {formatStudySec(prog.thoi_gian_da_hoc_giay || 0)}
                          </span>
                          <span className="font-bold text-[#1B4498]">{prog.phan_tram || 0}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${prog.da_hoan_thanh ? 'bg-emerald-500' : 'bg-[#1B4498]'}`}
                            style={{ width: `${prog.phan_tram || 0}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <button
                        onClick={() => setActiveLesson(l)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B4498] text-white text-xs sm:text-sm font-bold hover:bg-[#15367a]"
                      >
                        <BookOpen className="w-4 h-4" />
                        {prog.da_hoan_thanh ? 'Xem lại bài giảng' : 'Vào học bài'}
                      </button>
                      {l.yeu_cau_face_ai && (
                        <span className="text-xs text-slate-500">
                          Face AI OK: <strong>{prog.so_lan_xac_thuc_ok || 0}</strong> lần
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PROCTORED QUIZ ROOM */}
      {activeQuiz && (
        <ProctoredQuizRoom
          assignment={activeQuiz}
          onClose={() => setActiveQuiz(null)}
          onCompleted={() => loadData()}
        />
      )}

      {/* E-LEARNING STUDY MODAL */}
      {activeLesson && (
        <LessonStudyModal
          lesson={activeLesson}
          onClose={() => setActiveLesson(null)}
          onUpdated={() => loadData()}
        />
      )}

      {/* PAST ATTEMPT RESULT MODAL */}
      {viewingResult && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Kết quả bài làm — {viewingResult.attempt?.tieu_de}</h2>
                <p className="text-xs text-slate-500">
                  Lần {viewingResult.attempt?.lan_thu} • Độ tin cậy AI: {viewingResult.attempt?.integrity_score}/100 (
                  {viewingResult.attempt?.so_vi_pham} vi phạm)
                </p>
              </div>
              <button onClick={() => setViewingResult(null)} className="p-2 rounded-lg hover:bg-slate-200">
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-xs text-slate-500">Trắc nghiệm</div>
                  <div className="text-xl font-bold text-[#1B4498]">{viewingResult.attempt?.diem_trac_nghiem ?? '--'}</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-xs text-slate-500">Tự luận</div>
                  <div className="text-xl font-bold text-slate-800">{viewingResult.attempt?.diem_tu_luan ?? '--'}</div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                  <div className="text-xs text-emerald-700">Tổng điểm</div>
                  <div className="text-xl font-bold text-emerald-700">
                    {viewingResult.attempt?.tong_diem !== null ? viewingResult.attempt?.tong_diem : 'Chờ chấm'}
                  </div>
                </div>
              </div>

              {viewingResult.attempt?.nhan_xet_giang_vien && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm text-slate-800">
                  <strong className="text-[#1B4498]">Nhận xét của Giảng viên: </strong>
                  {viewingResult.attempt.nhan_xet_giang_vien}
                </div>
              )}

              {viewingResult.cho_xem_dap_an && viewingResult.questions?.length > 0 ? (
                <div className="space-y-3">
                  {viewingResult.questions.map((q, idx) => {
                    const det = viewingResult.grading?.details?.find((d) => d.question_id === q.question_id);
                    return (
                      <div key={q.question_id || idx} className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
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
                        {q.type === 'Essay' ? (
                          <div className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 whitespace-pre-wrap">
                            {det?.student_answer || '(Bỏ trống)'}
                          </div>
                        ) : (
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
                        {q.explanation && <div className="text-xs text-blue-700 bg-blue-50 rounded-lg px-2.5 py-1.5">{q.explanation}</div>}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-slate-500 text-center py-4">
                  Giảng viên đã ẩn chi tiết đáp án cho bài kiểm tra này.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
