import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  RefreshCw,
  User,
  GraduationCap,
  X,
  Eye,
  ShieldCheck
} from 'lucide-react';
import { formatYmdVi } from '../../utils/semesterUtils';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

function resolveImgUrl(relUrl) {
  if (!relUrl) return '';
  if (/^https?:\/\//i.test(relUrl)) return relUrl;
  return `${API_ORIGIN}${relUrl.startsWith('/') ? '' : '/'}${relUrl}`;
}

function fmtTime(dt) {
  if (!dt) return '---';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '---';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export default function FallbackApprovalPanel({
  title = 'Duyệt điểm danh sự cố Camera',
  subtitle = '',
  requests = [],
  highlightId = null,
  role = 'admin', // 'admin' | 'teacher'
  onRefresh,
  onReview,
  onSelectSession = null
}) {
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'teacher' | 'student' (Admin only)
  const [noteMap, setNoteMap] = useState({});
  const [closeOnRejectMap, setCloseOnRejectMap] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [zoomImg, setZoomImg] = useState(null);

  if (!requests || requests.length === 0) return null;

  const visibleRequests = requests.filter((r) => {
    if (role !== 'admin' || roleFilter === 'all') return true;
    return r.loai_doi_tuong === roleFilter;
  });

  const pendingCount = requests.filter((r) => r.trang_thai === 'PENDING').length;

  const handleAction = async (item, decision) => {
    if (processingId) return;
    try {
      setProcessingId(item.id);
      await onReview(
        item.id,
        {
          decision,
          review_note: noteMap[item.id] || '',
          close_session_on_reject: Boolean(closeOnRejectMap[item.id])
        },
        item
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#1B4498]/10 border border-[#1B4498]/15 text-[#1B4498] flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
              <span>{title}</span>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                  {pendingCount} chờ duyệt
                </span>
              )}
            </h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role === 'admin' && (
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-xs">
              {[
                { key: 'all', label: `Tất cả (${requests.length})` },
                {
                  key: 'teacher',
                  label: `GV (${requests.filter((r) => r.loai_doi_tuong === 'teacher').length})`
                },
                {
                  key: 'student',
                  label: `SV (${requests.filter((r) => r.loai_doi_tuong === 'student').length})`
                }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRoleFilter(t.key)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    roleFilter === t.key
                      ? 'bg-white text-[#1B4498] shadow-sm font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Làm mới
            </button>
          )}
        </div>
      </div>

      {visibleRequests.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-4">Không có yêu cầu nào trong mục lọc này.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {visibleRequests.map((item) => {
            const isPending = item.trang_thai === 'PENDING';
            const isTeacherReq = item.loai_doi_tuong === 'teacher';
            const isHighlighted = String(highlightId) === String(item.id);
            const imgSrc = resolveImgUrl(item.anh_minh_chung_url);

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 transition-all space-y-3 bg-slate-50/50 ${
                  isHighlighted
                    ? 'border-[#1B4498] ring-2 ring-blue-200 bg-white'
                    : isPending
                      ? 'border-slate-200 bg-white'
                      : 'border-slate-200/70 opacity-85'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Thumbnail ảnh minh chứng (bấm để phóng to) */}
                  <button
                    type="button"
                    onClick={() => setZoomImg(imgSrc)}
                    className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 group cursor-pointer"
                    title="Bấm để xem ảnh minh chứng kích thước lớn"
                  >
                    <img
                      src={imgSrc}
                      alt="Minh chứng"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 flex items-center justify-center transition-colors">
                      <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                    </span>
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                            isTeacherReq
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-blue-50 text-[#1B4498] border-blue-200'
                          }`}
                        >
                          {isTeacherReq ? <User className="w-3 h-3" /> : <GraduationCap className="w-3 h-3" />}
                          {isTeacherReq ? 'Giảng viên' : 'Sinh viên'} •{' '}
                          {item.action_type === 'checkout' ? 'Tan ca' : 'Vào ca'}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isPending
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : item.trang_thai === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isPending
                            ? 'Chờ duyệt'
                            : item.trang_thai === 'APPROVED'
                              ? 'Đã duyệt'
                              : 'Đã từ chối'}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {isTeacherReq
                        ? `${item.ten_giang_vien || 'Giảng viên'} (${item.ma_gv || 'GV'})`
                        : `${item.ten_sinh_vien || 'Sinh viên'} (${item.ma_sv || 'SV'}${item.lop_sinh_vien ? ` • ${item.lop_sinh_vien}` : ''})`}
                    </div>

                    <div className="text-[11px] text-slate-600 truncate">
                      <strong className="text-slate-800">{item.ma_mon}</strong> — {item.ten_mon} ({item.ca_hoc})
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        Gửi lúc <strong className="text-slate-700">{fmtTime(item.submitted_at)}</strong> ({formatYmdVi(item.ngay_hoc)})
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <MapPin className="w-3 h-3" />
                        {item.distance_meters}m ({item.campus_name || 'Đúng GPS'})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                  <span className="font-semibold text-slate-500">Lý do: </span>
                  {item.ly_do}
                </div>

                {isPending ? (
                  <div className="space-y-2 pt-0.5">
                    <input
                      type="text"
                      value={noteMap[item.id] || ''}
                      onChange={(e) => setNoteMap((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="Ghi chú duyệt / lý do từ chối (tùy chọn)..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1B4498]"
                    />

                    {role === 'admin' && isTeacherReq && item.action_type === 'checkin' && (
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(closeOnRejectMap[item.id])}
                          onChange={(e) =>
                            setCloseOnRejectMap((prev) => ({ ...prev, [item.id]: e.target.checked }))
                          }
                          className="rounded border-slate-300 text-rose-600"
                        />
                        <span>Nếu từ chối, đóng ngay cổng điểm danh ca học này</span>
                      </label>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={processingId === item.id}
                        onClick={() => handleAction(item, 'REJECTED')}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === item.id}
                        onClick={() => handleAction(item, 'APPROVED')}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{processingId === item.id ? 'Đang xử lý...' : 'Duyệt hợp lệ'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                      Xử lý bởi{' '}
                      <strong className="text-slate-700">
                        {item.vai_tro_duyet === 'admin' ? 'Admin' : 'Giảng viên'} {item.nguoi_duyet_ten || ''}
                      </strong>{' '}
                      lúc {fmtTime(item.reviewed_at)}
                    </span>
                    <div className="flex items-center gap-2">
                      {item.ghi_chu_duyet && (
                        <span className="italic text-slate-600">Ghi chú: {item.ghi_chu_duyet}</span>
                      )}
                      {onSelectSession && item.buoi_hoc_id && (
                        <button
                          type="button"
                          onClick={() => onSelectSession(item.buoi_hoc_id)}
                          className="text-[11px] font-bold text-[#1B4498] hover:underline cursor-pointer"
                        >
                          Xem buổi học này →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox xem ảnh minh chứng phóng to */}
      {zoomImg &&
        createPortal(
          <div
            onClick={() => setZoomImg(null)}
            className="fixed inset-0 z-[1100] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <button
                type="button"
                onClick={() => setZoomImg(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img src={zoomImg} alt="Ảnh minh chứng phóng to" className="w-full max-h-[82vh] object-contain bg-slate-950" />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
