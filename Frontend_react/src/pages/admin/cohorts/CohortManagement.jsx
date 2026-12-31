import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../../services/adminService';
import DataView from '../../../components/common/DataView';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import {
  Layers,
  Plus,
  Users,
  Building2,
  GraduationCap,
  CheckCircle2,
  Clock,
  Award,
  Eye,
  Edit2,
  Trash2,
  Save
} from 'lucide-react';

const STATUS_META = {
  DangDaoTao: {
    label: 'Đang đào tạo',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  DangTuyenSinh: {
    label: 'Đang tuyển sinh / Dự kiến',
    className: 'bg-blue-50 text-[#1B4498] border-blue-200'
  },
  DaTotNghiep: {
    label: 'Đã tốt nghiệp',
    className: 'bg-slate-100 text-slate-600 border-slate-200'
  }
};

export default function CohortManagement() {
  const [cohorts, setCohorts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit Modal
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingCohort, setEditingCohort] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    ma_khoa_hoc: '',
    ten_khoa_hoc: '',
    nam_nhap_hoc: new Date().getFullYear(),
    nam_tot_nghiep: new Date().getFullYear() + 4,
    trang_thai: 'DangTuyenSinh',
    ghi_chu: ''
  });

  // Detail & Classes Modal
  const [detailCohort, setDetailCohort] = useState(null);
  const [cohortClasses, setCohortClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(false);

  const loadCohorts = async () => {
    setLoading(true);
    try {
      const res = await adminService.getCohorts();
      if (res.success) setCohorts(res.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCohorts();
  }, []);

  const openCreateModal = () => {
    const maxStart = cohorts.reduce((acc, c) => Math.max(acc, Number(c.nam_nhap_hoc || 0)), 2026);
    const nextStart = maxStart >= 2023 ? maxStart + 1 : new Date().getFullYear();
    const shortY = String(nextStart).slice(-2);
    setEditingCohort(null);
    setForm({
      ma_khoa_hoc: `K${shortY}`,
      ten_khoa_hoc: `Khóa ${shortY}`,
      nam_nhap_hoc: nextStart,
      nam_tot_nghiep: nextStart + 4,
      trang_thai: nextStart > new Date().getFullYear() ? 'DangTuyenSinh' : 'DangDaoTao',
      ghi_chu: `Khóa tuyển sinh năm ${nextStart} (hệ Đại học chính quy 4 năm)`
    });
    setIsFormModalOpen(true);
  };

  const openEditModal = (cohort) => {
    setEditingCohort(cohort);
    setForm({
      ma_khoa_hoc: cohort.ma_khoa_hoc || '',
      ten_khoa_hoc: cohort.ten_khoa_hoc || '',
      nam_nhap_hoc: cohort.nam_nhap_hoc || 2023,
      nam_tot_nghiep: cohort.nam_tot_nghiep || 2027,
      trang_thai: cohort.trang_thai || 'DangDaoTao',
      ghi_chu: cohort.ghi_chu || ''
    });
    setIsFormModalOpen(true);
  };

  const handleStartYearChange = (val) => {
    const startYear = parseInt(val, 10);
    if (!Number.isNaN(startYear) && startYear >= 2000 && startYear <= 2050) {
      const shortY = String(startYear).slice(-2);
      setForm((prev) => ({
        ...prev,
        nam_nhap_hoc: startYear,
        nam_tot_nghiep: startYear + 4,
        ma_khoa_hoc: editingCohort ? prev.ma_khoa_hoc : `K${shortY}`,
        ten_khoa_hoc: editingCohort ? prev.ten_khoa_hoc : `Khóa ${shortY}`
      }));
    } else {
      setForm((prev) => ({ ...prev, nam_nhap_hoc: val }));
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (Number(form.nam_nhap_hoc) >= Number(form.nam_tot_nghiep)) {
      setNotice({ type: 'error', message: 'Năm nhập học phải nhỏ hơn Năm tốt nghiệp dự kiến.' });
      return;
    }
    try {
      setSubmitting(true);
      const res = editingCohort
        ? await adminService.updateCohort(editingCohort.id, form)
        : await adminService.createCohort(form);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsFormModalOpen(false);
        loadCohorts();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCohort = async (cohort) => {
    if (!window.confirm(`Xác nhận xóa Khóa đào tạo "${cohort.ma_khoa_hoc} (${cohort.nien_khoa})"?`)) return;
    try {
      const res = await adminService.deleteCohort(cohort.id);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        loadCohorts();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    }
  };

  const openDetailModal = async (cohort) => {
    setDetailCohort(cohort);
    setCohortClasses([]);
    setLoadingClasses(true);
    try {
      const res = await adminService.getCohortClasses(cohort.id);
      if (res.success) setCohortClasses(res.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    } finally {
      setLoadingClasses(false);
    }
  };

  const displayCohorts = useMemo(() => {
    if (statusFilter === 'all') return cohorts;
    return cohorts.filter((c) => c.trang_thai === statusFilter);
  }, [cohorts, statusFilter]);

  const stats = useMemo(() => {
    const total = cohorts.length;
    const training = cohorts.filter((c) => c.trang_thai === 'DangDaoTao').length;
    const recruiting = cohorts.filter((c) => c.trang_thai === 'DangTuyenSinh').length;
    const totalClasses = cohorts.reduce((sum, c) => sum + Number(c.total_classes || 0), 0);
    const totalStudents = cohorts.reduce((sum, c) => sum + Number(c.total_students || 0), 0);
    return { total, training, recruiting, totalClasses, totalStudents };
  }, [cohorts]);

  const renderStatusBadge = (trangThai) => {
    const meta = STATUS_META[trangThai] || STATUS_META.DangDaoTao;
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.className}`}>
        {trangThai === 'DangDaoTao' && <CheckCircle2 size={12} />}
        {trangThai === 'DangTuyenSinh' && <Clock size={12} />}
        {trangThai === 'DaTotNghiep' && <Award size={12} />}
        {meta.label}
      </span>
    );
  };

  const columns = [
    {
      header: 'Mã Khóa',
      accessor: 'ma_khoa_hoc',
      mobile: 'hidden',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-[#1B4498] border border-blue-200">
          {row.ma_khoa_hoc}
        </span>
      )
    },
    {
      header: 'Tên Khóa đào tạo',
      accessor: 'ten_khoa_hoc',
      mobile: 'title',
      mobileRender: (row) => (
        <>
          {row.ten_khoa_hoc}
          <span className="ml-1.5 font-mono text-[13px] font-semibold text-[#1B4498]">{row.ma_khoa_hoc}</span>
        </>
      ),
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 text-sm">{row.ten_khoa_hoc}</div>
          {row.ghi_chu && (
            <div className="text-xs text-slate-500 line-clamp-1 max-w-[260px]" title={row.ghi_chu}>
              {row.ghi_chu}
            </div>
          )}
        </div>
      )
    },
    {
      header: 'Niên khóa',
      accessor: 'nien_khoa',
      mobile: 'subtitle',
      mobileRender: (row) => (
        <>
          Niên khóa {row.nien_khoa} ({Number(row.nam_tot_nghiep) - Number(row.nam_nhap_hoc)} năm)
        </>
      ),
      render: (row) => (
        <span className="font-semibold text-slate-800 text-sm">
          {row.nien_khoa}
          <span className="ml-1.5 text-xs text-slate-400 font-normal">
            ({Number(row.nam_tot_nghiep) - Number(row.nam_nhap_hoc)} năm)
          </span>
        </span>
      )
    },
    {
      header: 'Quy mô (Lớp / SV)',
      mobile: 'meta',
      mobileLabel: 'Quy mô',
      mobileRender: (row) => (
        <span>
          {row.total_classes} lớp • {row.total_students} SV
          {row.total_faculties > 0 && ` • ${row.total_faculties} khoa`}
        </span>
      ),
      render: (row) => (
        <button
          type="button"
          onClick={() => openDetailModal(row)}
          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#1B4498] transition-colors cursor-pointer"
        >
          <span>{row.total_classes} lớp</span>
          <span className="text-slate-300">•</span>
          <span>{row.total_students} SV</span>
          {row.total_faculties > 0 && (
            <>
              <span className="text-slate-300">•</span>
              <span>{row.total_faculties} khoa</span>
            </>
          )}
        </button>
      )
    },
    {
      header: 'Trạng thái',
      accessor: 'trang_thai',
      mobile: 'badge',
      render: (row) => renderStatusBadge(row.trang_thai)
    },
    {
      header: 'Thao tác',
      mobileActions: (row) => [
        { label: 'Xem danh sách lớp', icon: Eye, onClick: () => openDetailModal(row), primary: true },
        { label: 'Chỉnh sửa khóa đào tạo', icon: Edit2, onClick: () => openEditModal(row) },
        { label: 'Xóa khóa đào tạo', icon: Trash2, onClick: () => handleDeleteCohort(row), tone: 'danger' }
      ],
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openDetailModal(row)}
            title="Xem danh sách lớp thuộc khóa"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <Eye size={14} />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(row)}
            title="Chỉnh sửa khóa đào tạo"
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] transition-colors cursor-pointer"
          >
            <Edit2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteCohort(row)}
            title="Xóa khóa đào tạo"
            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )
    }
  ];

  const renderListItem = (item) => (
    <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-xl border border-slate-200 hover:border-blue-300 transition-all">
      <div className="flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B4498] font-mono font-extrabold text-sm flex items-center justify-center border border-blue-100 shrink-0">
          {item.ma_khoa_hoc}
        </div>
        <div>
          <div className="font-bold text-slate-900 text-sm">
            {item.ten_khoa_hoc} <span className="text-slate-400 font-normal">• {item.nien_khoa}</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {item.total_classes} lớp sinh hoạt • {item.total_students} sinh viên • {item.total_faculties} khoa
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2.5 flex-wrap">
        {renderStatusBadge(item.trang_thai)}
        <button
          type="button"
          onClick={() => openDetailModal(item)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={13} /> Xem lớp
        </button>
        <button
          type="button"
          onClick={() => openEditModal(item)}
          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Edit2 size={13} /> Sửa
        </button>
        <button
          type="button"
          onClick={() => handleDeleteCohort(item)}
          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );

  const renderBoxItem = (item) => (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between shadow-sm hover:border-blue-300 transition-all">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="px-3 py-1.5 rounded-xl bg-[#1B4498] text-white font-mono font-extrabold text-sm">
            {item.ma_khoa_hoc}
          </div>
          {renderStatusBadge(item.trang_thai)}
        </div>
        <div className="text-base font-bold text-slate-900">{item.ten_khoa_hoc}</div>
        <div className="text-xs font-semibold text-[#1B4498] mt-0.5">Niên khóa: {item.nien_khoa}</div>
        {item.ghi_chu && <p className="text-xs text-slate-500 mt-2 line-clamp-2">{item.ghi_chu}</p>}
        <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
          <div className="bg-slate-50 rounded-lg py-1.5">
            <div className="text-sm font-bold text-slate-900">{item.total_classes}</div>
            <div className="text-[10px] text-slate-500">Lớp</div>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5">
            <div className="text-sm font-bold text-slate-900">{item.total_students}</div>
            <div className="text-[10px] text-slate-500">Sinh viên</div>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5">
            <div className="text-sm font-bold text-slate-900">{item.total_faculties}</div>
            <div className="text-[10px] text-slate-500">Khoa</div>
          </div>
        </div>
      </div>
      <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => openDetailModal(item)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
        >
          Xem lớp
        </button>
        <button
          type="button"
          onClick={() => openEditModal(item)}
          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-semibold cursor-pointer"
        >
          Sửa
        </button>
        <button
          type="button"
          onClick={() => handleDeleteCohort(item)}
          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-5">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center border border-blue-100 shrink-0">
            <Layers size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Tổng Khóa đào tạo</div>
            <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 shrink-0">
            <GraduationCap size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Đang đào tạo</div>
            <div className="text-2xl font-bold text-emerald-700">{stats.training}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100 shrink-0">
            <Clock size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Tuyển sinh / Dự kiến</div>
            <div className="text-2xl font-bold text-blue-700">{stats.recruiting}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200 shrink-0">
            <Users size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Tổng Lớp / Sinh viên</div>
            <div className="text-xl font-bold text-slate-900">
              {stats.totalClasses} <span className="text-xs font-medium text-slate-500">lớp</span> • {stats.totalStudents}{' '}
              <span className="text-xs font-medium text-slate-500">SV</span>
            </div>
          </div>
        </div>
      </div>

      <DataView
        title="Quản lý Khóa đào tạo (K23, K24, K25...)"
        subtitle="Danh mục các khóa tuyển sinh đại học, niên khóa nhập học – tốt nghiệp và quản lý phân bổ lớp theo từng khóa"
        data={displayCohorts}
        columns={columns}
        renderListItem={renderListItem}
        renderBoxItem={renderBoxItem}
        loading={loading}
        searchKeys={['ma_khoa_hoc', 'ten_khoa_hoc', 'nien_khoa', 'ghi_chu']}
        searchPlaceholder="Tìm kiếm theo mã khóa (K23, K24...), niên khóa..."
        activeFilterCount={statusFilter !== 'all' && statusFilter !== '' ? 1 : 0}
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto py-2 px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] cursor-pointer"
          >
            <option value="all">Tất cả trạng thái ({cohorts.length})</option>
            <option value="DangDaoTao">Đang đào tạo</option>
            <option value="DangTuyenSinh">Đang tuyển sinh / Dự kiến</option>
            <option value="DaTotNghiep">Đã tốt nghiệp</option>
          </select>
        }
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 py-2 px-3.5 bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
          >
            <Plus size={16} /> <span>Thêm Khóa mới</span>
          </button>
        }
      />

      {/* Modal Thêm / Sửa Khóa đào tạo */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingCohort ? `Cập nhật Khóa đào tạo (${editingCohort.ma_khoa_hoc})` : 'Thêm Khóa đào tạo mới'}
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Năm nhập học <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="2000"
                max="2050"
                required
                value={form.nam_nhap_hoc}
                onChange={(e) => handleStartYearChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Năm tốt nghiệp dự kiến <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="2001"
                max="2060"
                required
                value={form.nam_tot_nghiep}
                onChange={(e) => setForm({ ...form, nam_tot_nghiep: parseInt(e.target.value, 10) || '' })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm font-semibold text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Mã Khóa <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: K27"
                value={form.ma_khoa_hoc}
                onChange={(e) => setForm({ ...form, ma_khoa_hoc: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm font-mono font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Tên Khóa đào tạo <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Khóa 27"
                value={form.ten_khoa_hoc}
                onChange={(e) => setForm({ ...form, ten_khoa_hoc: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm font-medium text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Trạng thái đào tạo
            </label>
            <select
              value={form.trang_thai}
              onChange={(e) => setForm({ ...form, trang_thai: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm font-medium text-slate-800 cursor-pointer"
            >
              <option value="DangTuyenSinh">Đang tuyển sinh / Kế hoạch khóa mới</option>
              <option value="DangDaoTao">Đang đào tạo</option>
              <option value="DaTotNghiep">Đã tốt nghiệp / Lưu trữ</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Ghi chú mô tả
            </label>
            <textarea
              rows={2}
              value={form.ghi_chu}
              onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })}
              placeholder="Ghi chú chương trình áp dụng, quy mô tuyển sinh..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-sm text-slate-800"
            />
          </div>

          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-slate-700">
            Niên khóa chuẩn sẽ lưu: <strong className="text-[#1B4498]">{form.ma_khoa_hoc || 'K--'} ({form.nam_nhap_hoc}-{form.nam_tot_nghiep})</strong>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsFormModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-[#1B4498] hover:bg-[#15367A] rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              {submitting ? 'Đang lưu...' : editingCohort ? 'Lưu thay đổi' : 'Tạo Khóa đào tạo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Chi tiết danh sách lớp thuộc Khóa */}
      <Modal
        isOpen={Boolean(detailCohort)}
        onClose={() => setDetailCohort(null)}
        title={detailCohort ? `Danh sách Lớp thuộc ${detailCohort.ma_khoa_hoc} (${detailCohort.nien_khoa})` : ''}
      >
        {detailCohort && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="font-bold text-slate-900 text-sm">
                  {detailCohort.ten_khoa_hoc} • {detailCohort.nien_khoa}
                </div>
                <div className="text-slate-500 mt-0.5">{detailCohort.ghi_chu || 'Không có ghi chú'}</div>
              </div>
              {renderStatusBadge(detailCohort.trang_thai)}
            </div>

            {loadingClasses ? (
              <div className="py-8 text-center text-sm text-slate-400">Đang tải danh sách lớp...</div>
            ) : cohortClasses.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                Chưa có lớp sinh hoạt nào được gán vào khóa <strong>{detailCohort.ma_khoa_hoc}</strong>.
                <div className="text-xs text-slate-400 mt-1">
                  Bạn có thể vào mục <strong>Lớp sinh hoạt</strong> và chọn khóa {detailCohort.ma_khoa_hoc} khi tạo lớp mới.
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-[340px] overflow-y-auto">
                {cohortClasses.map((cls) => (
                  <div key={cls.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {cls.ten_lop} <span className="font-mono text-slate-400 font-normal">({cls.ma_lop})</span>
                      </div>
                      <div className="text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building2 size={11} /> {cls.ten_khoa || 'Chưa gán khoa'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#1B4498] font-bold border border-blue-100">
                      {cls.total_students} SV
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
