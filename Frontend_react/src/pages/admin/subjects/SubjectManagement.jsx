import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../../services/adminService';
import { facultyService } from '../../../services/facultyService';
import DataView from '../../../components/common/DataView';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import SubjectDetailModal from './SubjectDetailModal';
import SubjectEditModal from './SubjectEditModal';
import SubjectDeleteModal from './SubjectDeleteModal';
import {
  BookOpen,
  Plus,
  Building2,
  Award,
  Eye,
  Edit2,
  Trash2
} from 'lucide-react';

export default function SubjectManagement() {
  const [subjects, setSubjects] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [curriculums, setCurriculums] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [selectedFaculty, setSelectedFaculty] = useState('all');
  const [selectedCurriculum, setSelectedCurriculum] = useState('all');
  const [selectedPlanSemester, setSelectedPlanSemester] = useState('all');
  const [selectedPlanType, setSelectedPlanType] = useState('all');

  // Modal thêm môn
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [form, setForm] = useState({
    ma_mon: '',
    ten_mon: '',
    so_tin_chi: '',
    so_buoi_hoc: '',
    khoa_id: ''
  });

  // 3 Popups: Details, Edit, Delete
  const [detailSubject, setDetailSubject] = useState(null);
  const [editSubject, setEditSubject] = useState(null);
  const [deleteSubject, setDeleteSubject] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, fRes, ctdtRes] = await Promise.all([
        adminService.getSubjects(),
        adminService.getFaculties(),
        facultyService.getCurriculums().catch(() => ({ success: false }))
      ]);
      if (sRes.success) setSubjects(sRes.data);
      if (fRes.success) {
        setFaculties(fRes.data);
        if (fRes.data.length > 0 && !form.khoa_id) {
          setForm((prev) => ({ ...prev, khoa_id: fRes.data[0].id }));
        }
      }
      const ctdtPayload = ctdtRes?.data || ctdtRes;
      if (Array.isArray(ctdtPayload?.curriculums)) {
        setCurriculums(ctdtPayload.curriculums);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.createSubject(form);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsCreateModalOpen(false);
        setForm({
          ma_mon: '',
          ten_mon: '',
          so_tin_chi: '',
          so_buoi_hoc: '',
          khoa_id: faculties[0]?.id || ''
        });
        loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const filteredCurriculums = useMemo(() => {
    if (selectedFaculty === 'all') return curriculums;
    return curriculums.filter((c) => String(c.khoa_id) === String(selectedFaculty));
  }, [curriculums, selectedFaculty]);

  const displaySubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (selectedFaculty !== 'all' && String(s.khoa_id) !== String(selectedFaculty)) return false;
      const plans = Array.isArray(s.curriculum_plans) ? s.curriculum_plans : [];
      if (selectedCurriculum === 'unassigned') {
        if (plans.length > 0) return false;
      } else if (selectedCurriculum !== 'all') {
        if (!plans.some((p) => String(p.ctdt_id) === String(selectedCurriculum))) return false;
      }
      if (selectedPlanSemester !== 'all') {
        const matchSem = plans.some(
          (p) =>
            (selectedCurriculum === 'all' || selectedCurriculum === 'unassigned' || String(p.ctdt_id) === String(selectedCurriculum)) &&
            String(p.hoc_ky_goi_y) === String(selectedPlanSemester)
        );
        if (!matchSem) return false;
      }
      if (selectedPlanType !== 'all') {
        const matchType = plans.some(
          (p) =>
            (selectedCurriculum === 'all' || selectedCurriculum === 'unassigned' || String(p.ctdt_id) === String(selectedCurriculum)) &&
            p.loai_hoc_phan === selectedPlanType
        );
        if (!matchType) return false;
      }
      return true;
    });
  }, [subjects, selectedFaculty, selectedCurriculum, selectedPlanSemester, selectedPlanType]);

  const columns = [
    {
      header: 'Mã Môn',
      accessor: 'ma_mon',
      mobile: 'subtitle',
      mobileRender: (row) => <span className="font-mono">{row.ma_mon}</span>,
      render: (row) => (
        <span style={{ fontWeight: 600, color: '#0f172a', fontFamily: 'monospace' }}>
          {row.ma_mon}
        </span>
      )
    },
    {
      header: 'Tên Môn học',
      accessor: 'ten_mon',
      mobile: 'title',
      mobileRender: (row) => row.ten_mon,
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '6px',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <BookOpen size={16} />
          </div>
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.ten_mon}</span>
        </div>
      )
    },
    {
      header: 'Số tín chỉ',
      accessor: 'so_tin_chi',
      mobile: 'meta',
      mobileLabel: 'Tín chỉ / Buổi',
      mobileRender: (row) => `${row.so_tin_chi} TC • ${row.so_buoi_hoc ? `${row.so_buoi_hoc} buổi` : '— buổi'}`,
      render: (row) => (
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '6px',
            background: '#f1f5f9',
            color: '#334155'
          }}
        >
          {row.so_tin_chi} TC
        </span>
      )
    },
    {
      header: 'Số buổi quy định',
      accessor: 'so_buoi_hoc',
      mobile: 'hidden',
      render: (row) => (
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '6px',
            background: row.so_buoi_hoc ? '#eff6ff' : '#f8fafc',
            color: row.so_buoi_hoc ? '#2563eb' : '#94a3b8'
          }}
        >
          {row.so_buoi_hoc ? `${row.so_buoi_hoc} buổi` : '—'}
        </span>
      )
    },
    {
      header: 'Khoa phụ trách',
      accessor: 'ten_khoa',
      mobile: 'meta',
      mobileLabel: 'Khoa',
      render: (row) => (
        <span style={{ color: '#475569', fontSize: '0.85rem' }}>
          {row.ten_khoa || 'Chưa gán'}
        </span>
      )
    },
    {
      header: 'Kế hoạch CTĐT',
      accessor: 'ma_ctdt',
      mobile: 'meta',
      render: (row) => {
        const plans = Array.isArray(row.curriculum_plans) ? row.curriculum_plans : [];
        const activePlan =
          selectedCurriculum !== 'all' && selectedCurriculum !== 'unassigned'
            ? plans.find((p) => String(p.ctdt_id) === String(selectedCurriculum)) || plans[0]
            : plans[0];
        if (!activePlan) {
          return <span className="text-[11px] text-slate-400 italic">Chưa gắn CTĐT</span>;
        }
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1B4498] border border-blue-200 font-mono text-[11px] font-bold">
                {activePlan.ma_ctdt}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                Kỳ {activePlan.hoc_ky_goi_y}
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  activePlan.loai_hoc_phan === 'TuChon'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {activePlan.loai_hoc_phan === 'TuChon'
                  ? `Tự chọn${activePlan.nhom_tu_chon ? ` (N${activePlan.nhom_tu_chon})` : ''}`
                  : 'Bắt buộc'}
              </span>
              {row.khong_tinh_tbc && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                  K.tính TBC
                </span>
              )}
              {Number(row.total_lhp_opened) > 0 && (
                <span className="text-[10px] font-bold text-[#1B4498]">
                  • {row.total_lhp_opened} LHP
                </span>
              )}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Trạng thái',
      mobile: 'badge',
      render: (row) => (
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '9999px',
            background: row.is_active !== false ? '#ecfdf5' : '#fef2f2',
            color: row.is_active !== false ? '#059669' : '#dc2626'
          }}
        >
          {row.is_active !== false ? 'Đang mở' : 'Tạm dừng'}
        </span>
      )
    },
    {
      header: 'Thao tác',
      mobileActions: (row) => [
        { label: 'Xem chi tiết', icon: Eye, onClick: () => setDetailSubject(row), primary: true },
        { label: 'Chỉnh sửa', icon: Edit2, onClick: () => setEditSubject(row) },
        { label: 'Xóa môn học', icon: Trash2, onClick: () => setDeleteSubject(row), tone: 'danger' }
      ],
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            onClick={() => setDetailSubject(row)}
            title="Xem chi tiết"
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Eye size={14} />
          </button>
          <button
            onClick={() => setEditSubject(row)}
            title="Chỉnh sửa"
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Edit2 size={14} />
          </button>
          <button
            onClick={() => setDeleteSubject(row)}
            title="Xóa môn học"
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
          <BookOpen size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.95rem' }}>{item.ten_mon}</div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Mã: <strong style={{ color: '#2563eb' }}>{item.ma_mon}</strong> • Khoa: {item.ten_khoa || 'Chưa gán'}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            padding: '4px 10px',
            borderRadius: '6px',
            background: '#f1f5f9',
            color: '#334155'
          }}
        >
          {item.so_tin_chi} Tín chỉ
        </span>

        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '4px 10px',
            borderRadius: '9999px',
            background: item.is_active !== false ? '#ecfdf5' : '#fef2f2',
            color: item.is_active !== false ? '#059669' : '#dc2626'
          }}
        >
          {item.is_active !== false ? 'Đang mở' : 'Tạm dừng'}
        </span>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => setDetailSubject(item)}
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}
          >
            <Eye size={14} /> Chi tiết
          </button>
          <button
            onClick={() => setEditSubject(item)}
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}
          >
            <Edit2 size={14} /> Sửa
          </button>
          <button
            onClick={() => setDeleteSubject(item)}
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
            <BookOpen size={22} />
          </div>

          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '6px',
              background: '#f1f5f9',
              color: '#334155'
            }}
          >
            {item.so_tin_chi} TC
          </span>
        </div>

        <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
          {item.ten_mon}
        </div>
        <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '12px' }}>
          Mã môn: <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.ma_mon}</span>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#475569' }}>
          <strong style={{ color: '#64748b' }}>Khoa:</strong> {item.ten_khoa || 'Chưa gán'}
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
          onClick={() => setDetailSubject(item)}
          style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Eye size={13} />
        </button>
        <button
          onClick={() => setEditSubject(item)}
          style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Edit2 size={13} />
        </button>
        <button
          onClick={() => setDeleteSubject(item)}
          style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      <DataView
        title="Quản lý Môn học Đào tạo"
        subtitle="Danh mục các môn học, số tín chỉ tích lũy và đơn vị chuyên môn phụ trách"
        data={displaySubjects}
        columns={columns}
        renderListItem={renderListItem}
        renderBoxItem={renderBoxItem}
        loading={loading}
        searchKeys={['ten_mon', 'ma_mon', 'ten_khoa']}
        searchPlaceholder="Tìm kiếm môn học theo tên, mã môn, khoa..."
        activeFilterCount={
          [selectedFaculty, selectedCurriculum, selectedPlanSemester, selectedPlanType].filter(
            (v) => v !== 'all' && v !== ''
          ).length
        }
        actions={
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-2 py-2 px-3.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
          >
            <Plus size={16} /> <span>Thêm Môn học mới</span>
          </button>
        }
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 w-full">
            <select
              value={selectedFaculty}
              onChange={(e) => {
                setSelectedFaculty(e.target.value);
                setSelectedCurriculum('all');
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-base sm:text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer truncate"
            >
              <option value="all">Tất cả các khoa ({subjects.length})</option>
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.ten_khoa}
                </option>
              ))}
            </select>

            <select
              value={selectedCurriculum}
              onChange={(e) => {
                setSelectedCurriculum(e.target.value);
                setSelectedPlanSemester('all');
              }}
              className="w-full h-9 px-3 rounded-lg border border-blue-200 bg-blue-50/60 text-base sm:text-xs font-semibold text-[#1B4498] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer truncate"
            >
              <option value="all">Tất cả Khung CTĐT</option>
              {filteredCurriculums.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ma_ctdt} (Khóa {c.khoa_tuyen_sinh})
                </option>
              ))}
              <option value="unassigned">Môn chưa gắn CTĐT</option>
            </select>

            <select
              value={selectedPlanSemester}
              onChange={(e) => setSelectedPlanSemester(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-base sm:text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer truncate"
            >
              <option value="all">Tất cả Kỳ (CTĐT)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
                <option key={k} value={k}>
                  Kỳ {k} (Năm {Math.ceil(k / 2)})
                </option>
              ))}
            </select>

            <select
              value={selectedPlanType}
              onChange={(e) => setSelectedPlanType(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-base sm:text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer truncate"
            >
              <option value="all">Mọi loại HP</option>
              <option value="BatBuoc">Bắt buộc</option>
              <option value="TuChon">Tự chọn</option>
            </select>
          </div>
        }
      />

      {/* Modal Thêm Môn */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Thêm Môn học mới vào CTĐT"
      >
        <form onSubmit={handleCreateSubject} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Mã Môn học <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: IT302, AI201"
              value={form.ma_mon}
              onChange={(e) => setForm({ ...form, ma_mon: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm font-mono text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Tên Môn học <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: Phát triển ứng dụng Web nâng cao"
              value={form.ten_mon}
              onChange={(e) => setForm({ ...form, ten_mon: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                Số tín chỉ <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="10"
                required
                placeholder="Nhập số tín chỉ"
                value={form.so_tin_chi}
                onChange={(e) => setForm({ ...form, so_tin_chi: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                Số buổi quy định <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="60"
                required
                placeholder="Nhập số buổi học"
                value={form.so_buoi_hoc}
                onChange={(e) => setForm({ ...form, so_buoi_hoc: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Khoa phụ trách <span className="text-rose-500">*</span>
            </label>
            <select
              value={form.khoa_id}
              onChange={(e) => setForm({ ...form, khoa_id: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base sm:text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all cursor-pointer"
            >
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.ten_khoa}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] text-white font-semibold text-sm shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              Tạo Môn học
            </button>
          </div>
        </form>
      </Modal>

      {/* 3 Popups: Details, Edit, Delete */}
      <SubjectDetailModal
        isOpen={Boolean(detailSubject)}
        subject={detailSubject}
        onClose={() => setDetailSubject(null)}
        onEdit={(s) => setEditSubject(s)}
      />

      <SubjectEditModal
        isOpen={Boolean(editSubject)}
        subject={editSubject}
        faculties={faculties}
        onClose={() => setEditSubject(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Cập nhật môn học thành công!' });
          loadData();
        }}
      />

      <SubjectDeleteModal
        isOpen={Boolean(deleteSubject)}
        subject={deleteSubject}
        onClose={() => setDeleteSubject(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Đã xóa môn học thành công!' });
          loadData();
        }}
      />
    </div>
  );
}
