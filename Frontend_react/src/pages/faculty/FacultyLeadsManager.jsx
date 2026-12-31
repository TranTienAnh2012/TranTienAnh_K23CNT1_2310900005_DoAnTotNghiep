import React, { useState, useEffect, useCallback } from 'react';
import Notification from '../../components/common/Notification';
import {
  UserCheck,
  Search,
  Phone,
  Mail,
  MapPin,
  MessageSquare,
  RefreshCw,
  Pencil,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';
import { facultyService } from '../../services/facultyService';

const STATUS_BADGES = {
  new: { label: 'Mới tiếp nhận', cls: 'bg-blue-50 text-[#1B4498] border-blue-200' },
  contacted: { label: 'Đã liên hệ', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  consulting: { label: 'Đang tư vấn', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  enrolled: { label: 'Đã nhập học', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'Hủy / Không nhu cầu', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
};

export default function FacultyLeadsManager() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [notice, setNotice] = useState(null);

  const [editingLead, setEditingLead] = useState(null);
  const [editStatus, setEditStatus] = useState('new');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await facultyService.getLeads({ search: search.trim(), status: statusFilter });
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        setLeads(Array.isArray(payload.data) ? payload.data : []);
      } else {
        setNotice({ type: 'error', text: payload?.message || 'Không tải được danh sách yêu cầu tư vấn.' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const openEdit = (lead) => {
    setEditingLead(lead);
    setEditStatus(lead.status || 'new');
    setEditNotes(lead.notes || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingLead) return;
    setSaving(true);
    try {
      const res = await facultyService.updateLead(editingLead.id, {
        status: editStatus,
        notes: editNotes
      });
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        setNotice({ type: 'success', text: payload.message || 'Cập nhật hồ sơ tư vấn thành công!' });
        setEditingLead(null);
        fetchLeads();
      } else {
        setNotice({ type: 'error', text: payload?.message || 'Không thể cập nhật.' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-[#1B4498] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                Yêu cầu Tư vấn Tuyển sinh thuộc Khoa
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                {leads.length} hồ sơ
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Chỉ hiển thị thí sinh / phụ huynh đã chọn đúng Khoa của bạn trên cổng Tuyển sinh NTU.</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchLeads}
          className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      {notice && (
        <Notification
          type={notice.type}
          message={notice.text}
          onClose={() => setNotice(null)}
        />
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-full sm:min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên, số điện thoại, email, câu hỏi..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#1B4498]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto min-h-[44px] md:min-h-0 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="all">Tất cả trạng thái</option>
            {Object.entries(STATUS_BADGES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mobile: danh sách thẻ */}
        <div className="md:hidden p-3 flex flex-col gap-3">
          {loading ? (
            <div className="py-8 text-center text-[13px] text-slate-400">Đang tải danh sách yêu cầu tư vấn...</div>
          ) : leads.length === 0 ? (
            <div className="py-10 px-4 text-center text-[13px] text-slate-400 rounded-xl border border-dashed border-slate-200">
              Chưa có yêu cầu tư vấn tuyển sinh nào thuộc Khoa của bạn.
            </div>
          ) : (
            leads.map((lead) => {
              const st = STATUS_BADGES[lead.status] || STATUS_BADGES.new;
              return (
                <article key={lead.id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                  <header className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">{lead.full_name}</div>
                      <div className="text-[13px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                        <span>{lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / Thí sinh'}</span>
                        {lead.province && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3" />
                              {lead.province}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.cls}`}>
                      {st.label}
                    </span>
                  </header>
                  <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(72px,30%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                    <dt className="text-slate-500 leading-5">Điện thoại</dt>
                    <dd className="text-slate-800 min-w-0 break-words leading-5">
                      <a href={`tel:${lead.phone}`} className="font-mono font-semibold text-[#1B4498] inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {lead.phone}
                      </a>
                    </dd>
                    {lead.email && (
                      <>
                        <dt className="text-slate-500 leading-5">Email</dt>
                        <dd className="text-slate-800 min-w-0 break-words leading-5">{lead.email}</dd>
                      </>
                    )}
                    <dt className="text-slate-500 leading-5">Quan tâm</dt>
                    <dd className="text-slate-800 min-w-0 break-words leading-5">
                      <div className="font-semibold text-[#1B4498]">{lead.ten_khoa || lead.major_interest || '—'}</div>
                      <p className="text-slate-600 line-clamp-3 mt-0.5">{lead.question || 'Không có câu hỏi kèm theo'}</p>
                    </dd>
                    {lead.notes && (
                      <>
                        <dt className="text-slate-500 leading-5">Ghi chú</dt>
                        <dd className="text-emerald-700 min-w-0 break-words leading-5">{lead.notes}</dd>
                      </>
                    )}
                    {lead.created_at && (
                      <>
                        <dt className="text-slate-500 leading-5">Gửi lúc</dt>
                        <dd className="text-slate-800 min-w-0 leading-5">{new Date(lead.created_at).toLocaleString('vi-VN')}</dd>
                      </>
                    )}
                  </dl>
                  <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(lead)}
                      className="flex-1 h-11 px-4 rounded-xl bg-blue-50 text-[#1B4498] active:bg-blue-100 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Xử lý yêu cầu</span>
                    </button>
                  </footer>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Thí sinh / Phụ huynh</th>
                <th className="py-3 px-4">Liên hệ</th>
                <th className="py-3 px-4">Nội dung quan tâm</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">
                    Đang tải danh sách yêu cầu tư vấn...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    Chưa có yêu cầu tư vấn tuyển sinh nào thuộc Khoa của bạn.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const st = STATUS_BADGES[lead.status] || STATUS_BADGES.new;
                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{lead.full_name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span>{lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / Thí sinh'}</span>
                          {lead.province && (
                            <>
                              <span>•</span>
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {lead.province}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap space-y-0.5">
                        <div className="font-mono font-semibold text-slate-800 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[#1B4498]" />
                          {lead.phone}
                        </div>
                        {lead.email && (
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {lead.email}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="font-semibold text-[#1B4498] text-[11px]">{lead.ten_khoa || lead.major_interest}</div>
                        <p className="text-slate-600 line-clamp-2 mt-0.5">{lead.question || 'Không có câu hỏi kèm theo'}</p>
                        {lead.notes && (
                          <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1">
                            <MessageSquare className="w-3 h-3 shrink-0" />
                            <span>Ghi chú: {lead.notes}</span>
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${st.cls}`}>
                          {st.label}
                        </span>
                        <div className="text-[10px] text-slate-400 font-mono mt-1">
                          {lead.created_at ? new Date(lead.created_at).toLocaleString('vi-VN') : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(lead)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#1B4498] text-[#1B4498] hover:text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Xử lý</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal cập nhật trạng thái tư vấn */}
      {editingLead && (
        <div
          onClick={() => setEditingLead(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#1B4498] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Cập nhật xử lý tư vấn — {editingLead.full_name}</h3>
              <button type="button" onClick={() => setEditingLead(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Trạng thái chăm sóc</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800"
                >
                  {Object.entries(STATUS_BADGES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Ghi chú tư vấn của Khoa</label>
                <textarea
                  rows="3"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="VD: Đã gọi tư vấn chương trình đào tạo và học phí..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Đang lưu...' : 'Lưu kết quả'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
