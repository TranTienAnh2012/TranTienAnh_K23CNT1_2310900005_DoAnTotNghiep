import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../../services/adminService';
import toast from '../../../utils/notify';
import OpenCoursesFromPlanModal from '../../../components/curriculum/OpenCoursesFromPlanModal';
import {
  X,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Loader2,
  Users,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

// Cấu hình thẻ học phần trên điện thoại (< 768px)
const PlanStatusBadge = ({ status }) =>
  status === 'da_hoan_thanh' ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
      <CheckCircle2 className="w-3 h-3" /> Hoàn thành
    </span>
  ) : status === 'dang_mo' ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200 whitespace-nowrap">
      <Clock className="w-3 h-3" /> Đang mở LHP
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 whitespace-nowrap">
      Chưa mở
    </span>
  );

const mobileCourseColumns = [
  {
    header: 'Tên học phần',
    accessor: 'ten_mon',
    mobile: 'title',
    render: (c) => (
      <>
        {c.ten_mon}
        {c.khong_tinh_tbc && (
          <span className="ml-1.5 align-middle text-[11px] font-medium px-1.5 rounded bg-slate-100 text-slate-500">K.tính TBC</span>
        )}
      </>
    )
  },
  { header: 'Mã HP', accessor: 'ma_mon', mobile: 'subtitle', render: (c) => <span className="font-mono">{c.ma_mon}</span> },
  { header: 'Trạng thái', accessor: 'plan_status', mobile: 'badge', render: (c) => <PlanStatusBadge status={c.plan_status} /> },
  { header: 'Tín chỉ', accessor: 'so_tin_chi', mobile: 'meta', render: (c) => <span className="font-semibold">{c.so_tin_chi}</span> },
  {
    header: 'Loại',
    accessor: 'loai_hoc_phan',
    mobile: 'meta',
    render: (c) => (c.loai_hoc_phan === 'BatBuoc' ? 'Bắt buộc' : `Tự chọn${c.nhom_tu_chon ? ` (N${c.nhom_tu_chon})` : ''}`)
  },
  {
    header: 'LHP đã mở',
    accessor: 'linked_lhps',
    mobile: 'meta',
    render: (c) =>
      c.linked_lhps.length > 0 ? (
        <div className="space-y-1">
          {c.linked_lhps.map((l) => (
            <div key={l.id}>
              <span className="font-mono font-bold text-[#1B4498]">{l.ma_lhp}</span>
              <span className="text-slate-500">
                {' '}• {l.ten_hoc_ky} ({l.nam_hoc}){l.ten_giang_vien ? ` • GV: ${l.ten_giang_vien}` : ''} • {l.class_enrolled_count} SV lớp
              </span>
            </div>
          ))}
        </div>
      ) : (
        <span className="text-slate-400 italic">Chưa triển khai</span>
      )
  }
];

