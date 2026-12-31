import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../services/adminService';
import { formatSemesterOptionLabel, findActiveSemester } from '../../utils/semesterUtils';
import {
  X,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Users,
  Sparkles,
  Loader2,
  AlertCircle,
  Check,
  Building2
} from 'lucide-react';

export default function OpenCoursesFromPlanModal({
  isOpen,
  onClose,
  onSuccess,
  classes = [],
  faculties = [],
  semesters = [],
  teachers = [],
  defaultClassId = '',
  defaultPlanSemester = null
}) {
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState(defaultClassId || '');
  const [planLoading, setPlanLoading] = useState(false);
  const [planData, setPlanData] = useState(null);

  const [selectedPlanSem, setSelectedPlanSem] = useState(defaultPlanSemester || 1);
  const [selectedMonIds, setSelectedMonIds] = useState([]);

  // Thông tin Học kỳ thực tế & Giảng viên
  const [hocKyId, setHocKyId] = useState('');
  const [ngayBatDau, setNgayBatDau] = useState('');
  const [ngayKetThuc, setNgayKetThuc] = useState('');
  const [giangVienId, setGiangVienId] = useState('');
  const [phongHoc, setPhongHoc] = useState('');
  const [autoEnrollClass, setAutoEnrollClass] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Khởi tạo giá trị mặc định khi mở modal
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');

    const initClass =
      classes.find((c) => String(c.id) === String(defaultClassId)) ||
      classes.find((c) => c.ctdt_id) ||
      classes[0] ||
      null;

    if (initClass) {
      setSelectedFacultyId(String(initClass.khoa_id || ''));
      setSelectedClassId(String(initClass.id));
    }

    const activeSem = findActiveSemester(semesters) || semesters[0];
    if (activeSem) {
      setHocKyId(String(activeSem.id));
      setNgayBatDau(activeSem.ngay_bat_dau ? String(activeSem.ngay_bat_dau).slice(0, 10) : '');
      setNgayKetThuc(activeSem.ngay_ket_thuc ? String(activeSem.ngay_ket_thuc).slice(0, 10) : '');
    }
  }, [isOpen, defaultClassId, classes, semesters]);

  // Tải kế hoạch CTĐT của lớp được chọn
  useEffect(() => {
    if (!isOpen || !selectedClassId) {
      setPlanData(null);
      return;
    }
    let cancelled = false;
    const loadPlan = async () => {
      setPlanLoading(true);
      setErrorMsg('');
      try {
        const res = await adminService.getClassCurriculumPlan(selectedClassId);
        if (!cancelled && res?.success) {
          const data = res.data;
          setPlanData(data);
          const sems = data?.semestersPlan || [];
          if (sems.length > 0) {
            const preferredSem =
              (defaultPlanSemester && sems.find((s) => Number(s.hoc_ky_goi_y) === Number(defaultPlanSemester))) ||
              sems.find((s) => s.pendingCourses > 0) ||
              sems[0];
            setSelectedPlanSem(preferredSem.hoc_ky_goi_y);
          }
        }
      } catch (err) {
        if (!cancelled) setErrorMsg(err?.message || 'Không thể tải kế hoạch CTĐT của lớp.');
      } finally {
        if (!cancelled) setPlanLoading(false);
      }
    };
    loadPlan();
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedClassId, defaultPlanSemester]);

  const filteredClasses = useMemo(() => {
    if (!selectedFacultyId) return classes;
    return classes.filter((c) => String(c.khoa_id) === String(selectedFacultyId));
  }, [classes, selectedFacultyId]);

  const filteredTeachers = useMemo(() => {
    const classKhoa = planData?.classInfo?.khoa_id || selectedFacultyId;
    if (!classKhoa) return teachers;
    const sameKhoa = teachers.filter((t) => String(t.khoa_id) === String(classKhoa));
    return sameKhoa.length > 0 ? sameKhoa : teachers;
  }, [teachers, planData, selectedFacultyId]);

  const currentSemBucket = useMemo(() => {
    if (!planData?.semestersPlan) return null;
    return planData.semestersPlan.find((s) => Number(s.hoc_ky_goi_y) === Number(selectedPlanSem)) || null;
  }, [planData, selectedPlanSem]);

  // Tự động chọn sẵn các môn Bắt buộc chưa mở khi đổi kỳ kế hoạch
  useEffect(() => {
    if (!currentSemBucket) {
      setSelectedMonIds([]);
      return;
    }
    const defaultIds = currentSemBucket.courses
      .filter((c) => c.plan_status === 'chua_mo' && c.loai_hoc_phan === 'BatBuoc')
      .map((c) => c.mon_hoc_id);
    setSelectedMonIds(defaultIds);
  }, [currentSemBucket]);

  if (!isOpen) return null;

  const toggleMon = (monId) => {
    setSelectedMonIds((prev) => (prev.includes(monId) ? prev.filter((id) => id !== monId) : [...prev, monId]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedClassId || !hocKyId || selectedMonIds.length === 0) {
      setErrorMsg('Vui lòng chọn Lớp sinh hoạt, Học kỳ triển khai và ít nhất 1 môn học cần mở.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await adminService.openCoursesFromPlan({
        class_id: Number(selectedClassId),
        ctdt_id: planData?.curriculum?.id || null,
        hoc_ky_id: Number(hocKyId),
        ngay_bat_dau: ngayBatDau,
        ngay_ket_thuc: ngayKetThuc,
        giang_vien_id: giangVienId ? Number(giangVienId) : null,
        phong_hoc_mac_dinh: phongHoc,
        mon_hoc_ids: selectedMonIds,
        auto_enroll_class: autoEnrollClass
      });
      if (res?.success) {
        onSuccess?.(res.message, res.data);
        onClose();
      } else {
        setErrorMsg(res?.message || 'Không thể mở lớp học phần theo kế hoạch.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Có lỗi xảy ra khi mở lớp học phần theo kế hoạch CTĐT.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4498] text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Mở Lớp học phần theo Kế hoạch Khung CTĐT
              </h2>
              <p className="text-xs text-slate-500">
                Đồng bộ tự động theo Khoa → Lớp sinh hoạt → Khung CTĐT theo Khóa → Kỳ kế hoạch (Kỳ 1–8) &amp; Tự ghi danh sinh viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* BƯỚC 1: CHỌN KHOA & LỚP SINH HOẠT */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">1. Khoa / Viện</label>
                <select
                  value={selectedFacultyId}
                  onChange={(e) => {
                    const nextF = e.target.value;
                    setSelectedFacultyId(nextF);
                    const matchCls = classes.find((c) => !nextF || String(c.khoa_id) === String(nextF));
                    setSelectedClassId(matchCls ? String(matchCls.id) : '');
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium outline-none focus:border-[#1B4498]"
                >
                  <option value="">-- Tất cả các Khoa --</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.ten_khoa}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">2. Lớp sinh hoạt theo Khóa *</label>
                <select
                  required
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#1B4498] outline-none focus:border-[#1B4498]"
                >
                  <option value="">-- Chọn lớp sinh hoạt --</option>
                  {filteredClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ten_lop} ({c.khoa_hoc_label || c.khoa_hoc}) • {c.total_students || 0} SV
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-center bg-white rounded-lg px-3 py-2 border border-blue-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Khung CTĐT tự đồng bộ</span>
                {planLoading ? (
                  <span className="text-xs text-[#1B4498] font-medium flex items-center gap-1 mt-0.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tải...
                  </span>
                ) : planData?.curriculum ? (
                  <div className="mt-0.5">
                    <span className="font-mono font-bold text-[#1B4498] text-xs">{planData.curriculum.ma_ctdt}</span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      Khóa {planData.curriculum.khoa_tuyen_sinh} • {planData.summary?.openedCourses || 0}/{planData.summary?.totalCourses || 0} môn đã mở
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-amber-600 font-semibold mt-0.5">Chưa có khung CTĐT khớp lớp này</span>
                )}
              </div>
            </div>

            {/* BƯỚC 2: CHỌN KỲ KẾ HOẠCH (ĐỢT THEO CTĐT) & THÔNG TIN HỌC KỲ TRIỂN KHAI */}
            {planData?.curriculum && (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">3. Chọn Kỳ kế hoạch (Đợt đào tạo trong Khung CTĐT):</div>
                  <div className="flex items-center gap-2 overflow-x-auto flex-nowrap pb-1">
                    {planData.semestersPlan.map((sem) => (
                      <button
                        key={sem.hoc_ky_goi_y}
                        type="button"
                        onClick={() => setSelectedPlanSem(sem.hoc_ky_goi_y)}
                        className={`shrink-0 min-h-[44px] md:min-h-0 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                          Number(selectedPlanSem) === Number(sem.hoc_ky_goi_y)
                            ? 'bg-[#1B4498] text-white border-[#1B4498] shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span>Kỳ {sem.hoc_ky_goi_y} (Năm {sem.nam_thu})</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                            Number(selectedPlanSem) === Number(sem.hoc_ky_goi_y)
                              ? 'bg-white/20 text-white'
                              : sem.pendingCourses > 0
                                ? 'bg-blue-50 text-[#1B4498]'
                                : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {sem.openedCourses}/{sem.totalCourses}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cấu hình Học kỳ thực tế + Thời gian + Giảng viên */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 text-xs">
                  <div className="lg:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">4. Học kỳ năm học triển khai *</label>
                    <select
                      required
                      value={hocKyId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setHocKyId(nextId);
                        const sObj = semesters.find((s) => String(s.id) === String(nextId));
                        if (sObj) {
                          setNgayBatDau(sObj.ngay_bat_dau ? String(sObj.ngay_bat_dau).slice(0, 10) : '');
                          setNgayKetThuc(sObj.ngay_ket_thuc ? String(sObj.ngay_ket_thuc).slice(0, 10) : '');
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold outline-none focus:border-[#1B4498]"
                    >
                      <option value="">-- Chọn học kỳ --</option>
                      {semesters.map((h) => (
                        <option key={h.id} value={h.id}>
                          {formatSemesterOptionLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ngày bắt đầu *</label>
                    <input
                      type="date"
                      required
                      value={ngayBatDau}
                      onChange={(e) => setNgayBatDau(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-[#1B4498]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ngày kết thúc *</label>
                    <input
                      type="date"
                      required
                      value={ngayKetThuc}
                      onChange={(e) => setNgayKetThuc(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-[#1B4498]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Giảng viên mặc định</label>
                    <select
                      value={giangVienId}
                      onChange={(e) => setGiangVienId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-[#1B4498]"
                    >
                      <option value="">-- Phân công sau --</option>
                      {filteredTeachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.ho_ten}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Thanh chọn nhanh + Tự động ghi danh */}
                {currentSemBucket && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedMonIds(
                              currentSemBucket.courses
                                .filter((c) => c.plan_status === 'chua_mo' && c.loai_hoc_phan === 'BatBuoc')
                                .map((c) => c.mon_hoc_id)
                            )
                          }
                          className="min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] font-bold cursor-pointer"
                        >
                          Chọn môn Bắt buộc chưa mở
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedMonIds(
                              currentSemBucket.courses.filter((c) => c.plan_status === 'chua_mo').map((c) => c.mon_hoc_id)
                            )
                          }
                          className="min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                        >
                          Chọn tất cả chưa mở
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedMonIds([])}
                          className="min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-500 font-medium cursor-pointer"
                        >
                          Bỏ chọn
                        </button>
                      </div>

                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoEnrollClass}
                          onChange={(e) => setAutoEnrollClass(e.target.checked)}
                          className="accent-[#1B4498] rounded"
                        />
                        <span>
                          Tự động ghi danh toàn bộ <strong>{planData.classInfo?.total_students || 0} SV</strong> lớp {planData.classInfo?.ten_lop}
                        </span>
                      </label>
                    </div>

                    {/* Mobile: danh sách thẻ môn thuộc Kỳ kế hoạch (chạm cả thẻ để chọn) */}
                    <div className="md:hidden flex flex-col gap-3">
                      {currentSemBucket.courses.map((c) => {
                        const checked = selectedMonIds.includes(c.mon_hoc_id);
                        const alreadyOpened = c.plan_status !== 'chua_mo';
                        return (
                          <article
                            key={c.ctdt_hoc_phan_id}
                            onClick={() => toggleMon(c.mon_hoc_id)}
                            className={`m-card rounded-xl border p-4 cursor-pointer transition-colors ${
                              checked ? 'bg-blue-50/50 border-[#1B4498]/40' : 'bg-white border-slate-200'
                            }`}
                          >
                            <header className="flex items-start gap-3">
                              <span className="w-11 h-11 -ml-2 -mt-2 flex items-center justify-center shrink-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {}}
                                  aria-label={`Chọn ${c.ten_mon}`}
                                  className="w-5 h-5 accent-[#1B4498]"
                                />
                              </span>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">{c.ten_mon}</div>
                                <div className="text-[13px] text-slate-500 font-mono font-semibold">{c.ma_mon}</div>
                              </div>
                              <div className="shrink-0">
                                {c.loai_hoc_phan === 'BatBuoc' ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px] whitespace-nowrap">
                                    Bắt buộc
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[11px] whitespace-nowrap">
                                    Tự chọn{c.nhom_tu_chon ? ` (N${c.nhom_tu_chon})` : ''}
                                  </span>
                                )}
                              </div>
                            </header>
                            <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                              <dt className="text-slate-500 leading-5">TC / Tiết</dt>
                              <dd className="text-slate-800 leading-5">
                                <span className="font-bold">{c.so_tin_chi} TC</span> · {c.so_tiet} tiết
                              </dd>
                              <dt className="text-slate-500 leading-5">Tình trạng</dt>
                              <dd className="text-slate-800 min-w-0 leading-5">
                                {c.plan_status === 'da_hoan_thanh' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3" /> Đã hoàn thành
                                  </span>
                                ) : alreadyOpened ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                                    <Clock className="w-3 h-3" /> Đã mở ({c.linked_lhps[0]?.ma_lhp})
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">
                                    Chưa mở LHP
                                  </span>
                                )}
                              </dd>
                              {c.dieu_kien_tien_quyet && (
                                <>
                                  <dt className="text-slate-500 leading-5">Tiên quyết</dt>
                                  <dd className="text-slate-800 min-w-0 break-words leading-5">{c.dieu_kien_tien_quyet}</dd>
                                </>
                              )}
                            </dl>
                          </article>
                        );
                      })}
                    </div>

                    {/* Bảng danh sách môn thuộc Kỳ kế hoạch */}
                    <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                      <div className="overflow-x-auto max-h-[34vh]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 bg-slate-100 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                            <tr>
                              <th className="py-2.5 px-3 w-10 text-center">Chọn</th>
                              <th className="py-2.5 px-3 w-28">Mã HP</th>
                              <th className="py-2.5 px-3">Tên học phần</th>
                              <th className="py-2.5 px-2 text-center w-16">TC / Tiết</th>
                              <th className="py-2.5 px-2 text-center w-24">Loại HP</th>
                              <th className="py-2.5 px-3 text-center w-36">Tình trạng mở LHP</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {currentSemBucket.courses.map((c) => {
                              const checked = selectedMonIds.includes(c.mon_hoc_id);
                              const alreadyOpened = c.plan_status !== 'chua_mo';
                              return (
                                <tr
                                  key={c.ctdt_hoc_phan_id}
                                  onClick={() => toggleMon(c.mon_hoc_id)}
                                  className={`cursor-pointer transition-colors ${
                                    checked ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <td className="py-2 px-3 text-center">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {}}
                                      className="accent-[#1B4498]"
                                    />
                                  </td>
                                  <td className="py-2 px-3 font-mono font-bold text-[#1B4498] whitespace-nowrap">
                                    {c.ma_mon}
                                  </td>
                                  <td className="py-2 px-3">
                                    <div className="font-semibold text-slate-900">{c.ten_mon}</div>
                                    {c.dieu_kien_tien_quyet && (
                                      <div className="text-[10px] text-slate-400">{c.dieu_kien_tien_quyet}</div>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 text-center whitespace-nowrap">
                                    <span className="font-bold text-slate-800">{c.so_tin_chi} TC</span>
                                    <span className="block text-[10px] text-slate-400">{c.so_tiet} tiết</span>
                                  </td>
                                  <td className="py-2 px-2 text-center whitespace-nowrap">
                                    {c.loai_hoc_phan === 'BatBuoc' ? (
                                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                                        Bắt buộc
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[10px]">
                                        Tự chọn{c.nhom_tu_chon ? ` (N${c.nhom_tu_chon})` : ''}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-center whitespace-nowrap">
                                    {c.plan_status === 'da_hoan_thanh' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" /> Đã hoàn thành
                                      </span>
                                    ) : alreadyOpened ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                                        <Clock className="w-3 h-3" /> Đã mở ({c.linked_lhps[0]?.ma_lhp})
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500">
                                        Chưa mở LHP
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* FOOTER */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-500">
              Đã chọn <strong className="text-[#1B4498]">{selectedMonIds.length} học phần</strong> để mở lớp học phần trong đợt này.
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[44px] md:min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={submitting || selectedMonIds.length === 0 || !planData?.curriculum}
                className="flex-1 sm:flex-none justify-center inline-flex items-center gap-2 px-5 py-2 min-h-[44px] md:min-h-[40px] rounded-xl bg-[#1B4498] hover:bg-[#153578] disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span className="sm:hidden">Mở {selectedMonIds.length} lớp học phần</span>
                <span className="hidden sm:inline">Mở {selectedMonIds.length} Lớp học phần theo kế hoạch</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
