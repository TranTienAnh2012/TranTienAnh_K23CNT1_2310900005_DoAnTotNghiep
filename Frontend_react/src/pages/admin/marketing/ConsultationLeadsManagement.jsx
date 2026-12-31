import React, { useState, useEffect } from 'react';
import Notification from '../../../components/common/Notification';
import toast from '../../../utils/notify';
import {
  Users,
  Search,
  Filter,
  Phone,
  Mail,
  MapPin,
  GraduationCap,
  MessageSquare,
  Clock,
  Trash2,
  Pencil,
  CheckCircle,
  XCircle,
  PhoneCall,
  RefreshCw,
  X,
  Plus,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

export default function ConsultationLeadsManagement() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');

  // Modal Update state
  const [selectedLead, setSelectedLead] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusVal, setStatusVal] = useState('new');
  const [notesVal, setNotesVal] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal Add Lead state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    role_type: 'student',
    major_interest: '',
    province: 'Hà Nội',
    question: '',
    status: 'new',
    notes: ''
  });

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await adminService.getLeads({
        search,
        status: statusFilter,
        role_type: roleFilter
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setLeads(Array.isArray(payload.data) ? payload.data : []);
      } else {
        setNotice({ type: 'error', text: payload?.message || 'Không thể tải danh sách khách hàng tư vấn.' });
      }
    } catch (err) {
      console.error('Lỗi khi tải danh sách leads:', err);
      setNotice({ type: 'error', text: err?.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLead = async (e) => {
    e.preventDefault();
    if (!createForm.full_name.trim() || !createForm.phone.trim()) {
      setNotice({ type: 'error', text: 'Vui lòng nhập họ tên và số điện thoại khách hàng.' });
      return;
    }
    setSaving(true);
    try {
      const res = await adminService.createLead(createForm);
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setIsCreateModalOpen(false);
        setCreateForm({
          full_name: '',
          phone: '',
          email: '',
          role_type: 'student',
          major_interest: '',
          province: 'Hà Nội',
          question: '',
          status: 'new',
          notes: ''
        });
        setNotice({ type: 'success', text: 'Đã thêm khách hàng tư vấn mới vào cơ sở dữ liệu!' });
        fetchLeads();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Không thể tạo khách hàng tư vấn.' });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [statusFilter, roleFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleOpenEdit = (lead) => {
    setSelectedLead(lead);
    setStatusVal(lead.status || 'new');
    setNotesVal(lead.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveLead = async (e) => {
    e.preventDefault();
    if (!selectedLead) return;

    setSaving(true);
    try {
      await adminService.updateLead(selectedLead.id, {
        status: statusVal,
        notes: notesVal
      });
      setIsModalOpen(false);
      fetchLeads();
    } catch (err) {
      console.error('Lỗi khi cập nhật lead:', err);
      toast.error('Không thể cập nhật lead. Vui lòng thử lại!');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async (id, name) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa khách hàng "${name}" khỏi danh sách tư vấn?`)) {
      return;
    }
    try {
      await adminService.deleteLead(id);
      fetchLeads();
    } catch (err) {
      console.error('Lỗi khi xóa lead:', err);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'new':
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">Mới nhận</span>;
      case 'contacted':
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">Đã gọi điện</span>;
      case 'consulting':
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">Đang tư vấn</span>;
      case 'enrolled':
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">Đã nhập học</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">Đã hủy</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  // Cấu hình thẻ hiển thị trên điện thoại (< 768px)
  const mobileLeadColumns = [
    { header: 'Khách hàng', accessor: 'full_name', mobile: 'title' },
    {
      header: 'Thời gian',
      mobile: 'subtitle',
      render: (lead) => (
        <>
          {lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / SV'}
          {' • '}
          {lead.created_at ? new Date(lead.created_at).toLocaleString('vi-VN') : '—'}
        </>
      )
    },
    { header: 'Trạng thái', mobile: 'badge', render: (lead) => getStatusBadge(lead.status) },
    {
      header: 'Điện thoại',
      mobile: 'meta',
      render: (lead) => (
        <a href={`tel:${lead.phone}`} className="text-blue-600 font-semibold hover:underline">
          {lead.phone}
        </a>
      )
    },
    { header: 'Email', mobile: 'meta', render: (lead) => <span className="break-words">{lead.email || '—'}</span> },
    {
      header: 'Ngành / Khu vực',
      mobile: 'meta',
      render: (lead) => (
        <>
          {lead.major_interest || <span className="text-slate-400 italic">Chưa chọn ngành</span>}
          {lead.province ? ` • ${lead.province}` : ''}
        </>
      )
    },
    {
      header: 'Câu hỏi',
      mobile: 'meta',
      render: (lead) => (
        <span className="line-clamp-3">
          {lead.question || <span className="text-slate-400 italic">Không có câu hỏi cụ thể</span>}
        </span>
      )
    },
    {
      header: 'Ghi chú',
      mobile: 'meta',
      render: (lead) => <span className="italic text-slate-500">{lead.notes || '—'}</span>
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (lead) => [
        { label: 'Cập nhật tư vấn', icon: Pencil, onClick: () => handleOpenEdit(lead), primary: true },
        { label: 'Xóa khách hàng', icon: Trash2, onClick: () => handleDeleteLead(lead.id, lead.full_name), tone: 'danger' }
      ]
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-semibold text-sm mb-1">
            <Users className="w-4 h-4" />
            <span>Phễu Tuyển Sinh & Chăm Sóc Khách Hàng</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tư Vấn Tuyển Sinh (Leads)</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Tiếp nhận và theo dõi các thông tin đăng ký tư vấn tuyển sinh từ học sinh, phụ huynh trên Landing Page NTU.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchLeads}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-medium transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 min-h-[44px] md:min-h-0 bg-[#1B4498] hover:bg-blue-800 text-white rounded-xl text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm Khách Hàng
          </button>
        </div>
      </div>

      {notice && (
        <Notification
          type={notice.type}
          message={notice.text}
          onClose={() => setNotice(null)}
        />
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-3 sm:gap-4 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo họ tên, SĐT, email, ngành học hoặc tỉnh thành..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 text-xs text-slate-600 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent font-medium focus:outline-none cursor-pointer w-full sm:w-auto text-base sm:text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="new">Mới nhận</option>
              <option value="contacted">Đã liên hệ</option>
              <option value="consulting">Đang tư vấn</option>
              <option value="enrolled">Đã nhập học</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </div>

          {/* Role Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 text-xs text-slate-600 w-full sm:w-auto">
            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-transparent font-medium focus:outline-none cursor-pointer w-full sm:w-auto text-base sm:text-xs"
            >
              <option value="all">Mọi đối tượng</option>
              <option value="student">Học sinh / Sinh viên</option>
              <option value="parent">Phụ huynh</option>
            </select>
          </div>
        </div>
      </div>

      {/* Danh sách thẻ trên điện thoại */}
      <div className="md:hidden">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
            Đang tải danh sách tư vấn...
          </div>
        ) : leads.length > 0 ? (
          <MobileCardList columns={mobileLeadColumns} data={leads} keyField="id" />
        ) : (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            Không tìm thấy khách hàng tư vấn nào phù hợp.
          </div>
        )}
      </div>

      {/* Leads Table */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 text-xs uppercase font-semibold">
                <th className="py-3.5 px-4">Khách hàng</th>
                <th className="py-3.5 px-4">Đối tượng</th>
                <th className="py-3.5 px-4">Liên hệ</th>
                <th className="py-3.5 px-4">Ngành & Khu vực</th>
                <th className="py-3.5 px-4 max-w-xs">Nhu cầu / Câu hỏi</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4">Ghi chú tuyển sinh</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
                    Đang tải danh sách tư vấn...
                  </td>
                </tr>
              ) : leads.length > 0 ? (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Name & Time */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-sm">{lead.full_name}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {lead.created_at ? new Date(lead.created_at).toLocaleString('vi-VN') : '—'}
                      </div>
                    </td>

                    {/* Role Type */}
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-medium ${
                        lead.role_type === 'parent'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}>
                        {lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / SV'}
                      </span>
                    </td>

                    {/* Contact (Phone & Email) */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-blue-600 font-semibold text-xs">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <a href={`tel:${lead.phone}`} className="hover:underline">{lead.phone}</a>
                      </div>
                      {lead.email && (
                        <div className="flex items-center gap-1.5 text-slate-500 text-xs mt-1">
                          <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span className="truncate max-w-[150px]" title={lead.email}>{lead.email}</span>
                        </div>
                      )}
                    </td>

                    {/* Major & Province */}
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 text-xs">
                        {lead.major_interest || <span className="text-slate-400 italic">Chưa chọn ngành</span>}
                      </div>
                      {lead.province && (
                        <div className="flex items-center gap-1 text-slate-500 text-xs mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{lead.province}</span>
                        </div>
                      )}
                    </td>

                    {/* Question / Note */}
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {lead.question || <span className="text-slate-400 italic">Không có câu hỏi cụ thể</span>}
                      </p>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center">
                      {getStatusBadge(lead.status)}
                    </td>

                    {/* Notes */}
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-xs text-slate-500 italic line-clamp-2">
                        {lead.notes || '—'}
                      </p>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(lead)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition flex items-center gap-1 cursor-pointer"
                          title="Cập nhật tiến độ tư vấn"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Tư vấn
                        </button>
                        <button
                          onClick={() => handleDeleteLead(lead.id, lead.full_name)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          title="Xóa lead"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Không tìm thấy khách hàng tư vấn nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm Khách Hàng Tư Vấn Thủ Công */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#1B4498]" />
                Thêm Khách Hàng Tư Vấn Mới
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
                  <input
                    type="text"
                    required
                    value={createForm.full_name}
                    onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
                    placeholder="VD: Nguyễn Minh Anh"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại *</label>
                  <input
                    type="tel"
                    required
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="09xxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="email@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Đối tượng</label>
                  <select
                    value={createForm.role_type}
                    onChange={(e) => setCreateForm({ ...createForm, role_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="student">Học sinh / Thí sinh</option>
                    <option value="parent">Phụ huynh</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Ngành quan tâm</label>
                  <input
                    type="text"
                    value={createForm.major_interest}
                    onChange={(e) => setCreateForm({ ...createForm, major_interest: e.target.value })}
                    placeholder="VD: Công nghệ thông tin & AI"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tỉnh / Thành phố</label>
                  <input
                    type="text"
                    value={createForm.province}
                    onChange={(e) => setCreateForm({ ...createForm, province: e.target.value })}
                    placeholder="Hà Nội"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nhu cầu / Câu hỏi</label>
                <textarea
                  rows="2"
                  value={createForm.question}
                  onChange={(e) => setCreateForm({ ...createForm, question: e.target.value })}
                  placeholder="Nội dung khách hàng quan tâm..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#1B4498] hover:bg-blue-800 text-white rounded-xl text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu Khách Hàng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cập nhật Trạng thái & Ghi chú Tư vấn */}
      {isModalOpen && selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#1B4498]" />
                Cập Nhật Tiến Độ Tư Vấn
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLead} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100/80 text-xs space-y-1">
                <div className="font-bold text-slate-800 text-sm">{selectedLead.full_name}</div>
                <div className="text-blue-600 font-medium">SĐT: {selectedLead.phone}</div>
                <div className="text-slate-600">Ngành: {selectedLead.major_interest || 'Chung'}</div>
                {selectedLead.question && (
                  <div className="text-slate-500 italic mt-1 pt-1 border-t border-indigo-100">
                    "{selectedLead.question}"
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Trạng thái chăm sóc *
                </label>
                <select
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm font-medium"
                >
                  <option value="new">Mới nhận</option>
                  <option value="contacted">Đã gọi điện</option>
                  <option value="consulting">Đang tư vấn / Gửi tài liệu</option>
                  <option value="enrolled">Đã nhập học / Thành công</option>
                  <option value="cancelled">Hủy / Không nhu cầu</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Ghi chú nội dung trao đổi
                </label>
                <textarea
                  rows="3"
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  placeholder="VD: Đã tư vấn học bổng, hẹn tham gia ngày hội tư vấn thứ 7..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm leading-relaxed"
                ></textarea>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium transition cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#1B4498] hover:bg-[#15367A] text-white rounded-xl text-sm font-semibold shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu Tiến Độ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
