import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminService } from '../../../services/adminService';
import {
  getTodayLocalYmd,
  formatSemesterOptionLabel,
  findActiveSemester,
  parseCohortMeta
} from '../../../utils/semesterUtils';
import DataView from '../../../components/common/DataView';
import { MobileCardList } from '../../../components/common/MobileRecordCard';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import CourseDetailModal from './CourseDetailModal';
import CourseEditModal from './CourseEditModal';
import CourseDeleteModal from './CourseDeleteModal';
import OpenCoursesFromPlanModal from '../../../components/curriculum/OpenCoursesFromPlanModal';
import {
  Plus,
  Sparkles,
  Calendar,
  Clock,
  MapPin,
  Eye,
  Lock,
  Unlock,
  BookOpen,
  Edit2,
  Trash2,
  CalendarCheck,
  Users,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Building2,
  Filter
} from 'lucide-react';

export default function CourseManagement() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  const [notice, setNotice] = useState(null);

  // Selected course for sessions / students view
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [activeTab, setActiveTab] = useState('sessions'); // 'sessions' | 'students'
  const [sessions, setSessions] = useState([]);
  const [enrolledStudents, setEnrolledStudents] = useState([]);
  const [allStudents, setAllStudents] = useState([]);

  // Modals
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [classes, setClasses] = useState([]);
  const [enrollMode, setEnrollMode] = useState('by_class'); // 'by_class' | 'individual'
  const [enrollFacultyId, setEnrollFacultyId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [enrollStudentId, setEnrollStudentId] = useState('');

  // Filters for DataView
  const [filterFaculty, setFilterFaculty] = useState('all');
  const [filterCohort, setFilterCohort] = useState('all');
  const [filterClass, setFilterClass] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterPlanSemester, setFilterPlanSemester] = useState('all');

  // Filter môn học theo Khoa trong Modal mở LHP mới
  const [subjectFilterKhoaId, setSubjectFilterKhoaId] = useState('');

  // 3 Popups: Details, Edit, Delete
  const [detailCourse, setDetailCourse] = useState(null);
  const [editCourse, setEditCourse] = useState(null);
  const [deleteCourse, setDeleteCourse] = useState(null);

  // Forms
  const [courseForm, setCourseForm] = useState({
    ma_lhp: '',
    ten_lhp: '',
    mon_hoc_id: '',
    hoc_ky_id: '',
    ngay_bat_dau: '',
    ngay_ket_thuc: '',
    teacher_khoa_id: '', // Khoa để lọc giảng viên phụ trách
    giang_vien_id: '',
    phong_hoc_mac_dinh: '',
    enable_auto_enroll: false,
    khoa_id: '',
    lop_id: ''
  });

  const [sessionForm, setSessionForm] = useState({
    ngay_hoc: getTodayLocalYmd(),
    ca_hoc: '',
    phong_hoc: '',
    ghi_chu: ''
  });

  const loadData = async () => {
    try {
      const [cRes, sRes, semRes, tRes, stRes, clRes, fRes, khRes] = await Promise.all([
        adminService.getCourses(),
        adminService.getSubjects(),
        adminService.getSemesters(),
        adminService.getTeachers(),
        adminService.getStudents(),
        adminService.getClasses(),
        adminService.getFaculties(),
        adminService.getCohorts().catch(() => ({ success: false, data: [] }))
      ]);
      if (cRes.success) setCourses(cRes.data);
      if (fRes && fRes.success) setFaculties(fRes.data);
      if (khRes && khRes.success) setCohorts(khRes.data || []);
      if (sRes.success) {
        setSubjects(sRes.data);
        if (sRes.data.length > 0 && !courseForm.mon_hoc_id) {
          setCourseForm((p) => ({ ...p, mon_hoc_id: sRes.data[0].id }));
        }
      }
      if (semRes.success) {
        setSemesters(semRes.data);
        if (semRes.data.length > 0 && !courseForm.hoc_ky_id) {
          const activeSem = findActiveSemester(semRes.data) || semRes.data[0];
          const semStart = activeSem?.ngay_bat_dau ? String(activeSem.ngay_bat_dau).slice(0, 10) : '';
          const semEnd = activeSem?.ngay_ket_thuc ? String(activeSem.ngay_ket_thuc).slice(0, 10) : '';
          setCourseForm((p) => ({
            ...p,
            hoc_ky_id: activeSem?.id || semRes.data[0].id,
            ngay_bat_dau: p.ngay_bat_dau || semStart,
            ngay_ket_thuc: p.ngay_ket_thuc || semEnd
          }));
        }
      }
      if (tRes.success) {
        setTeachers(tRes.data);
        if (tRes.data.length > 0 && !courseForm.giang_vien_id) {
          setCourseForm((p) => ({ ...p, giang_vien_id: tRes.data[0].id }));
        }
      }
      if (stRes.success) {
        setAllStudents(stRes.data);
        if (stRes.data.length > 0 && !enrollStudentId) {
          setEnrollStudentId(stRes.data[0].id);
        }
      }
      if (clRes.success) {
        setClasses(clRes.data);
        if (clRes.data.length > 0) {
          setSelectedClassId((prev) => prev || clRes.data[0].id);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const availableCohorts = React.useMemo(() => {
    const map = new Map();
    cohorts.forEach((co) => {
      map.set(co.nien_khoa, { value: co.nien_khoa, label: co.label });
    });
    classes.forEach((c) => {
      if (!c.khoa_hoc || map.has(c.khoa_hoc)) return;
      const meta = parseCohortMeta(c.khoa_hoc);
      map.set(c.khoa_hoc, { value: c.khoa_hoc, label: meta.label });
    });
    return Array.from(map.values()).sort((a, b) => String(b.value).localeCompare(String(a.value)));
  }, [cohorts, classes]);

  // Lọc danh sách Lớp sinh hoạt hiển thị trong dropdown lọc theo Khoa & Khóa đang chọn
  const filteredClassesForFilter = React.useMemo(() => {
    let result = classes;
    if (filterFaculty !== 'all') {
      result = result.filter((c) => String(c.khoa_id) === String(filterFaculty));
    }
    if (filterCohort !== 'all') {
      result = result.filter((c) => String(c.khoa_hoc || '') === String(filterCohort));
    }
    return result;
  }, [classes, filterFaculty, filterCohort]);

  // Lọc danh sách Lớp học phần theo Học kỳ, Khoa, Khóa học và Lớp sinh hoạt
  const filteredCourses = React.useMemo(() => {
    return courses.filter((c) => {
      if (filterSemester !== 'all' && String(c.hoc_ky_id) !== String(filterSemester)) return false;
      if (filterFaculty !== 'all' && String(c.khoa_id) !== String(filterFaculty)) return false;
      if (filterCohort !== 'all') {
        const cCohorts = c.enrolled_cohorts ? String(c.enrolled_cohorts).split(',') : [];
        if (!cCohorts.includes(String(filterCohort))) return false;
      }
      if (filterClass !== 'all') {
        const classIdStr = String(filterClass);
        const enrolledIds = c.enrolled_class_ids ? String(c.enrolled_class_ids).split(',') : [];
        if (!enrolledIds.includes(classIdStr) && String(c.lop_id) !== classIdStr) return false;
      }
      if (filterPlanSemester !== 'all') {
        const plans = Array.isArray(c.ctdt_plans) ? c.ctdt_plans : [];
        const matchPlanSem = plans.some((p) => String(p.hoc_ky_goi_y) === String(filterPlanSemester)) ||
          String(c.ctdt_hoc_ky_goi_y || '') === String(filterPlanSemester);
        if (!matchPlanSem) return false;
      }
      return true;
    });
  }, [courses, filterSemester, filterFaculty, filterCohort, filterClass, filterPlanSemester]);

  // Lọc danh sách Môn học trong Modal Mở Lớp học phần mới theo Khoa
  const availableSubjectsInModal = React.useMemo(() => {
    if (!subjectFilterKhoaId) return subjects;
    return subjects.filter((s) => String(s.khoa_id) === String(subjectFilterKhoaId));
  }, [subjects, subjectFilterKhoaId]);

  const handleSelectCourse = async (course) => {
    setSelectedCourse(course);
    try {
      const [sessRes, stuRes] = await Promise.all([
        adminService.getSessions(course.id),
        adminService.getCourseStudents(course.id)
      ]);
      if (sessRes.success) setSessions(sessRes.data);
      if (stuRes.success) setEnrolledStudents(stuRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleEnrollStudent = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      let payload = {};
      if (enrollMode === 'by_class') {
        if (!selectedClassId) {
          setNotice({ type: 'error', message: 'Vui lòng chọn lớp sinh hoạt cần ghi danh!' });
          return;
        }
        payload = { lop_id: selectedClassId };
      } else {
        if (!enrollStudentId) {
          setNotice({ type: 'error', message: 'Vui lòng chọn sinh viên cần ghi danh!' });
          return;
        }
        payload = { sinh_vien_id: enrollStudentId };
      }

      const res = await adminService.enrollStudentToCourse(selectedCourse.id, payload);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsEnrollModalOpen(false);
        handleSelectCourse(selectedCourse);
        loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleRemoveStudent = async (studentId) => {
    if (!window.confirm('Bạn có chắc muốn rút sinh viên này khỏi lớp học phần?')) return;
    try {
      const res = await adminService.removeStudentFromCourse(selectedCourse.id, studentId);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        handleSelectCourse(selectedCourse);
        loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleToggleEligibility = async (studentId, currentEligibility) => {
    const newStatus = currentEligibility === 'cam_thi' ? 'du_dieu_kien' : 'cam_thi';
    try {
      const res = await adminService.toggleCourseStudentEligibility(selectedCourse.id, studentId, {
        dieu_kien_du_thi: newStatus,
        ghi_chu: newStatus === 'cam_thi' ? 'Đã bị cấm thi theo quy chế' : 'Đủ điều kiện dự thi'
      });
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        handleSelectCourse(selectedCourse);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ma_lhp: courseForm.ma_lhp,
        ten_lhp: courseForm.ten_lhp,
        mon_hoc_id: courseForm.mon_hoc_id,
        hoc_ky_id: courseForm.hoc_ky_id,
        ngay_bat_dau: courseForm.ngay_bat_dau || null,
        ngay_ket_thuc: courseForm.ngay_ket_thuc || null,
        giang_vien_id: courseForm.giang_vien_id,
        phong_hoc_mac_dinh: courseForm.phong_hoc_mac_dinh,
        lop_id: courseForm.enable_auto_enroll && courseForm.lop_id ? courseForm.lop_id : null
      };

      const res = await adminService.createCourse(payload);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsCourseModalOpen(false);
        setCourseForm((p) => ({
          ...p,
          ma_lhp: '',
          ten_lhp: '',
          teacher_khoa_id: '',
          giang_vien_id: '',
          phong_hoc_mac_dinh: '',
          enable_auto_enroll: false,
          khoa_id: '',
          lop_id: ''
        }));
        loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      const res = await adminService.createSession({
        ...sessionForm,
        lop_hoc_phan_id: selectedCourse.id
      });
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsSessionModalOpen(false);
        handleSelectCourse(selectedCourse);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleToggleSessionActive = async (sessionId) => {
    try {
      const res = await adminService.toggleSessionActive(sessionId);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        handleSelectCourse(selectedCourse);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const columns = [
    {
      header: 'Mã LHP',
      accessor: 'ma_lhp',
      mobile: 'subtitle',
      mobileRender: (row) => <span className="font-mono">{row.ma_lhp}</span>,
      render: (row) => (
        <span style={{ fontWeight: 600, color: '#0f172a', fontFamily: 'monospace' }}>
          {row.ma_lhp}
        </span>
      )
    },
    {
      header: 'Tên Lớp học phần',
      accessor: 'ten_lhp',
      mobile: 'title',
      mobileRender: (row) => row.ten_lhp,
      render: (row) => (
        <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.ten_lhp}</span>
      )
    },
    {
      header: 'Môn học & Kế hoạch CTĐT',
      accessor: 'ten_mon',
      mobile: 'meta',
      mobileLabel: 'Môn học',
      render: (row) => (
        <div className="space-y-1">
          <div className="font-medium text-slate-700">{row.ten_mon}</div>
          {row.ctdt_ma && (
            <div className="flex items-center gap-1 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1B4498] border border-blue-200 font-mono text-[10px] font-bold">
                {row.ctdt_ma}
              </span>
              {row.ctdt_hoc_ky_goi_y && (
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                  Kỳ {row.ctdt_hoc_ky_goi_y} CTĐT
                </span>
              )}
            </div>
          )}
        </div>
      )
    },
    {
      header: 'Học kỳ & Thời gian học',
      accessor: 'ten_hoc_ky',
      mobile: 'meta',
      mobileLabel: 'Học kỳ',
      render: (row) => {
        const statusStyles = {
          completed_graded: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          ended_pending_grade: 'bg-amber-50 text-amber-700 border-amber-200',
          upcoming: 'bg-slate-100 text-slate-600 border-slate-200',
          ongoing: 'bg-blue-50 text-[#1B4498] border-blue-200'
        };
        const badgeCls = statusStyles[row.course_completion_status] || statusStyles.ongoing;
        return (
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-700">
              {row.ten_hoc_ky} {row.nam_hoc ? `(${row.nam_hoc})` : ''}
            </div>
            <div className="text-[11px] font-mono text-slate-500">
              {row.thoi_gian_label || 'Chưa đặt ngày'}
            </div>
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}`}>
              {row.course_completion_label || 'Đang học'}
            </span>
          </div>
        );
      }
    },
    {
      header: 'Giảng viên',
      accessor: 'ten_giang_vien',
      mobile: 'meta',
      render: (row) => (
        <span style={{ color: '#334155', fontSize: '0.85rem' }}>
          {row.ten_giang_vien || 'Chưa phân công'}
        </span>
      )
    },
    {
      header: 'Số buổi học',
      mobile: 'meta',
      mobileLabel: 'Số buổi',
      render: (row) => {
        const total = row.total_sessions || 0;
        const required = row.so_buoi_hoc;
        if (required) {
          const percent = Math.min(Math.round((total / required) * 100), 100);
          return (
            <div style={{ minWidth: '100px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a' }}>
                  {total}/{required} buổi
                </span>
                <span style={{ fontSize: '0.72rem', color: total >= required ? '#16a34a' : '#64748b', fontWeight: 600 }}>
                  {percent}%
                </span>
              </div>
              <div style={{ width: '100%', height: '5px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${percent}%`,
                    height: '100%',
                    background: total >= required ? '#16a34a' : '#2563eb',
                    borderRadius: '3px',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
            </div>
          );
        }
        return (
          <span style={{ fontSize: '0.78rem', padding: '3px 8px', background: '#eff6ff', color: '#2563eb', borderRadius: '6px', fontWeight: 600 }}>
            {total} buổi
          </span>
        );
      }
    },
    {
      header: 'Sĩ số SV',
      mobile: 'meta',
      mobileLabel: 'Sĩ số',
      render: (row) => (
        <button
          onClick={() => {
            setActiveTab('students');
            handleSelectCourse(row);
          }}
          title="Xem danh sách sinh viên theo học"
          style={{
            border: 'none',
            fontSize: '0.78rem',
            padding: '4px 8px',
            background: row.total_enrolled_students > 0 ? '#f0fdf4' : '#f1f5f9',
            color: row.total_enrolled_students > 0 ? '#15803d' : '#64748b',
            borderRadius: '6px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <Users size={12} />
          {row.total_enrolled_students || 0} SV
        </button>
      )
    },
    {
      header: 'Thao tác',
      width: '150px',
      mobileActions: (row) => [
        { label: 'Xem chi tiết', icon: Eye, onClick: () => setDetailCourse(row), primary: true },
        {
          label: 'Thêm / Ghi danh sinh viên',
          icon: UserPlus,
          onClick: () => {
            setSelectedCourse(row);
            setActiveTab('students');
            handleSelectCourse(row);
            setIsEnrollModalOpen(true);
          }
        },
        { label: 'Lịch học & Buổi học', icon: Calendar, onClick: () => navigate(`/admin/schedules?courseId=${row.id}`) },
        { label: 'Chỉnh sửa', icon: Edit2, onClick: () => setEditCourse(row) },
        { label: 'Xóa lớp học phần', icon: Trash2, onClick: () => setDeleteCourse(row), tone: 'danger' }
      ],
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <button
            onClick={() => {
              setSelectedCourse(row);
              setActiveTab('students');
              handleSelectCourse(row);
              setIsEnrollModalOpen(true);
            }}
            title="Thêm / Ghi danh sinh viên"
            className="p-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors cursor-pointer"
          >
            <UserPlus size={13} />
          </button>
          <button
            onClick={() => navigate(`/admin/schedules?courseId=${row.id}`)}
            title="Lịch học & Buổi học"
            className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors cursor-pointer"
          >
            <Calendar size={13} />
          </button>
          <button
            onClick={() => setDetailCourse(row)}
            title="Chi tiết"
            className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <Eye size={13} />
          </button>
          <button
            onClick={() => setEditCourse(row)}
            title="Chỉnh sửa"
            className="p-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors cursor-pointer"
          >
            <Edit2 size={13} />
          </button>
          <button
            onClick={() => setDeleteCourse(row)}
            title="Xóa lớp học phần"
            className="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors cursor-pointer"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )
    }
  ];

  // Cấu hình thẻ mobile cho bảng "Danh sách sinh viên theo học" (desktop giữ bảng cũ)
  const enrolledStudentMobileColumns = [
    { header: 'Họ và Tên', accessor: 'ho_ten', mobile: 'title' },
    {
      header: 'Mã SV',
      accessor: 'ma_sv',
      mobile: 'subtitle',
      render: (sv) => <span className="font-mono">{sv.ma_sv}</span>
    },
    {
      header: 'Điều kiện thi',
      mobile: 'badge',
      render: (sv) => (
        <span
          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            sv.dieu_kien_du_thi === 'cam_thi' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {sv.dieu_kien_du_thi === 'cam_thi' ? 'Cấm thi' : 'Đủ điều kiện'}
        </span>
      )
    },
    { header: 'Lớp sinh hoạt', mobile: 'meta', mobileLabel: 'Lớp', render: (sv) => sv.ten_lop || 'Chưa phân lớp' },
    {
      header: 'FaceAI',
      mobile: 'meta',
      render: (sv) => (
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
            sv.has_face_registered ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {sv.has_face_registered ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
          {sv.has_face_registered ? 'Kích hoạt' : 'Chưa có'}
        </span>
      )
    },
    {
      header: 'Hình thức',
      mobile: 'meta',
      render: (sv) => (sv.phuong_thuc === 'sinh_vien' ? 'SV tự đăng ký' : 'Admin gán')
    },
    {
      header: 'Ngày đăng ký',
      mobile: 'meta',
      mobileLabel: 'Ngày ĐK',
      render: (sv) => (sv.ngay_dang_ky ? new Date(sv.ngay_dang_ky).toLocaleDateString('vi-VN') : '---')
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      render: () => null,
      mobileActions: (sv) => [
        {
          label: sv.dieu_kien_du_thi === 'cam_thi' ? 'Chuyển sang Đủ điều kiện' : 'Chuyển sang Cấm thi',
          icon: CheckCircle2,
          onClick: () => handleToggleEligibility(sv.id, sv.dieu_kien_du_thi),
          primary: true
        },
        { label: 'Rút khỏi lớp học phần', icon: Trash2, onClick: () => handleRemoveStudent(sv.id), tone: 'danger' }
      ]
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '240px' }}>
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
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.95rem' }}>{item.ten_lhp}</div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Mã: <strong style={{ color: '#2563eb' }}>{item.ma_lhp}</strong> • Môn: {item.ten_mon}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '0.85rem', color: '#475569' }}>
          <div>{item.ten_hoc_ky}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>GV: {item.ten_giang_vien || 'Chưa phân công'}</div>
        </div>

        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '4px 10px',
            borderRadius: '6px',
            background: '#eff6ff',
            color: '#2563eb'
          }}
        >
          {item.total_sessions || 0} buổi học
        </span>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => {
              setSelectedCourse(item);
              setActiveTab('students');
              handleSelectCourse(item);
              setIsEnrollModalOpen(true);
            }}
            title="Thêm sinh viên vào LHP"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer"
          >
            <UserPlus size={13} />
            <span>+ Thêm SV</span>
          </button>
          <button
            onClick={() => handleSelectCourse(item)}
            style={{
              border: 'none',
              background: '#eff6ff',
              color: '#2563eb',
              padding: '6px 12px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Calendar size={14} /> Buổi học
          </button>
          <button
            onClick={() => setDetailCourse(item)}
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Eye size={14} />
          </button>
          <button
            onClick={() => setEditCourse(item)}
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Edit2 size={14} />
          </button>
          <button
            onClick={() => setDeleteCourse(item)}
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
              background: '#eff6ff',
              color: '#2563eb'
            }}
          >
            {item.total_sessions || 0} buổi
          </span>
        </div>

        <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
          {item.ten_lhp}
        </div>
        <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '12px' }}>
          Mã: <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.ma_lhp}</span> • {item.ten_mon}
        </div>

        <div style={{ fontSize: '0.82rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div>
            <strong style={{ color: '#64748b' }}>Học kỳ:</strong> {item.ten_hoc_ky}
          </div>
          <div>
            <strong style={{ color: '#64748b' }}>GV:</strong> {item.ten_giang_vien || 'Chưa phân công'}
          </div>
          <div>
            <strong style={{ color: '#64748b' }}>Phòng:</strong> {item.phong_hoc_mac_dinh || '---'}
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => {
              setSelectedCourse(item);
              setActiveTab('students');
              handleSelectCourse(item);
              setIsEnrollModalOpen(true);
            }}
            title="Thêm sinh viên vào LHP"
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer"
          >
            <UserPlus size={12} />
            <span>+ SV</span>
          </button>
          <button
            onClick={() => navigate(`/admin/schedules?courseId=${item.id}`)}
            style={{
              border: 'none',
              background: '#eff6ff',
              color: '#2563eb',
              padding: '5px 10px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Calendar size={13} /> Lịch học →
          </button>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={() => setDetailCourse(item)}
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Eye size={13} />
          </button>
          <button
            onClick={() => setEditCourse(item)}
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Edit2 size={13} />
          </button>
          <button
            onClick={() => setDeleteCourse(item)}
            style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-3 sm:p-6 max-w-[1400px] mx-auto">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      <DataView
        title="Quản lý Lớp học phần"
        subtitle="Quản trị các lớp học phần, môn học, phân công giảng viên và danh sách sinh viên theo học"
        data={filteredCourses}
        columns={columns}
        renderListItem={renderListItem}
        renderBoxItem={renderBoxItem}
        searchKeys={['ten_lhp', 'ma_lhp', 'ten_mon', 'ten_giang_vien', 'ten_khoa', 'enrolled_class_names']}
        searchPlaceholder="Tìm kiếm lớp học phần theo tên, mã, môn học, khoa..."
        activeFilterCount={
          [filterFaculty, filterCohort, filterClass, filterSemester, filterPlanSemester].filter(
            (v) => v !== 'all' && v !== ''
          ).length
        }
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 w-full">
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 h-9 rounded-lg border border-slate-200 text-xs min-w-0 hover:border-slate-300 transition-colors">
              <Building2 size={13} className="text-slate-400 shrink-0" />
              <select
                value={filterFaculty}
                onChange={(e) => {
                  setFilterFaculty(e.target.value);
                  setFilterClass('all');
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full min-w-0 truncate text-base sm:text-xs"
              >
                <option value="all">Tất cả các Khoa</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.ten_khoa}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 h-9 rounded-lg border border-slate-200 text-xs min-w-0 hover:border-slate-300 transition-colors">
              <Filter size={13} className="text-slate-400 shrink-0" />
              <select
                value={filterCohort}
                onChange={(e) => {
                  setFilterCohort(e.target.value);
                  setFilterClass('all');
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full min-w-0 truncate text-base sm:text-xs"
              >
                <option value="all">Tất cả các Khóa</option>
                {availableCohorts.map((co) => (
                  <option key={co.value} value={co.value}>
                    Khóa {co.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 h-9 rounded-lg border border-slate-200 text-xs min-w-0 hover:border-slate-300 transition-colors">
              <Users size={13} className="text-slate-400 shrink-0" />
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full min-w-0 truncate text-base sm:text-xs"
              >
                <option value="all">Tất cả các Lớp</option>
                {filteredClassesForFilter.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.ten_lop}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 h-9 rounded-lg border border-slate-200 text-xs min-w-0 hover:border-slate-300 transition-colors">
              <Calendar size={13} className="text-slate-400 shrink-0" />
              <select
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full min-w-0 truncate text-base sm:text-xs"
              >
                <option value="all">Tất cả Học kỳ</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatSemesterOptionLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-blue-50/70 px-2.5 h-9 rounded-lg border border-blue-200 text-xs min-w-0 hover:border-blue-300 transition-colors">
              <BookOpen size={13} className="text-[#1B4498] shrink-0" />
              <select
                value={filterPlanSemester}
                onChange={(e) => setFilterPlanSemester(e.target.value)}
                className="bg-transparent font-semibold text-[#1B4498] focus:outline-none cursor-pointer w-full min-w-0 truncate text-base sm:text-xs"
              >
                <option value="all">Mọi Kỳ CTĐT</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
                  <option key={k} value={k}>
                    Kỳ {k} CTĐT (Năm {Math.ceil(k / 2)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => navigate('/admin/schedules')}
              className="inline-flex items-center gap-2 py-2 px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <Calendar size={16} className="text-[#1B4498]" /> <span>Bảng Lịch học & Buổi học →</span>
            </button>
            <button
              onClick={() => setIsPlanModalOpen(true)}
              className="inline-flex items-center gap-2 py-2 px-3.5 bg-white hover:bg-blue-50 border border-[#1B4498]/35 text-[#1B4498] text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <Sparkles size={16} /> <span>Mở theo Kế hoạch CTĐT</span>
            </button>
            <button
              onClick={() => setIsCourseModalOpen(true)}
              className="inline-flex items-center gap-2 py-2 px-3.5 bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Plus size={16} /> <span>Mở Lớp học phần mới</span>
            </button>
          </div>
        }
      />

      {/* Detail Sessions / Students of Selected Course */}
      {selectedCourse && (
        <div className="mt-6 sm:mt-8 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
          <div className="flex flex-wrap justify-between items-center mb-4 gap-3">
            <div>
              <h3 className="m-0 text-base sm:text-lg text-slate-900 font-bold">
                Chi tiết Lớp học phần: {selectedCourse.ten_lhp}
              </h3>
              <p className="mt-1 mb-0 text-xs sm:text-sm text-slate-500">
                Mã: <strong>{selectedCourse.ma_lhp}</strong> • Môn: {selectedCourse.ten_mon} • GV: {selectedCourse.ten_giang_vien || 'Chưa phân công'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeTab === 'sessions' ? (
                <button
                  onClick={() => setIsSessionModalOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 transition"
                >
                  <Plus size={15} /> Thêm Buổi học
                </button>
              ) : (
                <button
                  onClick={() => setIsEnrollModalOpen(true)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 transition"
                >
                  <UserPlus size={15} /> Thêm Sinh viên vào LHP
                </button>
              )}
              <button
                onClick={() => setSelectedCourse(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-xs sm:text-sm cursor-pointer transition"
              >
                Đóng
              </button>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex flex-nowrap overflow-x-auto scrollbar-none gap-2 border-b border-slate-200 mb-5">
            <button
              onClick={() => setActiveTab('sessions')}
              className={`px-4 py-2.5 bg-transparent font-semibold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 transition ${
                activeTab === 'sessions' ? 'text-[#1B4498] border-[#1B4498]' : 'text-slate-500 border-transparent hover:text-slate-700'
              }`}
            >
              <Calendar size={15} />
              Lịch & Buổi học ({sessions.length})
            </button>
            <button
              onClick={() => setActiveTab('students')}
              className={`px-4 py-2.5 bg-transparent font-semibold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 transition ${
                activeTab === 'students' ? 'text-[#1B4498] border-[#1B4498]' : 'text-slate-500 border-transparent hover:text-slate-700'
              }`}
            >
              <Users size={15} />
              Danh sách Sinh viên theo học ({enrolledStudents.length})
            </button>
          </div>

          {/* Tab 1: Buổi học */}
          {activeTab === 'sessions' && (
            sessions.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Chưa có buổi học nào được tạo cho lớp học phần này. Bấm "Thêm Buổi học" để lên lịch.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="bg-slate-50 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <span className="font-bold text-slate-900 text-sm">
                        {new Date(s.ngay_hoc).toLocaleDateString('vi-VN')}
                      </span>
                      <button
                        onClick={() => handleToggleSessionActive(s.id)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ${
                          s.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {s.is_active ? <Unlock size={11} /> : <Lock size={11} />}
                        {s.is_active ? 'Cổng mở' : 'Đã khóa'}
                      </button>
                    </div>

                    <div className="text-xs sm:text-sm text-slate-600 flex flex-col gap-1">
                      <div>
                        <strong>Ca học:</strong> {s.ca_hoc}
                      </div>
                      <div>
                        <strong>Phòng:</strong> {s.phong_hoc}
                      </div>
                      {s.ghi_chu && (
                        <div className="text-xs text-slate-500 italic">
                          {s.ghi_chu}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* Tab 2: Danh sách sinh viên */}
          {activeTab === 'students' && (
            enrolledStudents.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Chưa có sinh viên nào đăng ký lớp học phần này. Bấm "Thêm Sinh viên vào LHP" để ghi danh.
              </div>
            ) : (
              <>
              <div className="md:hidden">
                <MobileCardList columns={enrolledStudentMobileColumns} data={enrolledStudents} keyField="id" />
              </div>
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Mã SV</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Họ và Tên</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Lớp sinh hoạt</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">FaceAI</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Điều kiện thi</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Hình thức</th>
                      <th className="py-2.5 px-3.5 whitespace-nowrap">Ngày đăng ký</th>
                      <th className="py-2.5 px-3.5 text-center whitespace-nowrap">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrolledStudents.map((sv) => (
                      <tr key={sv.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-semibold font-mono text-slate-900 whitespace-nowrap">
                          {sv.ma_sv}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-slate-800 whitespace-nowrap">
                          {sv.ho_ten}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-600 whitespace-nowrap">
                          {sv.ten_lop || 'Chưa phân lớp'}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                              sv.has_face_registered ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {sv.has_face_registered ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                            {sv.has_face_registered ? 'Kích hoạt' : 'Chưa có'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleEligibility(sv.id, sv.dieu_kien_du_thi)}
                            title="Bấm để chuyển đổi điều kiện dự thi"
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1 ${
                              sv.dieu_kien_du_thi === 'cam_thi' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {sv.dieu_kien_du_thi === 'cam_thi' ? 'Cấm thi' : 'Đủ điều kiện'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {sv.phuong_thuc === 'sinh_vien' ? (
                            <span className="text-blue-600 font-semibold">SV tự ĐK</span>
                          ) : (
                            <span className="text-slate-500">Admin gán</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-500 whitespace-nowrap">
                          {sv.ngay_dang_ky ? new Date(sv.ngay_dang_ky).toLocaleDateString('vi-VN') : '---'}
                        </td>
                        <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                          <button
                            onClick={() => handleRemoveStudent(sv.id)}
                            title="Rút khỏi lớp học phần"
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 p-1.5 rounded-md cursor-pointer inline-flex items-center"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )
          )}
        </div>
      )}

      {/* Modal Thêm LHP */}
      <Modal
        isOpen={isCourseModalOpen}
        onClose={() => setIsCourseModalOpen(false)}
        title="Mở Lớp học phần mới"
      >
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Mã Lớp học phần <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="vd: LHP_IT302_01"
              value={courseForm.ma_lhp}
              onChange={(e) => setCourseForm({ ...courseForm, ma_lhp: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all text-slate-800 placeholder-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Tên Lớp học phần <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="vd: Lập trình Web nâng cao (Lớp 01)"
              value={courseForm.ten_lhp}
              onChange={(e) => setCourseForm({ ...courseForm, ten_lhp: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all text-slate-800 placeholder-slate-400"
            />
          </div>

          {/* CHỌN MÔN HỌC ĐÀO TẠO (PHÂN LOẠI THEO KHOA) */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen size={15} className="text-blue-600" />
                Chọn Môn học đào tạo
              </span>
              <span className="text-[11px] text-slate-500">Phân loại môn học theo Khoa</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  1. Phân loại Môn học theo Khoa
                </label>
                <select
                  value={subjectFilterKhoaId}
                  onChange={(e) => {
                    const newKId = e.target.value;
                    setSubjectFilterKhoaId(newKId);
                    const subInKhoa = subjects.filter((s) => !newKId || String(s.khoa_id) === String(newKId));
                    if (subInKhoa.length > 0 && !subInKhoa.some((s) => String(s.id) === String(courseForm.mon_hoc_id))) {
                      setCourseForm((p) => ({ ...p, mon_hoc_id: subInKhoa[0].id }));
                    }
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                >
                  <option value="">-- Tất cả các Khoa --</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.ten_khoa} ({f.ma_khoa})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2. Chọn Môn học của Khoa <span className="text-red-500">*</span>
                </label>
                <select
                  value={courseForm.mon_hoc_id}
                  onChange={(e) => setCourseForm({ ...courseForm, mon_hoc_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                >
                  {availableSubjectsInModal.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ten_mon} ({s.ma_mon} - {s.so_tin_chi}TC)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {courseForm.mon_hoc_id && (() => {
              const curMon = subjects.find((s) => String(s.id) === String(courseForm.mon_hoc_id));
              const curKhoa = faculties.find((f) => String(f.id) === String(curMon?.khoa_id));
              return (
                <div className="text-xs text-blue-700 bg-white p-2 rounded-lg border border-blue-100 flex items-center justify-between">
                  <span>
                    Môn: <strong>{curMon?.ten_mon}</strong> ({curMon?.ma_mon} • {curMon?.so_tin_chi} TC)
                  </span>
                  <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    {curKhoa?.ten_khoa || 'Chưa gán khoa'}
                  </span>
                </div>
              );
            })()}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Học kỳ <span className="text-red-500">*</span>
            </label>
            <select
              value={courseForm.hoc_ky_id}
              onChange={(e) => {
                const nextHkId = e.target.value;
                const semObj = semesters.find((s) => String(s.id) === String(nextHkId));
                setCourseForm((prev) => ({
                  ...prev,
                  hoc_ky_id: nextHkId,
                  ngay_bat_dau: semObj?.ngay_bat_dau ? String(semObj.ngay_bat_dau).slice(0, 10) : prev.ngay_bat_dau,
                  ngay_ket_thuc: semObj?.ngay_ket_thuc ? String(semObj.ngay_ket_thuc).slice(0, 10) : prev.ngay_ket_thuc
                }));
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all text-slate-800"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatSemesterOptionLabel(s)}
                </option>
              ))}
            </select>
          </div>

          {/* Thời gian bắt đầu & kết thúc của Lớp học phần (căn cứ xác định hoàn thành tín chỉ) */}
          <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1B4498] uppercase tracking-wider flex items-center gap-1.5">
                <Calendar size={14} />
                Thời gian học của Lớp học phần
              </span>
              <span className="text-[11px] text-slate-500">Căn cứ xét hoàn thành tín chỉ</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày bắt đầu <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={courseForm.ngay_bat_dau}
                  onChange={(e) => setCourseForm({ ...courseForm, ngay_bat_dau: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày kết thúc <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={courseForm.ngay_ket_thuc}
                  onChange={(e) => setCourseForm({ ...courseForm, ngay_ket_thuc: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* PHÂN CÔNG GIẢNG VIÊN PHỤ TRÁCH (LỌC THEO KHOA) */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Users size={15} className="text-blue-600" />
                Phân công Giảng viên phụ trách
              </span>
              <span className="text-[11px] text-slate-500">Lọc theo Khoa để tránh lẫn lộn</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  1. Lọc theo Khoa / Viện
                </label>
                <select
                  value={courseForm.teacher_khoa_id}
                  onChange={(e) => {
                    const newKhoaId = e.target.value;
                    const gvInKhoa = teachers.filter((t) => !newKhoaId || String(t.khoa_id) === String(newKhoaId));
                    setCourseForm((p) => ({
                      ...p,
                      teacher_khoa_id: newKhoaId,
                      giang_vien_id: gvInKhoa.some((t) => String(t.id) === String(p.giang_vien_id))
                        ? p.giang_vien_id
                        : (gvInKhoa[0]?.id || '')
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                >
                  <option value="">-- Tất cả các Khoa --</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.ten_khoa} ({f.ma_khoa})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2. Chọn Giảng viên phụ trách
                </label>
                <select
                  value={courseForm.giang_vien_id}
                  onChange={(e) => setCourseForm({ ...courseForm, giang_vien_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                >
                  <option value="">-- Chưa phân công giảng viên --</option>
                  {teachers
                    .filter((t) => !courseForm.teacher_khoa_id || String(t.khoa_id) === String(courseForm.teacher_khoa_id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.ho_ten} ({t.ma_gv}){t.ten_khoa ? ` - ${t.ten_khoa}` : ''}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {courseForm.giang_vien_id && (() => {
              const curGV = teachers.find((t) => String(t.id) === String(courseForm.giang_vien_id));
              return (
                <div className="text-xs text-blue-700 bg-white p-2 rounded-lg border border-blue-100 flex items-center justify-between">
                  <span>
                    Giảng viên: <strong>{curGV?.ho_ten}</strong> ({curGV?.ma_gv})
                  </span>
                  <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    {curGV?.ten_khoa || 'Chưa gán khoa'}
                  </span>
                </div>
              );
            })()}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Phòng học mặc định
            </label>
            <input
              type="text"
              placeholder="vd: P.502 - Nhà A1"
              value={courseForm.phong_hoc_mac_dinh}
              onChange={(e) => setCourseForm({ ...courseForm, phong_hoc_mac_dinh: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all text-slate-800 placeholder-slate-400"
            />
          </div>

          {/* Tùy chọn: Thêm sinh viên vào LHP ngay khi tạo (Chọn Khoa -> Chọn Lớp) */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={courseForm.enable_auto_enroll}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setCourseForm((p) => ({
                      ...p,
                      enable_auto_enroll: checked,
                      khoa_id: checked ? (p.khoa_id || '') : '',
                      lop_id: checked ? p.lop_id : ''
                    }));
                  }}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-xs sm:text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                  <UserPlus size={15} className="text-blue-600" />
                  Thêm sinh viên vào Lớp học phần ngay lúc này
                </span>
              </label>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-md">
                Khuyên dùng
              </span>
            </div>

            {courseForm.enable_auto_enroll && (
              <div className="space-y-3 pt-3 border-t border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      1. Chọn Khoa / Viện
                    </label>
                    <select
                      value={courseForm.khoa_id}
                      onChange={(e) => {
                        const newKhoaId = e.target.value;
                        setCourseForm((p) => ({ ...p, khoa_id: newKhoaId, lop_id: '' }));
                      }}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                    >
                      <option value="">-- Tất cả các Khoa --</option>
                      {faculties.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.ten_khoa} ({f.ma_khoa})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      2. Chọn Lớp sinh hoạt <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={courseForm.lop_id}
                      onChange={(e) => setCourseForm((p) => ({ ...p, lop_id: e.target.value }))}
                      required={courseForm.enable_auto_enroll}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                    >
                      <option value="">-- Chọn lớp cần thêm sinh viên --</option>
                      {classes
                        .filter((c) => !courseForm.khoa_id || String(c.khoa_id) === String(courseForm.khoa_id))
                        .map((c) => {
                          const countInClass = allStudents.filter((st) => String(st.lop_id) === String(c.id)).length;
                          return (
                            <option key={c.id} value={c.id}>
                              {c.ma_lop} - {c.ten_lop} ({countInClass} SV)
                            </option>
                          );
                        })}
                    </select>
                  </div>
                </div>

                {/* Thông tin xem trước lớp sinh hoạt */}
                {courseForm.lop_id && (() => {
                  const selectedClass = classes.find((c) => String(c.id) === String(courseForm.lop_id));
                  const studentsCount = allStudents.filter((st) => String(st.lop_id) === String(courseForm.lop_id)).length;
                  return (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-lg flex items-center justify-between text-xs text-emerald-800">
                      <div className="flex items-center gap-2">
                        <Users size={16} className="text-emerald-600 shrink-0" />
                        <span>
                          Lớp <strong>{selectedClass?.ten_lop}</strong> ({selectedClass?.ma_lop}) hiện có <strong>{studentsCount} sinh viên</strong>.
                        </span>
                      </div>
                      <span className="font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        +{studentsCount} SV sẽ ghi danh
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCourseModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] rounded-lg shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
            >
              Tạo Lớp học phần
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Thêm Buổi Học */}
      <Modal
        isOpen={isSessionModalOpen}
        onClose={() => setIsSessionModalOpen(false)}
        title={`Thêm Buổi học cho ${selectedCourse?.ten_lhp}`}
      >
        <form onSubmit={handleCreateSession} className="flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto pr-0.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ngày học *
            </label>
            <input
              type="date"
              required
              value={sessionForm.ngay_hoc}
              onChange={(e) => setSessionForm({ ...sessionForm, ngay_hoc: e.target.value })}
              className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ca học *
              </label>
              <input
                type="text"
                required
                value={sessionForm.ca_hoc}
                onChange={(e) => setSessionForm({ ...sessionForm, ca_hoc: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phòng học *
              </label>
              <input
                type="text"
                required
                value={sessionForm.phong_hoc}
                onChange={(e) => setSessionForm({ ...sessionForm, phong_hoc: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú buổi học
            </label>
            <textarea
              rows="3"
              value={sessionForm.ghi_chu}
              onChange={(e) => setSessionForm({ ...sessionForm, ghi_chu: e.target.value })}
              className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsSessionModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer font-semibold text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer shadow-sm"
            >
              Lưu Buổi học
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Ghi danh Sinh viên vào LHP */}
      <Modal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
        title={`Ghi danh Sinh viên vào: ${selectedCourse?.ten_lhp || 'Lớp học phần'}`}
      >
        <div className="space-y-4">
          {/* Chế độ ghi danh: Theo Lớp hoặc Từng SV */}
          <div className="flex flex-col sm:flex-row gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setEnrollMode('by_class')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                enrollMode === 'by_class'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users size={16} /> Thêm theo Lớp sinh hoạt (Nhanh)
            </button>
            <button
              type="button"
              onClick={() => setEnrollMode('individual')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                enrollMode === 'individual'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus size={16} /> Thêm từng Sinh viên lẻ
            </button>
          </div>

          <form onSubmit={handleEnrollStudent} className="space-y-4">
            {enrollMode === 'by_class' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      1. Lọc theo Khoa / Viện
                    </label>
                    <select
                      value={enrollFacultyId}
                      onChange={(e) => {
                        setEnrollFacultyId(e.target.value);
                        setSelectedClassId('');
                      }}
                      className="w-full px-3.5 py-2 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                    >
                      <option value="">-- Tất cả các Khoa --</option>
                      {faculties.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.ten_khoa} ({f.ma_khoa})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      2. Chọn Lớp sinh hoạt <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full px-3.5 py-2 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                    >
                      <option value="">-- Chọn lớp sinh hoạt --</option>
                      {classes
                        .filter((cls) => !enrollFacultyId || String(cls.khoa_id) === String(enrollFacultyId))
                        .map((cls) => {
                          const totalInClass = allStudents.filter((st) => st.lop_id === cls.id).length;
                          return (
                            <option key={cls.id} value={cls.id}>
                              {cls.ma_lop} - {cls.ten_lop} ({totalInClass} SV)
                            </option>
                          );
                        })}
                    </select>
                  </div>
                </div>

                {/* Thông tin xem trước lớp đã chọn */}
                {selectedClassId && (() => {
                  const classObj = classes.find((c) => String(c.id) === String(selectedClassId));
                  const studentsInClass = allStudents.filter((st) => String(st.lop_id) === String(selectedClassId));
                  const notYetEnrolled = studentsInClass.filter(
                    (st) => !enrolledStudents.some((es) => es.id === st.id)
                  );
                  return (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span className="font-semibold text-xs sm:text-sm text-slate-800 flex items-center gap-1.5">
                          <Users size={16} className="text-blue-600" />
                          Lớp: {classObj?.ten_lop} ({classObj?.ma_lop})
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                          +{notYetEnrolled.length} SV sẽ được thêm
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 space-y-1">
                        <div>• Tổng sĩ số lớp: <strong>{studentsInClass.length}</strong> sinh viên</div>
                        <div>• Đã có trong lớp HP: <strong>{studentsInClass.length - notYetEnrolled.length}</strong> sinh viên</div>
                        <div>• Sẽ ghi danh mới: <strong className="text-emerald-700">{notYetEnrolled.length}</strong> sinh viên</div>
                      </div>
                      {notYetEnrolled.length === 0 && studentsInClass.length > 0 && (
                        <div className="text-xs text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                          ⚠️ Tất cả sinh viên trong lớp này đã có mặt trong lớp học phần!
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Chọn Sinh viên cần ghi danh <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={enrollStudentId}
                  onChange={(e) => setEnrollStudentId(e.target.value)}
                  className="w-full px-3.5 py-2 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-800"
                >
                  <option value="">-- Chọn sinh viên --</option>
                  {allStudents
                    .filter((st) => !enrolledStudents.some((es) => es.id === st.id))
                    .map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.ma_sv} - {st.ho_ten} ({st.ten_lop || 'Chưa phân lớp'})
                      </option>
                    ))}
                </select>
                <span className="text-xs text-slate-500 mt-1 block">
                  * Chỉ hiển thị các sinh viên chưa đăng ký lớp học phần này
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEnrollModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] rounded-lg shadow-sm shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <UserPlus size={16} />
                <span>{enrollMode === 'by_class' ? 'Ghi danh cả lớp vào LHP' : 'Ghi danh sinh viên'}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* 3 Popups: Details, Edit, Delete */}
      <CourseDetailModal
        isOpen={Boolean(detailCourse)}
        course={detailCourse}
        onClose={() => setDetailCourse(null)}
        onEdit={(c) => setEditCourse(c)}
      />

      <CourseEditModal
        isOpen={Boolean(editCourse)}
        course={editCourse}
        subjects={subjects}
        semesters={semesters}
        teachers={teachers}
        faculties={faculties}
        onClose={() => setEditCourse(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Cập nhật lớp học phần thành công!' });
          loadData();
        }}
      />

      <CourseDeleteModal
        isOpen={Boolean(deleteCourse)}
        course={deleteCourse}
        onClose={() => setDeleteCourse(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Đã xóa lớp học phần thành công!' });
          loadData();
          if (selectedCourse?.id === deleteCourse?.id) {
            setSelectedCourse(null);
          }
        }}
      />

      {/* Modal Mở hàng loạt Lớp học phần theo Kế hoạch Khung CTĐT */}
      <OpenCoursesFromPlanModal
        isOpen={isPlanModalOpen}
        onClose={() => setIsPlanModalOpen(false)}
        classes={classes}
        faculties={faculties}
        semesters={semesters}
        teachers={teachers}
        defaultClassId={filterClass !== 'all' ? filterClass : ''}
        onSuccess={(msg) => {
          setNotice({ type: 'success', message: msg });
          loadData();
        }}
      />
    </div>
  );
}
