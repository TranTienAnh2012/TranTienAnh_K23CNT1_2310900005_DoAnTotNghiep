import React, { useState, useEffect } from 'react';
import { adminService } from '../../../services/adminService';
import DataView from '../../../components/common/DataView';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import SemesterDetailModal from './SemesterDetailModal';
import SemesterEditModal from './SemesterEditModal';
import SemesterDeleteModal from './SemesterDeleteModal';
import {
  Calendar,
  Plus,
  CheckCircle2,
  CalendarCheck,
  Eye,
  Edit2,
  Trash2,
  AlertTriangle,
  Star
} from 'lucide-react';
import { formatYmdVi, getSemesterTimeMeta } from '../../../utils/semesterUtils';

export default function SemesterManagement() {
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  // Modal thêm học kỳ
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [form, setForm] = useState({
    ten_hoc_ky: '',
    nam_hoc: '',
    ngay_bat_dau: '',
    ngay_ket_thuc: '',
    is_active: false
  });

  // Modal khởi tạo nhanh cả năm học tương lai (HK1 + HK2 + tùy chọn HK Hè)
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [yearForm, setYearForm] = useState({
    start_year: new Date().getFullYear() + 1,
    include_summer: false
  });
  const [generatingYear, setGeneratingYear] = useState(false);

  // 3 Popups: Details, Edit, Delete
  const [detailSemester, setDetailSemester] = useState(null);
  const [editSemester, setEditSemester] = useState(null);
  const [deleteSemester, setDeleteSemester] = useState(null);

  const loadSemesters = async () => {
    setLoading(true);
    try {
      const res = await adminService.getSemesters();
      if (res.success) setSemesters(res.data);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSemesters();
  }, []);

  const handleCreateSemester = async (e) => {
    e.preventDefault();
    if (form.ngay_bat_dau && form.ngay_ket_thuc && form.ngay_bat_dau >= form.ngay_ket_thuc) {
      setNotice({ type: 'error', message: 'Ngày bắt đầu phải nhỏ hơn Ngày kết thúc.' });
      return;
    }
    try {
      const res = await adminService.createSemester(form);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsCreateModalOpen(false);
        setForm({
          ten_hoc_ky: '',
          nam_hoc: '',
          ngay_bat_dau: '',
          ngay_ket_thuc: '',
          is_active: false
        });
        loadSemesters();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    }
  };

  const handleSetActive = async (row) => {
    try {
      const res = await adminService.setActiveSemester(row.id);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        loadSemesters();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    }
  };

  const handleGenerateAcademicYear = async (e) => {
    e.preventDefault();
    try {
      setGeneratingYear(true);
      const res = await adminService.generateAcademicYearSemesters(yearForm);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsYearModalOpen(false);
        loadSemesters();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    } finally {
      setGeneratingYear(false);
    }
  };

  const renderStatusBadges = (row) => {
    const timeMeta = getSemesterTimeMeta(row);
    const timeBadgeStyle =
      timeMeta.status === 'ongoing'
        ? { background: '#eff6ff', color: '#1B4498' }
        : timeMeta.status === 'upcoming'
          ? { background: '#fffbeb', color: '#b45309' }
          : { background: '#f1f5f9', color: '#64748b' };

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
        {row.is_active && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.73rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#ecfdf5',
              color: '#059669'
            }}
          >
            <CheckCircle2 size={12} />
            Hiện hành
          </span>
        )}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.73rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '9999px',
            ...timeBadgeStyle
          }}
        >
          {timeMeta.label}
        </span>
        {Number(row.out_of_range_sessions || 0) > 0 && (
          <span
            title={`Có ${row.out_of_range_sessions} buổi học nằm ngoài khung thời gian học kỳ này`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#fef2f2',
              color: '#dc2626'
            }}
          >
            <AlertTriangle size={11} />
            {row.out_of_range_sessions} buổi lệch kỳ
          </span>
        )}
      </div>
    );
  };

  const columns = [
    {
      header: 'Tên Học kỳ',
      accessor: 'ten_hoc_ky',
      mobile: 'title',
      mobileRender: (row) => row.ten_hoc_ky,
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '6px',
              background: '#eff6ff',
              color: '#1B4498',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Calendar size={16} />
          </div>
          <div>
            <div style={{ fontWeight: 600, color: '#1e293b' }}>{row.ten_hoc_ky}</div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {row.total_courses ?? 0} LHP • {row.total_sessions ?? 0} buổi học
            </div>
          </div>
        </div>
      )
    },
    {
      header: 'Năm học',
      accessor: 'nam_hoc',
      mobile: 'subtitle',
      mobileRender: (row) => (
        <>
          Năm học {row.nam_hoc} • {row.total_courses ?? 0} LHP • {row.total_sessions ?? 0} buổi học
        </>
      ),
      render: (row) => (
        <span style={{ fontWeight: 600, color: '#0f172a' }}>{row.nam_hoc}</span>
      )
    },
    {
      header: 'Thời gian diễn ra',
      mobile: 'meta',
      mobileLabel: 'Thời gian',
      render: (row) => (
        <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 500 }}>
          {formatYmdVi(row.ngay_bat_dau)} &rarr; {formatYmdVi(row.ngay_ket_thuc)}
        </span>
      )
    },
    {
      header: 'Trạng thái',
      accessor: 'is_active',
      mobile: 'badge',
      render: (row) => renderStatusBadges(row)
    },
    {
      header: 'Thao tác',
      mobileActions: (row) => [
        !row.is_active && {
          label: 'Chọn làm học kỳ hiện hành',
          icon: Star,
          onClick: () => handleSetActive(row),
          primary: true
        },
        { label: 'Xem chi tiết', icon: Eye, onClick: () => setDetailSemester(row), primary: !!row.is_active },
        { label: 'Chỉnh sửa', icon: Edit2, onClick: () => setEditSemester(row) },
        { label: 'Xóa học kỳ', icon: Trash2, onClick: () => setDeleteSemester(row), tone: 'danger' }
      ],
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {!row.is_active && (
            <button
              onClick={() => handleSetActive(row)}
              title="Đặt làm Học kỳ hiện hành"
              style={{
                border: 'none',
                background: '#ecfdf5',
                color: '#059669',
                padding: '6px 8px',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                fontWeight: 600
              }}
            >
              <Star size={13} /> Chọn hiện hành
            </button>
          )}
          <button
            onClick={() => setDetailSemester(row)}
            title="Xem chi tiết"
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Eye size={14} />
          </button>
          <button
            onClick={() => setEditSemester(row)}
            title="Chỉnh sửa"
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Edit2 size={14} />
          </button>
          <button
            onClick={() => setDeleteSemester(row)}
            title="Xóa học kỳ"
            style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )
    }
  ];

  const renderListItem = (item) => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 18px',
        background: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        gap: '16px',
        flexWrap: 'wrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: '#eff6ff',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <Calendar size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.95rem' }}>{item.ten_hoc_ky}</div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Năm học: <strong style={{ color: '#2563eb' }}>{item.nam_hoc}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '0.85rem', color: '#475569' }}>
          {formatYmdVi(item.ngay_bat_dau)} &rarr; {formatYmdVi(item.ngay_ket_thuc)}
        </div>

        {renderStatusBadges(item)}

        <div style={{ display: 'flex', gap: '6px' }}>
          {!item.is_active && (
            <button
              onClick={() => handleSetActive(item)}
              style={{ border: 'none', background: '#ecfdf5', color: '#059669', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontWeight: 600 }}
            >
              <Star size={13} /> Hiện hành
            </button>
          )}
          <button
            onClick={() => setDetailSemester(item)}
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}
          >
            <Eye size={14} /> Chi tiết
          </button>
          <button
            onClick={() => setEditSemester(item)}
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}
          >
            <Edit2 size={14} /> Sửa
          </button>
          <button
            onClick={() => setDeleteSemester(item)}
            style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );

  const renderBoxItem = (item) => (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <CalendarCheck size={22} />
          </div>

          {renderStatusBadges(item)}
        </div>

        <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
          {item.ten_hoc_ky}
        </div>
        <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '12px' }}>
          Năm học: <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.nam_hoc}</span>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#475569' }}>
          {formatYmdVi(item.ngay_bat_dau)} &rarr; {formatYmdVi(item.ngay_ket_thuc)}
        </div>
        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '6px' }}>
          {item.total_courses ?? 0} LHP • {item.total_sessions ?? 0} buổi học
        </div>
      </div>

      <div
        style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid #f1f5f9',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '6px'
        }}
      >
        <button
          onClick={() => setDetailSemester(item)}
          style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Eye size={13} />
        </button>
        <button
          onClick={() => setEditSemester(item)}
          style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Edit2 size={13} />
        </button>
        <button
          onClick={() => setDeleteSemester(item)}
          style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      <DataView
        title="Quản lý Học kỳ & Niên khóa"
        subtitle="Danh mục các học kỳ đào tạo, khung thời gian bắt đầu - kết thúc và thiết lập kỳ học hiện hành"
        data={semesters}
        columns={columns}
        renderListItem={renderListItem}
        renderBoxItem={renderBoxItem}
        loading={loading}
        searchKeys={['ten_hoc_ky', 'nam_hoc']}
        searchPlaceholder="Tìm kiếm học kỳ theo tên, năm học..."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsYearModalOpen(true)}
              className="inline-flex items-center gap-1.5 py-2 px-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1B4498] text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer"
            >
              <CalendarCheck size={15} /> <span>Khởi tạo Năm học mới</span>
            </button>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 py-2 px-3.5 bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <Plus size={16} /> <span>Thêm Học kỳ mới</span>
            </button>
          </div>
        }
      />

      {/* Modal Thêm Học Kỳ */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Thêm Học kỳ đào tạo mới"
      >
        <form onSubmit={handleCreateSemester} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Tên Học kỳ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="vd: Học kỳ 1, Học kỳ Hè"
                value={form.ten_hoc_ky}
                onChange={(e) => setForm({ ...form, ten_hoc_ky: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all text-slate-800 placeholder-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Năm học <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="vd: 2024-2025"
                value={form.nam_hoc}
                onChange={(e) => setForm({ ...form, nam_hoc: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all text-slate-800 placeholder-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Ngày bắt đầu <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.ngay_bat_dau}
                onChange={(e) => setForm({ ...form, ngay_bat_dau: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Ngày kết thúc <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.ngay_ket_thuc}
                onChange={(e) => setForm({ ...form, ngay_ket_thuc: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all text-slate-800"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] cursor-pointer"
              />
              <span>Đặt làm Học kỳ hiện hành duy nhất của hệ thống</span>
            </label>
            <p className="text-[11px] text-slate-500 mt-1 ml-6">
              Nếu bỏ chọn, học kỳ sẽ được lưu ở trạng thái kế hoạch/lưu trữ và không làm thay đổi học kỳ hiện hành đang áp dụng.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] rounded-lg shadow-sm transition-all cursor-pointer"
            >
              Tạo Học kỳ
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Khởi tạo nhanh Năm học mới cho các năm sau */}
      <Modal
        isOpen={isYearModalOpen}
        onClose={() => setIsYearModalOpen(false)}
        title="Khởi tạo nhanh Năm học mới (HK1 + HK2)"
      >
        <form onSubmit={handleGenerateAcademicYear} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Tạo nhanh khung học kỳ chuẩn cho các năm học tiếp theo (phục vụ xếp lịch đa khóa K23, K24, K25, K26...) mà không làm ảnh hưởng đến học kỳ hiện hành.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Chọn Năm học cần khởi tạo <span className="text-red-500">*</span>
            </label>
            <select
              value={yearForm.start_year}
              onChange={(e) => setYearForm({ ...yearForm, start_year: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] font-semibold text-slate-800"
            >
              {[2026, 2027, 2028, 2029, 2030, 2031].map((yr) => (
                <option key={yr} value={yr}>
                  Năm học {yr}-{yr + 1}
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-800">Khung thời gian sẽ được tạo tự động:</div>
            <div>• <strong>Học kỳ 1 ({yearForm.start_year}-{yearForm.start_year + 1})</strong>: 01/09/{yearForm.start_year} → 15/01/{yearForm.start_year + 1}</div>
            <div>• <strong>Học kỳ 2 ({yearForm.start_year}-{yearForm.start_year + 1})</strong>: 01/02/{yearForm.start_year + 1} → 30/06/{yearForm.start_year + 1}</div>
            {yearForm.include_summer && (
              <div>• <strong>Học kỳ Hè ({yearForm.start_year}-{yearForm.start_year + 1})</strong>: 05/07/{yearForm.start_year + 1} → 20/08/{yearForm.start_year + 1}</div>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={yearForm.include_summer}
              onChange={(e) => setYearForm({ ...yearForm, include_summer: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] cursor-pointer"
            />
            <span>Tạo kèm Học kỳ Hè (05/07 – 20/08)</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsYearModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={generatingYear}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#1B4498] hover:bg-[#15367A] rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
            >
              {generatingYear ? 'Đang tạo...' : `Khởi tạo năm học ${yearForm.start_year}-${yearForm.start_year + 1}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* 3 Popups: Details, Edit, Delete */}
      <SemesterDetailModal
        isOpen={Boolean(detailSemester)}
        semester={detailSemester}
        onClose={() => setDetailSemester(null)}
        onEdit={(sem) => setEditSemester(sem)}
      />

      <SemesterEditModal
        isOpen={Boolean(editSemester)}
        semester={editSemester}
        onClose={() => setEditSemester(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Cập nhật học kỳ thành công!' });
          loadSemesters();
        }}
      />

      <SemesterDeleteModal
        isOpen={Boolean(deleteSemester)}
        semester={deleteSemester}
        onClose={() => setDeleteSemester(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Đã xóa học kỳ thành công!' });
          loadSemesters();
        }}
      />
    </div>
  );
}
