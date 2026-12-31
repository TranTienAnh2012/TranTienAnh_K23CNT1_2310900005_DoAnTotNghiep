import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Megaphone,
  Users,
  MessageSquareQuote,
  TrendingUp,
  UserCheck,
  Clock,
  Sparkles,
  ArrowUpRight,
  PhoneCall,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

export default function MarketingDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchStats = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminService.getMarketingStats();
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setStats(payload.data);
      } else {
        setErrorMsg(payload?.message || 'Không thể tải dữ liệu thống kê Marketing.');
      }
    } catch (err) {
      console.error('Lỗi khi tải thống kê Marketing:', err);
      setErrorMsg(err?.message || 'Lỗi kết nối máy chủ khi tải thống kê Marketing.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const leads = stats?.leads || {};
  const testimonials = stats?.testimonials || {};
  const recentLeads = stats?.recentLeads || [];
  const roleBreakdown = stats?.roleBreakdown || [];
  const studentLeadsCount = roleBreakdown.find((r) => r.role_type === 'student')?.count || 0;
  const parentLeadsCount = roleBreakdown.find((r) => r.role_type === 'parent')?.count || 0;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'new':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">Mới đăng ký</span>;
      case 'contacted':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">Đã liên hệ</span>;
      case 'consulting':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">Đang tư vấn</span>;
      case 'enrolled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">Đã nhập học</span>;
      case 'cancelled':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">Đã hủy</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  // Cấu hình thẻ khách hàng gần đây trên điện thoại (< 768px)
  const mobileRecentLeadColumns = [
    { header: 'Họ và tên', accessor: 'full_name', mobile: 'title' },
    {
      header: 'Đối tượng',
      mobile: 'subtitle',
      render: (lead) => (
        <>
          {lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / SV'}
          {' • '}
          {lead.created_at ? new Date(lead.created_at).toLocaleDateString('vi-VN') : '—'}
        </>
      )
    },
    { header: 'Trạng thái', mobile: 'badge', render: (lead) => getStatusBadge(lead.status) },
    {
      header: 'Điện thoại',
      mobile: 'meta',
      render: (lead) => (
        <a href={`tel:${lead.phone}`} className="text-blue-600 font-medium hover:underline">
          {lead.phone}
        </a>
      )
    },
    { header: 'Ngành quan tâm', mobile: 'meta', render: (lead) => lead.major_interest || '—' },
    { header: 'Tỉnh thành', mobile: 'meta', render: (lead) => lead.province || '—' }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header (Clean White Minimalist) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] border border-blue-200/80 text-xs font-semibold mb-2">
            <Megaphone className="w-3.5 h-3.5" />
            <span>Phân Hệ Quản Trị Marketing & Tuyển Sinh</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Tổng Quan Truyền Thông & Marketing</h1>
          <p className="text-slate-500 text-sm mt-1">
            Theo dõi chiến dịch tuyển sinh, tiếp nhận khách hàng tiềm năng và quản trị chia sẻ thương hiệu "Góc nhìn NTU".
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 min-h-[44px] md:min-h-0 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            Làm mới
          </button>
          <a
            href="/#goc-nhin-ntu"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-4 py-2 min-h-[44px] md:min-h-0 bg-[#1B4498] hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Xem Landing Page
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Leads Mới */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Leads mới cần gọi</p>
            <h3 className="text-2xl font-bold text-blue-600 mt-1">{leads.leads_new || 0}</h3>
            <p className="text-xs text-slate-400 mt-1">Hôm nay nhận: +{leads.leads_today || 0}</p>
          </div>
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <PhoneCall className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Tổng Leads */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Tổng khách hàng tư vấn</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">{leads.total_leads || 0}</h3>
            <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              Tăng trưởng tuyển sinh
            </p>
          </div>
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Đã Chuyển Đổi */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Nhập học / Thành công</p>
            <h3 className="text-2xl font-bold text-purple-600 mt-1">{leads.leads_enrolled || 0}</h3>
            <p className="text-xs text-purple-600 font-medium mt-1">
              {leads.total_leads ? Math.round(((leads.leads_enrolled || 0) / leads.total_leads) * 100) : 0}% tỷ lệ chốt
            </p>
          </div>
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Góc nhìn NTU */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Góc nhìn NTU (Active)</p>
            <h3 className="text-2xl font-bold text-sky-600 mt-1">
              {testimonials.active_testimonials || 0} / {testimonials.total_testimonials || 0}
            </h3>
            <p className="text-xs text-sky-600 font-medium mt-1">Đánh giá hiển thị trang chủ</p>
          </div>
          <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center">
            <MessageSquareQuote className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Phân loại Phễu & Đối tượng */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Phân bố Trạng thái Phễu Tuyển sinh</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
              <div className="text-[11px] font-semibold text-blue-700">Mới nhận</div>
              <div className="text-lg font-extrabold text-[#1B4498] mt-0.5">{leads.leads_new || 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
              <div className="text-[11px] font-semibold text-amber-700">Đã liên hệ</div>
              <div className="text-lg font-extrabold text-amber-700 mt-0.5">{leads.leads_contacted || 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100">
              <div className="text-[11px] font-semibold text-indigo-700">Đang tư vấn</div>
              <div className="text-lg font-extrabold text-indigo-700 mt-0.5">{leads.leads_consulting || 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="text-[11px] font-semibold text-emerald-700">Nhập học</div>
              <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{leads.leads_enrolled || 0}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Phân loại Đối tượng Đăng ký</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500">Học sinh / Thí sinh</div>
                <div className="text-xl font-extrabold text-[#1B4498] mt-0.5">{studentLeadsCount}</div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 text-[#1B4498]">
                {leads.total_leads ? Math.round((studentLeadsCount / leads.total_leads) * 100) : 0}%
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500">Phụ huynh</div>
                <div className="text-xl font-extrabold text-slate-900 mt-0.5">{parentLeadsCount}</div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                {leads.total_leads ? Math.round((parentLeadsCount / leads.total_leads) * 100) : 0}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation (Clean White & Subtle Blue Accent) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link
          to="/admin/marketing/testimonials"
          className="group relative overflow-hidden bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <MessageSquareQuote className="w-6 h-6" />
            </div>
            <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-4 group-hover:text-blue-700 transition-colors">Quản Lý "Góc Nhìn NTU"</h3>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 leading-relaxed">
            Thêm, chỉnh sửa hoặc bật/tắt các bài cảm nhận từ giảng viên, chuyên gia và cựu sinh viên trên trang chủ với hiệu ứng trượt 3D.
          </p>
        </Link>

        <Link
          to="/admin/marketing/consultations"
          className="group relative overflow-hidden bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between">
            <div className="p-3 bg-slate-100 text-slate-700 rounded-xl border border-slate-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors">
              <Users className="w-6 h-6" />
            </div>
            <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-4 group-hover:text-blue-700 transition-colors">Quản Lý Khách Hàng Tuyển Sinh (Leads)</h3>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 leading-relaxed">
            Xem danh sách học sinh và phụ huynh đăng ký tư vấn từ Landing Page, phân loại trạng thái, ghi chú trao đổi và chăm sóc.
          </p>
        </Link>
      </div>

      {/* Recent Leads Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              Khách Hàng Đăng Ký Tư Vấn Gần Đây
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Tiếp nhận tự động từ biểu mẫu tuyển sinh trang chủ NTU</p>
          </div>
          <Link
            to="/admin/marketing/consultations"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 min-h-[44px] md:min-h-0"
          >
            Xem tất cả leads <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="md:hidden p-3 bg-slate-50/70">
          {recentLeads.length > 0 ? (
            <MobileCardList columns={mobileRecentLeadColumns} data={recentLeads} keyField="id" />
          ) : (
            <div className="text-center py-8 text-sm text-slate-400">Chưa có thông tin đăng ký tư vấn nào.</div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 text-xs uppercase font-semibold">
                <th className="py-3 px-4">Họ và tên</th>
                <th className="py-3 px-4">Số điện thoại</th>
                <th className="py-3 px-4">Đối tượng</th>
                <th className="py-3 px-4">Ngành quan tâm</th>
                <th className="py-3 px-4">Tỉnh thành</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentLeads.length > 0 ? (
                recentLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-800">{lead.full_name}</td>
                    <td className="py-3 px-4 text-blue-600 font-medium">{lead.phone}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {lead.role_type === 'parent' ? 'Phụ huynh' : 'Học sinh / SV'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{lead.major_interest || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">{lead.province || '—'}</td>
                    <td className="py-3 px-4">{getStatusBadge(lead.status)}</td>
                    <td className="py-3 px-4 text-xs text-slate-400">
                      {lead.created_at ? new Date(lead.created_at).toLocaleDateString('vi-VN') : '—'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-slate-400">
                    Chưa có thông tin đăng ký tư vấn nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