export default function ClassCurriculumPlanModal({
  isOpen,
  onClose,
  classData,
  allClasses = [],
  faculties = [],
  onPlanUpdated
}) {
  const [loading, setLoading] = useState(false);
  const [planData, setPlanData] = useState(null);
  const [selectedSem, setSelectedSem] = useState('ALL');
  const [errorMsg, setErrorMsg] = useState('');

  // Dữ liệu phụ trợ để mở thẳng Modal Mở LHP từ kế hoạch
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [openBatchSem, setOpenBatchSem] = useState(null); // number | null

  const loadPlan = async () => {
    if (!classData?.id) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [planRes, semRes, tRes] = await Promise.all([
        adminService.getClassCurriculumPlan(classData.id),
        adminService.getSemesters().catch(() => ({ success: false, data: [] })),
        adminService.getTeachers().catch(() => ({ success: false, data: [] }))
      ]);
      if (planRes?.success) setPlanData(planRes.data);
      if (semRes?.success) setSemesters(semRes.data || []);
      if (tRes?.success) setTeachers(tRes.data || []);
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể tải kế hoạch đào tạo của lớp.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && classData?.id) {
      setSelectedSem('ALL');
      loadPlan();
    }
  }, [isOpen, classData]);

  const visibleSemesters = useMemo(() => {
    if (!planData?.semestersPlan) return [];
    if (selectedSem === 'ALL') return planData.semestersPlan;
    return planData.semestersPlan.filter((s) => String(s.hoc_ky_goi_y) === String(selectedSem));
  }, [planData, selectedSem]);

  if (!isOpen || !classData) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* HEADER */}
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-blue-50 text-[#1B4498] border border-blue-200 font-mono text-xs font-bold">
                  {classData.ten_lop}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {classData.khoa_hoc_label || classData.khoa_hoc} • {classData.ten_khoa}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                Kế hoạch Đào tạo theo Khung CTĐT {planData?.curriculum ? `(${planData.curriculum.ma_ctdt})` : ''}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {planData?.curriculum && (
                <button
                  type="button"
                  onClick={() => setOpenBatchSem(selectedSem === 'ALL' ? 1 : Number(selectedSem))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Mở LHP theo Kế hoạch</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* BODY */}
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
            {loading ? (
              <div className="py-16 flex flex-col items-center gap-3 text-slate-500 text-sm">
                <Loader2 className="w-8 h-8 text-[#1B4498] animate-spin" />
                <span>Đang đồng bộ kế hoạch đào tạo của lớp {classData.ten_lop}...</span>
              </div>
            ) : errorMsg ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
            ) : !planData?.curriculum ? (
              <div className="py-12 text-center space-y-2">
                <BookOpenCheck className="w-12 h-12 text-slate-300 mx-auto" />
                <div className="font-bold text-slate-700">Chưa có Khung CTĐT nào khớp với Khoa &amp; Khóa của lớp {classData.ten_lop}</div>
                <p className="text-xs text-slate-500">
                  Vui lòng vào mục <strong>Chương trình đào tạo (CTĐT)</strong> để ban hành hoặc nhập từ file cho khóa này.
                </p>
              </div>
            ) : (
              <>
                {/* 4 Ô Tổng quan tiến độ mở lớp theo CTĐT */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500">Tổng môn trong Khung CTĐT</div>
                    <div className="text-lg font-black text-slate-900 mt-0.5">
                      {planData.summary.totalCourses}{' '}
                      <span className="text-xs font-medium text-slate-400">({planData.summary.mandatoryCourses} bắt buộc)</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
                    <div className="text-[11px] font-semibold text-[#1B4498]">Đã mở Lớp học phần</div>
                    <div className="text-lg font-black text-[#1B4498] mt-0.5">{planData.summary.openedCourses} môn</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[11px] font-semibold text-emerald-700">Đã hoàn thành / Chốt điểm</div>
                    <div className="text-lg font-black text-emerald-700 mt-0.5">{planData.summary.completedCourses} môn</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                    <div className="text-[11px] font-semibold text-amber-700">Chưa mở LHP</div>
                    <div className="text-lg font-black text-amber-700 mt-0.5">{planData.summary.pendingCourses} môn</div>
                  </div>
                </div>

                {/* Bộ lọc theo Kỳ kế hoạch */}
                <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSem('ALL')}
                    className={`shrink-0 px-3 h-11 md:h-auto md:py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                      selectedSem === 'ALL'
                        ? 'bg-[#1B4498] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Tất cả các kỳ ({planData.semestersPlan.length})
                  </button>
                  {planData.semestersPlan.map((s) => (
                    <button
                      key={s.hoc_ky_goi_y}
                      type="button"
                      onClick={() => setSelectedSem(s.hoc_ky_goi_y)}
                      className={`shrink-0 px-3 h-11 md:h-auto md:py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                        String(selectedSem) === String(s.hoc_ky_goi_y)
                          ? 'bg-[#1B4498] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Kỳ {s.hoc_ky_goi_y} ({s.openedCourses}/{s.totalCourses})
                    </button>
                  ))}
                </div>

                {/* Danh sách từng Kỳ */}
                <div className="space-y-4">
                  {visibleSemesters.map((sem) => (
                    <div key={sem.hoc_ky_goi_y} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900">
                            Kỳ {sem.hoc_ky_goi_y} (Năm {sem.nam_thu})
                          </span>
                          <span className="text-slate-500">
                            • {sem.totalCourses} môn ({sem.mandatoryCourses} bắt buộc) • Đã mở {sem.openedCourses} • Chưa mở {sem.pendingCourses}
                          </span>
                        </div>
                        {sem.pendingCourses > 0 && (
                          <button
                            type="button"
                            onClick={() => setOpenBatchSem(sem.hoc_ky_goi_y)}
                            className="inline-flex items-center gap-1 px-3 md:px-2.5 h-11 md:h-auto md:py-1 rounded-xl md:rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] font-bold text-sm md:text-[11px] cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" /> Mở LHP Kỳ {sem.hoc_ky_goi_y}
                          </button>
                        )}
                      </div>

                      <div className="md:hidden p-3 bg-slate-50/40">
                        <MobileCardList columns={mobileCourseColumns} data={sem.courses} keyField="ctdt_hoc_phan_id" />
                      </div>

                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-white border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                            <tr>
                              <th className="py-2 px-3 w-28">Mã HP</th>
                              <th className="py-2 px-3">Tên học phần</th>
                              <th className="py-2 px-2 text-center w-14">TC</th>
                              <th className="py-2 px-2 text-center w-24">Loại</th>
                              <th className="py-2 px-3">Lớp học phần đã mở &amp; Học kỳ</th>
                              <th className="py-2 px-3 text-center w-32">Trạng thái</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sem.courses.map((c) => (
                              <tr key={c.ctdt_hoc_phan_id} className="hover:bg-slate-50/70">
                                <td className="py-2 px-3 font-mono font-bold text-[#1B4498] whitespace-nowrap">{c.ma_mon}</td>
                                <td className="py-2 px-3 font-medium text-slate-900">
                                  {c.ten_mon}
                                  {c.khong_tinh_tbc && (
                                    <span className="ml-1.5 text-[10px] px-1.5 rounded bg-slate-100 text-slate-500">K.tính TBC</span>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-center font-bold text-slate-700">{c.so_tin_chi}</td>
                                <td className="py-2 px-2 text-center whitespace-nowrap">
                                  {c.loai_hoc_phan === 'BatBuoc' ? (
                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">Bắt buộc</span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                      Tự chọn{c.nhom_tu_chon ? ` (N${c.nhom_tu_chon})` : ''}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-[11px] text-slate-600">
                                  {c.linked_lhps.length > 0 ? (
                                    <div className="space-y-0.5">
                                      {c.linked_lhps.map((l) => (
                                        <div key={l.id} className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-mono font-bold text-[#1B4498]">{l.ma_lhp}</span>
                                          <span className="text-slate-400">•</span>
                                          <span>{l.ten_hoc_ky} ({l.nam_hoc})</span>
                                          {l.ten_giang_vien && <span className="text-slate-400">• GV: {l.ten_giang_vien}</span>}
                                          <span className="text-slate-500 font-semibold">({l.class_enrolled_count} SV lớp)</span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 italic">Chưa triển khai lớp học phần</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-center whitespace-nowrap">
                                  {c.plan_status === 'da_hoan_thanh' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3" /> Hoàn thành
                                    </span>
                                  ) : c.plan_status === 'dang_mo' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                                      <Clock className="w-3 h-3" /> Đang mở LHP
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500">
                                      Chưa mở
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>

      {/* Modal Mở LHP hàng loạt theo kỳ kế hoạch CTĐT */}
      <OpenCoursesFromPlanModal
        isOpen={openBatchSem !== null}
        onClose={() => setOpenBatchSem(null)}
        classes={allClasses.length > 0 ? allClasses : [classData]}
        faculties={faculties}
        semesters={semesters}
        teachers={teachers}
        defaultClassId={classData.id}
        defaultPlanSemester={openBatchSem || 1}
        onSuccess={async (msg) => {
          toast.auto(msg);
          await loadPlan();
          onPlanUpdated?.();
        }}
      />
    </>
  );
}
