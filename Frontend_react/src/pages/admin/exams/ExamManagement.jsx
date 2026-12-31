import React, { useState, useEffect, useMemo, useRef } from 'react';
import { adminService } from '../../../services/adminService';
import {
  toLocalYmd,
  getTodayLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel,
  findActiveSemester
} from '../../../utils/semesterUtils';
import DataView from '../../../components/common/DataView';
import { MobileCardList } from '../../../components/common/MobileRecordCard';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import ExamDetailModal from './ExamDetailModal';
import ExamEditModal from './ExamEditModal';
import ExamDeleteModal from './ExamDeleteModal';
import ExamRescheduleModal from './ExamRescheduleModal';
import {
  Plus,
  Users,
  Lock,
  Unlock,
  Eye,
  Calendar,
  CalendarDays,
  CalendarClock,
  Clock,
  MapPin,
  CalendarCheck,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Search,
  UserCheck,
  AlertTriangle,
  Table as TableIcon,
  LayoutGrid,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  X,
  ArrowRight,
  ShieldCheck,
  Building2,
  GraduationCap,
  BookOpenCheck
} from 'lucide-react';

// 5 khung ca thi chuẩn dùng chung cho Lưới lịch tuần & Form tạo nhanh
export const EXAM_SHIFTS = [
  { id: 'ca1', name: 'Ca 1', sub: 'Sáng sớm', range: '07:30 - 09:00', start: '07:30', end: '09:00', matchMin: 0, matchMax: 554 },
  { id: 'ca2', name: 'Ca 2', sub: 'Cuối sáng', range: '09:30 - 11:00', start: '09:30', end: '11:00', matchMin: 555, matchMax: 749 },
  { id: 'ca3', name: 'Ca 3', sub: 'Đầu chiều', range: '13:30 - 15:00', start: '13:30', end: '15:00', matchMin: 750, matchMax: 914 },
  { id: 'ca4', name: 'Ca 4', sub: 'Cuối chiều', range: '15:30 - 17:00', start: '15:30', end: '17:00', matchMin: 915, matchMax: 1064 },
  { id: 'ca5', name: 'Ca tối', sub: 'Buổi tối', range: '18:00 - 19:30', start: '18:00', end: '19:30', matchMin: 1065, matchMax: 1440 }
];

const WEEK_DAYS = [
  { offset: 0, label: 'Thứ 2', short: 'T2' },
  { offset: 1, label: 'Thứ 3', short: 'T3' },
  { offset: 2, label: 'Thứ 4', short: 'T4' },
  { offset: 3, label: 'Thứ 5', short: 'T5' },
  { offset: 4, label: 'Thứ 6', short: 'T6' },
  { offset: 5, label: 'Thứ 7', short: 'T7' },
  { offset: 6, label: 'Chủ Nhật', short: 'CN' }
];

const DEFAULT_ROOM_SUGGESTIONS = [
  'P.Thi 301',
  'P.Thi 302',
  'P.Thi 401',
  'P.Thi 402',
  'P.Thi 501',
  'Lab 301',
  'Lab 302',
  'Hội trường A'
];

const timeToMinutes = (t) => {
  if (!t) return 0;
  const parts = String(t).split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
};

const toTimeInput = (t, fallback = '07:30') => {
  if (!t) return fallback;
  const m = String(t).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
};

const toSqlTime = (t, fallback = '07:30:00') => {
  if (!t) return fallback;
  const m = String(t).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}:${m[3] || '00'}`;
};

const parseLocalYmdToDate = (ymd) => {
  if (!ymd) return new Date();
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
};

const getMondayYmd = (ymd) => {
  const d = parseLocalYmdToDate(ymd);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toLocalYmd(d);
};

const shiftYmd = (ymd, days) => {
  const d = parseLocalYmdToDate(ymd);
  d.setDate(d.getDate() + days);
  return toLocalYmd(d);
};

const formatShortDayMonth = (ymd) => {
  if (!ymd) return '';
  const [, m, d] = String(ymd).slice(0, 10).split('-');
  return `${d}/${m}`;
};

const getVietnameseWeekday = (ymd) => {
  const d = parseLocalYmdToDate(ymd);
  const names = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  return names[d.getDay()] || '';
};

const getShiftIdForExam = (exam) => {
  const mins = timeToMinutes(exam?.gio_bat_dau);
  const found = EXAM_SHIFTS.find((s) => mins >= s.matchMin && mins <= s.matchMax);
  return found ? found.id : EXAM_SHIFTS[0].id;
};

export default function ExamManagement() {
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  // Subject exam-readiness tracking (Theo dõi tiến độ môn học gần xong mới được tạo lịch thi)
  const [readinessList, setReadinessList] = useState([]);
  const [readinessSummary, setReadinessSummary] = useState({
    min_required_pct: 75,
    eligible_count: 0,
    in_progress_count: 0,
    not_started_count: 0
  });
  const [modalReadinessList, setModalReadinessList] = useState([]);
  const [readinessPanelOpen, setReadinessPanelOpen] = useState(true);
  const [readinessTab, setReadinessTab] = useState('eligible'); // 'eligible' | 'in_progress' | 'opened'

  // View & Filter controls
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'open' | 'upcoming' | 'expired'
  const [searchQuery, setSearchQuery] = useState('');
  const [weekAnchorYmd, setWeekAnchorYmd] = useState(() => getMondayYmd(getTodayLocalYmd()));
  // UI-only: ngày đang xem trong chế độ lịch tuần trên điện thoại
  const [mobileDayYmd, setMobileDayYmd] = useState(null);

  // Selected exam for candidates panel
  const [selectedExam, setSelectedExam] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const candidatesSectionRef = useRef(null);

  // Modals
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [createContextSlot, setCreateContextSlot] = useState(null);
  const [submittingExam, setSubmittingExam] = useState(false);

  // Reschedule modal state
  const [rescheduleState, setRescheduleState] = useState({
    isOpen: false,
    mode: 'single',
    exam: null
  });

  // Search filters inside modals
  const [subjectSearch, setSubjectSearch] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  // 3 Popups: Details, Edit, Delete
  const [detailExam, setDetailExam] = useState(null);
  const [editExam, setEditExam] = useState(null);
  const [deleteExam, setDeleteExam] = useState(null);

  const todayYmd = getTodayLocalYmd();

  // Create exam form
  const [examForm, setExamForm] = useState({
    mon_hoc_id: '',
    hoc_ky_id: '',
    giang_vien_id: '',
    ngay_thi: todayYmd,
    gio_bat_dau: '07:30',
    gio_ket_thuc: '09:00',
    phong_thi: ''
  });

  // Assign candidate form
  const [assignForm, setAssignForm] = useState({
    sinh_vien_id: '',
    so_bao_danh: '',
    vi_tri_ngoi: ''
  });

  const initializedSemRef = useRef(false);

  const loadReadiness = async (semId) => {
    try {
      const params = semId && semId !== 'all' ? { hoc_ky_id: semId } : {};
      const res = await adminService.getExamSubjectReadiness(params);
      if (res?.success) {
        setReadinessList(res.data || []);
        if (res.summary) setReadinessSummary(res.summary);
      }
    } catch (err) {
      console.warn('Không tải được tiến độ môn học:', err.message);
    }
  };

  const loadModalReadiness = async (semId) => {
    try {
      const params = semId && semId !== 'all' ? { hoc_ky_id: semId } : {};
      const res = await adminService.getExamSubjectReadiness(params);
      if (res?.success) {
        const list = res.data || [];
        setModalReadinessList(list);
        return list;
      }
    } catch (err) {
      console.warn('Không tải được tiến độ môn học trong modal:', err.message);
    }
    return [];
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [eRes, sRes, semRes, stRes, tRes] = await Promise.all([
        adminService.getExams(),
        adminService.getSubjects(),
        adminService.getSemesters(),
        adminService.getStudents(),
        adminService.getTeachers()
      ]);

      const loadedExams = eRes.success ? eRes.data || [] : [];
      if (eRes.success) setExams(loadedExams);

      if (sRes.success) {
        setSubjects(sRes.data || []);
      }

      let activeSemId = selectedSemesterId;
      if (semRes.success) {
        const semList = semRes.data || [];
        setSemesters(semList);
        if (semList.length > 0 && !initializedSemRef.current) {
          initializedSemRef.current = true;
          const activeSem = findActiveSemester(semList) || semList[0];
          if (activeSem) {
            activeSemId = String(activeSem.id);
            setSelectedSemesterId(activeSemId);
            setExamForm((p) => ({ ...p, hoc_ky_id: p.hoc_ky_id || activeSem.id }));
          }
        }
      }

      if (tRes.success) setTeachers(tRes.data || []);

      if (stRes.success) {
        const stList = stRes.data || [];
        setStudents(stList);
        if (stList.length > 0) {
          setAssignForm((p) => (p.sinh_vien_id ? p : { ...p, sinh_vien_id: stList[0].id }));
        }
      }

      await loadReadiness(activeSemId);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Không thể tải dữ liệu ca thi.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Re-fetch subject readiness when semester filter changes
  useEffect(() => {
    if (initializedSemRef.current) {
      loadReadiness(selectedSemesterId);
    }
  }, [selectedSemesterId]);

  // Re-fetch modal readiness when modal semester changes
  useEffect(() => {
    if (!isExamModalOpen || !examForm.hoc_ky_id) return;
    loadModalReadiness(examForm.hoc_ky_id).then((list) => {
      setExamForm((prev) => {
        const stillEligible = list.some(
          (item) => String(item.mon_hoc_id) === String(prev.mon_hoc_id) && item.is_eligible
        );
        if (stillEligible) return prev;
        const firstEligible = list.find((item) => item.is_eligible);
        return { ...prev, mon_hoc_id: firstEligible ? firstEligible.mon_hoc_id : '' };
      });
    });
  }, [isExamModalOpen, examForm.hoc_ky_id]);

  const getExamStatus = (exam) => {
    if (exam.is_expired || exam.lifecycle_status === 'ENDED') {
      return {
        key: 'expired',
        label: 'Đã hết giờ thi',
        shortLabel: 'Hết giờ',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        isExpired: true
      };
    }
    if (!exam.ngay_thi) {
      return {
        key: 'upcoming',
        label: 'Chưa rõ',
        shortLabel: 'Chưa rõ',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        isExpired: false
      };
    }
    const dateStr = toLocalYmd(exam.ngay_thi);
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const [sh, sm] = String(exam.gio_bat_dau || '00:00').split(':').map(Number);
    const [eh, em] = String(exam.gio_ket_thuc || '23:59').split(':').map(Number);
    const start = new Date(yy, mm - 1, dd, sh || 0, sm || 0, 0);
    const end = new Date(yy, mm - 1, dd, eh || 23, em || 59, 0);
    const now = new Date();

    if (now < start) {
      return {
        key: 'upcoming',
        label: 'Sắp diễn ra',
        shortLabel: 'Sắp thi',
        badgeClass: 'bg-blue-50 text-[#1B4498] border-blue-200',
        isExpired: false
      };
    }
    if (now >= start && now <= end) {
      return {
        key: 'live',
        label: 'Đang diễn ra',
        shortLabel: 'Đang thi',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        isExpired: false
      };
    }
    return {
      key: 'expired',
      label: 'Đã hết giờ thi',
      shortLabel: 'Hết giờ',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      isExpired: true
    };
  };

  // Filtered exams (shared across KPI, Calendar, and DataView)
  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter((ex) => {
      if (selectedSemesterId !== 'all' && String(ex.hoc_ky_id) !== String(selectedSemesterId)) {
        return false;
      }
      const st = getExamStatus(ex);
      if (statusFilter === 'open' && (!ex.is_active || st.isExpired)) return false;
      if (statusFilter === 'upcoming' && st.isExpired) return false;
      if (statusFilter === 'expired' && !st.isExpired) return false;

      if (q) {
        const haystack = [
          ex.ten_mon,
          ex.ma_mon,
          ex.phong_thi,
          ex.ten_giam_thi,
          ex.ma_giam_thi,
          ex.ten_hoc_ky,
          `#${ex.id}`
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [exams, selectedSemesterId, statusFilter, searchQuery]);

  // KPI metrics
  const kpiStats = useMemo(() => {
    const base =
      selectedSemesterId === 'all'
        ? exams
        : exams.filter((ex) => String(ex.hoc_ky_id) === String(selectedSemesterId));

    let openGates = 0;
    let upcomingOrLive = 0;
    let totalCandidates = 0;
    let checkedInTotal = 0;

    base.forEach((ex) => {
      const st = getExamStatus(ex);
      if (!st.isExpired) upcomingOrLive += 1;
      if (ex.is_active && !st.isExpired) openGates += 1;
      totalCandidates += Number(ex.total_candidates || 0);
      checkedInTotal += Number(ex.checked_in_count || 0);
    });

    return {
      total: base.length,
      openGates,
      upcomingOrLive,
      totalCandidates,
      checkedInTotal,
      checkinPct: totalCandidates > 0 ? Math.round((checkedInTotal / totalCandidates) * 100) : 0
    };
  }, [exams, selectedSemesterId]);

  // Filtered readiness cards for the Readiness Tracker panel
  const visibleReadinessCards = useMemo(() => {
    const opened = readinessList.filter((r) => r.class_count > 0);
    if (readinessTab === 'eligible') return opened.filter((r) => r.is_eligible);
    if (readinessTab === 'in_progress') return opened.filter((r) => !r.is_eligible);
    return opened;
  }, [readinessList, readinessTab]);

  // Modal eligible vs locked subjects
  const modalSubjectGroups = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    const list = modalReadinessList.filter((item) => {
      if (!q) return true;
      return `${item.ma_mon || ''} ${item.ten_mon || ''} ${item.ten_khoa || ''}`
        .toLowerCase()
        .includes(q);
    });
    return {
      eligible: list.filter((i) => i.is_eligible),
      inProgress: list.filter((i) => !i.is_eligible && i.class_count > 0),
      notOpened: list.filter((i) => i.class_count === 0)
    };
  }, [modalReadinessList, subjectSearch]);

  const selectedSubjectReadiness = useMemo(() => {
    if (!examForm.mon_hoc_id) return null;
    return modalReadinessList.find((r) => String(r.mon_hoc_id) === String(examForm.mon_hoc_id)) || null;
  }, [modalReadinessList, examForm.mon_hoc_id]);

  // Current 7 days of the selected week
  const weekDays = useMemo(() => {
    return WEEK_DAYS.map((d) => {
      const ymd = shiftYmd(weekAnchorYmd, d.offset);
      return {
        ...d,
        ymd,
        shortDate: formatShortDayMonth(ymd),
        isToday: ymd === todayYmd
      };
    });
  }, [weekAnchorYmd, todayYmd]);

  // Group filtered exams into week grid map
  const weekExamMap = useMemo(() => {
    const daySet = new Set(weekDays.map((d) => d.ymd));
    const map = {};
    let countInWeek = 0;

    filteredExams.forEach((ex) => {
      const ymd = toLocalYmd(ex.ngay_thi);
      if (!daySet.has(ymd)) return;
      countInWeek += 1;
      const shiftId = getShiftIdForExam(ex);
      const key = `${ymd}__${shiftId}`;
      if (!map[key]) map[key] = [];
      map[key].push(ex);
    });

    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => String(a.gio_bat_dau || '').localeCompare(String(b.gio_bat_dau || '')));
    });

    return { map, countInWeek };
  }, [filteredExams, weekDays]);

  // Số ca thi theo từng ngày trong tuần (dùng cho thanh chọn ngày trên điện thoại)
  const weekDayCounts = useMemo(() => {
    const counts = {};
    Object.entries(weekExamMap.map).forEach(([key, list]) => {
      const ymd = key.split('__')[0];
      counts[ymd] = (counts[ymd] || 0) + list.length;
    });
    return counts;
  }, [weekExamMap]);

  const activeMobileDay =
    weekDays.find((d) => d.ymd === mobileDayYmd) ||
    weekDays.find((d) => d.isToday) ||
    weekDays.find((d) => (weekDayCounts[d.ymd] || 0) > 0) ||
    weekDays[0];

  const nearestExamYmd = useMemo(() => {
    if (filteredExams.length === 0) return null;
    const sortedAsc = [...filteredExams]
      .filter((e) => e.ngay_thi)
      .sort((a, b) => toLocalYmd(a.ngay_thi).localeCompare(toLocalYmd(b.ngay_thi)));
    const upcoming = sortedAsc.find((e) => toLocalYmd(e.ngay_thi) >= todayYmd);
    if (upcoming) return toLocalYmd(upcoming.ngay_thi);
    const latest = sortedAsc[sortedAsc.length - 1];
    return latest ? toLocalYmd(latest.ngay_thi) : null;
  }, [filteredExams, todayYmd]);

  const roomSuggestions = useMemo(() => {
    const set = new Set(DEFAULT_ROOM_SUGGESTIONS);
    exams.forEach((e) => {
      if (e.phong_thi) set.add(String(e.phong_thi).trim());
    });
    return Array.from(set);
  }, [exams]);

  // Conflict checker for Create Exam Modal
  const createConflicts = useMemo(() => {
    if (!examForm.ngay_thi || !examForm.gio_bat_dau || !examForm.gio_ket_thuc) return [];
    const startA = timeToMinutes(examForm.gio_bat_dau);
    const endA = timeToMinutes(examForm.gio_ket_thuc);
    if (endA <= startA) return [];

    const roomA = String(examForm.phong_thi || '').trim().toLowerCase();
    const teacherA = examForm.giang_vien_id ? String(examForm.giang_vien_id) : '';
    const conflicts = [];

    exams.forEach((ex) => {
      if (toLocalYmd(ex.ngay_thi) !== examForm.ngay_thi) return;
      const startB = timeToMinutes(ex.gio_bat_dau);
      const endB = timeToMinutes(ex.gio_ket_thuc);
      const overlaps = startA < endB && endA > startB;
      if (!overlaps) return;

      const roomB = String(ex.phong_thi || '').trim().toLowerCase();
      if (roomA && roomB && roomA === roomB) {
        conflicts.push({
          type: 'room',
          text: `Trùng phòng ${ex.phong_thi} với môn "${ex.ten_mon}" (${toTimeInput(ex.gio_bat_dau)} – ${toTimeInput(ex.gio_ket_thuc)})`
        });
      }
      if (teacherA && ex.giang_vien_id && String(ex.giang_vien_id) === teacherA) {
        conflicts.push({
          type: 'teacher',
          text: `Trùng cán bộ coi thi ${ex.ten_giam_thi || ''} với môn "${ex.ten_mon}" tại ${ex.phong_thi} (${toTimeInput(ex.gio_bat_dau)} – ${toTimeInput(ex.gio_ket_thuc)})`
        });
      }
    });

    return conflicts;
  }, [exams, examForm.ngay_thi, examForm.gio_bat_dau, examForm.gio_ket_thuc, examForm.phong_thi, examForm.giang_vien_id]);

  const filteredTeachersForForm = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter((t) =>
      `${t.ma_gv || ''} ${t.ho_ten || ''}`.toLowerCase().includes(q)
    );
  }, [teachers, teacherSearch]);

  const assignedStudentIds = useMemo(() => {
    return new Set(candidates.map((c) => String(c.sinh_vien_id)));
  }, [candidates]);

  const filteredStudentsForAssign = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) =>
      `${st.ma_sv || ''} ${st.ho_ten || ''} ${st.ten_lop || ''}`.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter((c) =>
      `${c.so_bao_danh || ''} ${c.ma_sv || ''} ${c.ho_ten || ''} ${c.ten_lop || ''}`.toLowerCase().includes(q)
    );
  }, [candidates, candidateSearch]);

  // Handlers
  const handleSemesterFilterChange = (val) => {
    setSelectedSemesterId(val);
    if (val !== 'all') {
      const sem = semesters.find((s) => String(s.id) === String(val));
      if (sem?.ngay_bat_dau && sem?.ngay_ket_thuc) {
        const startYmd = toLocalYmd(sem.ngay_bat_dau);
        const endYmd = toLocalYmd(sem.ngay_ket_thuc);
        if (weekAnchorYmd < startYmd || weekAnchorYmd > endYmd) {
          const semExam = exams
            .filter((e) => String(e.hoc_ky_id) === String(val) && e.ngay_thi)
            .sort((a, b) => toLocalYmd(a.ngay_thi).localeCompare(toLocalYmd(b.ngay_thi)))[0];
          setWeekAnchorYmd(getMondayYmd(semExam ? toLocalYmd(semExam.ngay_thi) : startYmd));
        }
      }
    }
  };

  const openCreateExamModal = (prefill = null) => {
    const defaultSemId =
      prefill?.hoc_ky_id ||
      (selectedSemesterId !== 'all'
        ? selectedSemesterId
        : findActiveSemester(semesters)?.id || semesters[0]?.id || '');

    const chosenSem = semesters.find((s) => String(s.id) === String(defaultSemId));
    let targetDate = prefill?.ngay_thi || todayYmd;
    if (chosenSem?.ngay_bat_dau && chosenSem?.ngay_ket_thuc) {
      const sStart = toLocalYmd(chosenSem.ngay_bat_dau);
      const sEnd = toLocalYmd(chosenSem.ngay_ket_thuc);
      if (targetDate < sStart) targetDate = sStart;
      if (targetDate > sEnd) targetDate = sEnd;
    }

    const firstEligible = readinessList.find((r) => r.is_eligible);
    setCreateContextSlot(prefill?.fromCalendar ? prefill : null);
    setSubjectSearch('');
    setTeacherSearch('');
    setExamForm({
      mon_hoc_id: prefill?.mon_hoc_id || firstEligible?.mon_hoc_id || '',
      hoc_ky_id: defaultSemId,
      giang_vien_id: '',
      ngay_thi: targetDate,
      gio_bat_dau: prefill?.gio_bat_dau || '07:30',
      gio_ket_thuc: prefill?.gio_ket_thuc || '09:00',
      phong_thi: ''
    });
    setIsExamModalOpen(true);
  };

  const openSingleReschedule = (exam) => {
    setRescheduleState({ isOpen: true, mode: 'single', exam });
  };

  const openBulkReschedule = () => {
    setRescheduleState({ isOpen: true, mode: 'bulk', exam: null });
  };

  const openAssignModal = () => {
    const nextIdx = candidates.length + 1;
    const suggestedSbd = `SBD${String(nextIdx).padStart(3, '0')}`;
    const suggestedSeat = `Bàn ${String(nextIdx).padStart(2, '0')}`;
    const firstAvailable = students.find((st) => !assignedStudentIds.has(String(st.id))) || students[0];
    setStudentSearch('');
    setAssignForm({
      sinh_vien_id: firstAvailable?.id || '',
      so_bao_danh: suggestedSbd,
      vi_tri_ngoi: suggestedSeat
    });
    setIsAssignModalOpen(true);
  };

  const handleSelectExam = async (exam) => {
    setSelectedExam(exam);
    setCandidateSearch('');
    setLoadingCandidates(true);
    try {
      const res = await adminService.getExamCandidates(exam.id);
      if (res.success) setCandidates(res.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoadingCandidates(false);
      setTimeout(() => {
        candidatesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!examForm.mon_hoc_id || !examForm.hoc_ky_id || !examForm.ngay_thi || !examForm.phong_thi.trim()) {
      setNotice({ type: 'error', message: 'Vui lòng điền đầy đủ môn thi đủ điều kiện, học kỳ, ngày thi và phòng thi.' });
      return;
    }
    if (selectedSubjectReadiness && !selectedSubjectReadiness.is_eligible) {
      setNotice({
        type: 'error',
        message: `Môn "${selectedSubjectReadiness.ten_mon}" mới đạt ${selectedSubjectReadiness.completion_pct}%, chưa đủ ${readinessSummary.min_required_pct}% để tạo lịch thi.`
      });
      return;
    }
    if (timeToMinutes(examForm.gio_ket_thuc) <= timeToMinutes(examForm.gio_bat_dau)) {
      setNotice({ type: 'error', message: 'Giờ kết thúc phải lớn hơn giờ bắt đầu.' });
      return;
    }

    setSubmittingExam(true);
    try {
      const payload = {
        ...examForm,
        phong_thi: examForm.phong_thi.trim(),
        gio_bat_dau: toSqlTime(examForm.gio_bat_dau, '07:30:00'),
        gio_ket_thuc: toSqlTime(examForm.gio_ket_thuc, '09:00:00')
      };
      const res = await adminService.createExam(payload);
      if (res.success) {
        setNotice({ type: 'success', message: res.message || 'Tạo ca thi mới thành công!' });
        setIsExamModalOpen(false);
        setWeekAnchorYmd(getMondayYmd(payload.ngay_thi));
        await loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Lỗi tạo ca thi.' });
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleAssignCandidate = async (e) => {
    e.preventDefault();
    if (!selectedExam) return;
    try {
      const res = await adminService.assignCandidate(selectedExam.id, assignForm);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsAssignModalOpen(false);
        await Promise.all([handleSelectExam(selectedExam), loadData()]);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleToggleExamActive = async (examId) => {
    try {
      const res = await adminService.toggleExamActive(examId);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        loadData();
        if (selectedExam?.id === examId) {
          setSelectedExam((prev) => ({ ...prev, is_active: res.is_active }));
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const durationMinutes = Math.max(0, timeToMinutes(examForm.gio_ket_thuc) - timeToMinutes(examForm.gio_bat_dau));
  const examEarlierThanLastSession =
    selectedSubjectReadiness?.last_session_date &&
    examForm.ngay_thi &&
    examForm.ngay_thi < selectedSubjectReadiness.last_session_date;

  // DataView columns
  const columns = [
    {
      header: 'ID',
      accessor: 'id',
      mobile: 'hidden',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-500">#{row.id}</span>
      )
    },
    {
      header: 'Môn thi',
      accessor: 'ten_mon',
      mobile: 'title',
      mobileRender: (row) => (
        <div>
          <div className="text-[15px] font-bold text-slate-900 leading-snug">{row.ten_mon}</div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[13px] font-normal text-slate-500">
            {row.ma_mon && <span className="font-mono">{row.ma_mon}</span>}
            {Number(row.reschedule_count || 0) > 0 && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
                <CalendarClock size={11} /> Đã dời ({row.reschedule_count})
              </span>
            )}
          </div>
        </div>
      ),
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 text-sm">{row.ten_mon}</div>
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            {row.ma_mon && (
              <span className="text-[11px] font-mono font-semibold text-slate-500">{row.ma_mon}</span>
            )}
            {Number(row.reschedule_count || 0) > 0 && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold"
                title={row.last_reschedule_reason ? `Đã dời từ ${formatYmdVi(row.last_old_date)}: ${row.last_reschedule_reason}` : 'Ca thi đã được dời lịch'}
              >
                <CalendarClock size={10} /> Đã dời ({row.reschedule_count})
              </span>
            )}
          </div>
        </div>
      )
    },
    {
      header: 'Học kỳ',
      accessor: 'ten_hoc_ky',
      mobile: 'meta',
      render: (row) => (
        <span className="text-xs font-medium text-slate-600">{row.ten_hoc_ky}</span>
      )
    },
    {
      header: 'Ngày & Giờ thi',
      accessor: 'ngay_thi',
      mobile: 'meta',
      mobileLabel: 'Lịch thi',
      mobileRender: (row) => (
        <span>
          {formatYmdVi(toLocalYmd(row.ngay_thi))} · <span className="font-mono">{toTimeInput(row.gio_bat_dau)} – {toTimeInput(row.gio_ket_thuc)}</span>
        </span>
      ),
      render: (row) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
            <Calendar size={12} className="text-[#1B4498]" />
            {formatYmdVi(toLocalYmd(row.ngay_thi))}
          </div>
          <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
            <Clock size={11} />
            {toTimeInput(row.gio_bat_dau)} – {toTimeInput(row.gio_ket_thuc)}
          </div>
        </div>
      )
    },
    {
      header: 'Phòng thi',
      accessor: 'phong_thi',
      mobile: 'meta',
      mobileLabel: 'Phòng',
      mobileRender: (row) => <span className="font-semibold">{row.phong_thi || '—'}</span>,
      render: (row) => (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200">
          <MapPin size={12} className="text-[#1B4498]" />
          {row.phong_thi}
        </span>
      )
    },
    {
      header: 'Cán bộ coi thi',
      accessor: 'ten_giam_thi',
      mobile: 'meta',
      mobileLabel: 'Coi thi',
      render: (row) =>
        row.ten_giam_thi ? (
          <div className="text-xs font-semibold text-slate-700">{row.ten_giam_thi}</div>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold">
            Chưa phân công
          </span>
        )
    },
    {
      header: 'Trạng thái & Cổng',
      accessor: 'is_active',
      mobile: 'badge',
      mobileRender: (row) => {
        const st = getExamStatus(row);
        return (
          <div className="flex flex-col items-end gap-1">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}`}>
              {st.shortLabel}
            </span>
            {!st.isExpired && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  row.is_active
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {row.is_active ? <Unlock size={10} /> : <Lock size={10} />}
                {row.is_active ? 'Cổng mở' : 'Cổng khóa'}
              </span>
            )}
          </div>
        );
      },
      render: (row) => {
        const st = getExamStatus(row);
        return (
          <div className="flex flex-col gap-1">
            <span className={`inline-flex items-center w-fit px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}`}>
              {st.label}
            </span>
            {!st.isExpired && (
              <span
                className={`inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  row.is_active
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${row.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                {row.is_active ? 'Cổng đang mở' : 'Cổng đang khóa'}
              </span>
            )}
          </div>
        );
      }
    },
    {
      header: 'Thí sinh',
      accessor: 'checked_in_count',
      mobile: 'meta',
      mobileLabel: 'Check-in',
      mobileRender: (row) => {
        const checked = Number(row.checked_in_count || 0);
        const total = Number(row.total_candidates || 0);
        const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
        return (
          <span className="font-semibold">
            {checked}/{total} SV <span className="font-normal text-slate-500">({pct}%)</span>
          </span>
        );
      },
      render: (row) => {
        const checked = Number(row.checked_in_count || 0);
        const total = Number(row.total_candidates || 0);
        const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
        return (
          <div className="w-24">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
              <span>{checked}/{total}</span>
              <span className="text-slate-400">{pct}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1B4498] rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      }
    },
    {
      header: 'Thao tác',
      accessor: 'actions',
      mobile: 'actions',
      mobileActions: (row) => {
        const st = getExamStatus(row);
        return [
          { label: 'Xem & xếp thí sinh', icon: Users, onClick: () => handleSelectExam(row), primary: true },
          { label: 'Dời lịch thi', icon: CalendarClock, onClick: () => openSingleReschedule(row) },
          {
            label: st.isExpired
              ? 'Đã hết giờ thi (dùng Dời lịch)'
              : row.is_active
                ? 'Khóa cổng check-in'
                : 'Mở cổng check-in',
            icon: row.is_active && !st.isExpired ? Lock : Unlock,
            disabled: st.isExpired,
            onClick: () => !st.isExpired && handleToggleExamActive(row.id)
          },
          { label: 'Xem chi tiết & lịch sử dời', icon: Eye, onClick: () => setDetailExam(row) },
          { label: 'Chỉnh sửa ca thi', icon: Edit2, onClick: () => setEditExam(row) },
          { label: 'Xóa ca thi', icon: Trash2, onClick: () => setDeleteExam(row), tone: 'danger' }
        ];
      },
      render: (row) => {
        const st = getExamStatus(row);
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleSelectExam(row)}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Xem & Xếp thí sinh"
            >
              <Users size={13} /> Thí sinh
            </button>
            <button
              type="button"
              onClick={() => openSingleReschedule(row)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Dời ngày / lịch thi và gửi thông báo"
            >
              <CalendarClock size={13} /> Dời lịch
            </button>
            <button
              type="button"
              disabled={st.isExpired}
              onClick={() => !st.isExpired && handleToggleExamActive(row.id)}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                st.isExpired
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : row.is_active
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer'
              }`}
              title={st.isExpired ? 'Đã hết giờ thi (dùng Dời lịch để đổi sang ngày mới)' : row.is_active ? 'Khóa cổng check-in' : 'Mở cổng check-in'}
            >
              {row.is_active && !st.isExpired ? <Lock size={13} /> : <Unlock size={13} />}
            </button>
            <button
              type="button"
              onClick={() => setDetailExam(row)}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Xem chi tiết & Lịch sử dời lịch"
            >
              <Eye size={14} />
            </button>
            <button
              type="button"
              onClick={() => setEditExam(row)}
              className="p-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1B4498] cursor-pointer"
              title="Chỉnh sửa ca thi"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => setDeleteExam(row)}
              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 cursor-pointer"
              title="Xóa ca thi"
            >
              <Trash2 size={14} />
            </button>
          </div>
        );
      }
    }
  ];

  // Cấu hình thẻ ca thi cho Lịch tuần trên điện thoại (cùng handler với thẻ trong lưới desktop)
  const calendarMobileColumns = [
    { header: 'Môn thi', accessor: 'ten_mon', mobile: 'title', mobileRender: (row) => row.ten_mon },
    {
      header: 'Mã môn',
      accessor: 'ma_mon',
      mobile: 'subtitle',
      mobileRender: (row) => (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="font-mono">{row.ma_mon || `#${row.id}`}</span>
          {Number(row.reschedule_count || 0) > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
              <CalendarClock size={11} /> Đã dời ({row.reschedule_count})
            </span>
          )}
        </span>
      )
    },
    {
      header: 'Trạng thái',
      accessor: 'is_active',
      mobile: 'badge',
      mobileRender: (row) => {
        const st = getExamStatus(row);
        if (st.isExpired) {
          return (
            <span className="inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              Hết giờ
            </span>
          );
        }
        return row.is_active ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Mở cổng
          </span>
        ) : (
          <span className="inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#1B4498] border border-blue-100">
            Đã khóa
          </span>
        );
      }
    },
    {
      header: 'Giờ thi',
      accessor: 'gio_bat_dau',
      mobile: 'meta',
      mobileRender: (row) => (
        <span className="font-mono font-semibold">
          {toTimeInput(row.gio_bat_dau)} – {toTimeInput(row.gio_ket_thuc)}
        </span>
      )
    },
    {
      header: 'Phòng thi',
      accessor: 'phong_thi',
      mobile: 'meta',
      mobileLabel: 'Phòng',
      mobileRender: (row) => <span className="font-semibold">{row.phong_thi || '—'}</span>
    },
    {
      header: 'Cán bộ coi thi',
      accessor: 'ten_giam_thi',
      mobile: 'meta',
      mobileLabel: 'Coi thi',
      mobileRender: (row) =>
        row.ten_giam_thi ? row.ten_giam_thi : <span className="font-semibold text-amber-600">Chưa gán CBCT</span>
    },
    {
      header: 'Thí sinh',
      accessor: 'checked_in_count',
      mobile: 'meta',
      mobileLabel: 'Check-in',
      mobileRender: (row) => {
        const checked = Number(row.checked_in_count || 0);
        const total = Number(row.total_candidates || 0);
        const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
        return (
          <span className="font-semibold">
            {checked}/{total} SV <span className="font-normal text-slate-500">({pct}%)</span>
          </span>
        );
      }
    },
    {
      header: 'Thao tác',
      accessor: 'actions',
      mobile: 'actions',
      mobileActions: (row) => {
        const st = getExamStatus(row);
        return [
          { label: 'Xếp thí sinh', icon: Users, onClick: () => handleSelectExam(row), primary: true },
          { label: 'Dời lịch thi', icon: CalendarClock, onClick: () => openSingleReschedule(row) },
          !st.isExpired && {
            label: row.is_active ? 'Khóa cổng check-in' : 'Mở cổng check-in',
            icon: row.is_active ? Lock : Unlock,
            onClick: () => handleToggleExamActive(row.id)
          },
          { label: 'Xem chi tiết', icon: Eye, onClick: () => setDetailExam(row) },
          { label: 'Chỉnh sửa ca thi', icon: Edit2, onClick: () => setEditExam(row) },
          { label: 'Xóa ca thi', icon: Trash2, onClick: () => setDeleteExam(row), tone: 'danger' }
        ].filter(Boolean);
      }
    }
  ];

  // Cấu hình thẻ thí sinh trên điện thoại
  const candidateMobileColumns = [
    { header: 'Họ và Tên', accessor: 'ho_ten', mobile: 'title' },
    {
      header: 'SBD',
      accessor: 'so_bao_danh',
      mobile: 'subtitle',
      mobileRender: (c) => (
        <span>
          <span className="font-mono font-bold text-[#1B4498]">{c.so_bao_danh}</span>
          <span className="mx-1.5">·</span>
          <span className="font-mono">{c.ma_sv}</span>
        </span>
      )
    },
    {
      header: 'Check-in',
      accessor: 'trang_thai',
      mobile: 'badge',
      mobileRender: (c) => (
        <span
          className={`inline-flex items-center text-[11px] px-2 py-0.5 rounded-full font-semibold border ${
            c.trang_thai === 'checkin'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : c.trang_thai === 'suspicious'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}
        >
          {c.trang_thai === 'checkin' ? 'Đã Check-in' : c.trang_thai === 'suspicious' ? 'Nghi vấn' : 'Chưa Check-in'}
        </span>
      )
    },
    { header: 'Lớp', accessor: 'ten_lop', mobile: 'meta', mobileRender: (c) => c.ten_lop || '—' },
    {
      header: 'Vị trí ngồi',
      accessor: 'vi_tri_ngoi',
      mobile: 'meta',
      mobileLabel: 'Chỗ ngồi',
      mobileRender: (c) => <span className="font-mono font-semibold">{c.vi_tri_ngoi || '—'}</span>
    },
    {
      header: 'Face AI',
      accessor: 'has_face_registered',
      mobile: 'meta',
      mobileRender: (c) =>
        c.has_face_registered ? (
          <span className="inline-flex items-center gap-1 font-semibold text-[#1B4498]">
            <CheckCircle2 size={13} /> Đã có Face
          </span>
        ) : (
          <span className="text-slate-500">Chưa đăng ký</span>
        )
    }
  ];

  const renderListItem = (row) => {
    const st = getExamStatus(row);
    return (
      <div
        key={row.id}
        className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-xl border border-slate-200/90 hover:border-blue-300 transition-colors"
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B4498] border border-blue-100 flex items-center justify-center shrink-0">
            <CalendarCheck size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900 text-sm">{row.ten_mon}</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}`}>
                {st.label}
              </span>
              {Number(row.reschedule_count || 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  <CalendarClock size={11} /> Đã dời ({row.reschedule_count})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
              <span className="flex items-center gap-1">
                <Calendar size={13} /> {formatYmdVi(toLocalYmd(row.ngay_thi))}
              </span>
              <span className="flex items-center gap-1 font-mono">
                <Clock size={13} /> {toTimeInput(row.gio_bat_dau)} – {toTimeInput(row.gio_ket_thuc)}
              </span>
              <span className="flex items-center gap-1 font-semibold text-slate-700">
                <MapPin size={13} /> {row.phong_thi}
              </span>
              <span className="flex items-center gap-1">
                <UserCheck size={13} /> {row.ten_giam_thi || 'Chưa phân công'}
              </span>
              <span className="flex items-center gap-1 font-semibold text-[#1B4498]">
                <Users size={13} /> {row.checked_in_count || 0}/{row.total_candidates || 0} SV
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleSelectExam(row)}
            className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Users size={14} /> Thí sinh
          </button>
          <button
            type="button"
            onClick={() => openSingleReschedule(row)}
            className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <CalendarClock size={14} /> Dời lịch
          </button>
          <button
            type="button"
            disabled={st.isExpired}
            onClick={() => !st.isExpired && handleToggleExamActive(row.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
              st.isExpired
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : row.is_active
                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer'
            }`}
          >
            {row.is_active && !st.isExpired ? <Lock size={14} /> : <Unlock size={14} />}
            {st.isExpired ? 'Hết giờ' : row.is_active ? 'Khóa cổng' : 'Mở cổng'}
          </button>
          <button
            type="button"
            onClick={() => setDetailExam(row)}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <Eye size={14} />
          </button>
          <button
            type="button"
            onClick={() => setEditExam(row)}
            className="p-2 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1B4498] cursor-pointer"
          >
            <Edit2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => setDeleteExam(row)}
            className="p-2 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    );
  };

  const renderBoxItem = (row) => {
    const st = getExamStatus(row);
    const checked = Number(row.checked_in_count || 0);
    const total = Number(row.total_candidates || 0);
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;

    return (
      <div
        key={row.id}
        className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md hover:border-blue-200 transition-all"
      >
        <div>
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                {row.ma_mon || `#${row.id}`}
              </span>
              {Number(row.reschedule_count || 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                  <CalendarClock size={10} /> Đã dời
                </span>
              )}
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.badgeClass}`}>
              {st.label}
            </span>
          </div>
          <h4 className="text-base font-bold text-slate-900 leading-snug mb-1">{row.ten_mon}</h4>
          <p className="text-xs text-slate-500 mb-3">{row.ten_hoc_ky}</p>

          <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs text-slate-600 border border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar size={13} className="text-[#1B4498] shrink-0" />
              <span className="font-semibold text-slate-800">{formatYmdVi(toLocalYmd(row.ngay_thi))}</span>
              <span className="text-slate-400">•</span>
              <span className="font-mono">{toTimeInput(row.gio_bat_dau)} – {toTimeInput(row.gio_ket_thuc)}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={13} className="text-[#1B4498] shrink-0" />
              <span className="font-semibold text-slate-800">{row.phong_thi}</span>
            </div>
            <div className="flex items-center gap-2">
              <UserCheck size={13} className="text-slate-400 shrink-0" />
              <span className={row.ten_giam_thi ? 'text-slate-700 font-medium' : 'text-amber-600 font-semibold'}>
                {row.ten_giam_thi || 'Chưa phân công cán bộ coi thi'}
              </span>
            </div>
          </div>

          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-semibold text-slate-600 mb-1">
              <span>Tiến độ Check-in Face AI</span>
              <span className="text-[#1B4498] font-bold">{checked}/{total} SV ({pct}%)</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#1B4498] rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectExam(row)}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Users size={13} /> Thí sinh
            </button>
            <button
              type="button"
              onClick={() => openSingleReschedule(row)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <CalendarClock size={13} /> Dời lịch
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDetailExam(row)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Xem chi tiết"
            >
              <Eye size={14} />
            </button>
            <button
              type="button"
              onClick={() => setEditExam(row)}
              className="p-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1B4498] cursor-pointer"
              title="Chỉnh sửa"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => setDeleteExam(row)}
              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 cursor-pointer"
              title="Xóa"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const weekEndYmd = shiftYmd(weekAnchorYmd, 6);
  const hasActiveFilters = statusFilter !== 'all' || searchQuery.trim() !== '';

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5 animate-fade-in">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      {/* Header + View Switcher + Primary CTAs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#1B4498] text-white flex items-center justify-center shadow-sm shadow-[#1B4498]/25 shrink-0">
            <CalendarDays size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Quản lý Lịch thi & Ca thi
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Theo dõi tiến độ môn học (≥ {readinessSummary.min_required_pct}% mới tạo lịch thi), xếp lịch tuần và dời ngày/lịch thi linh hoạt
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented View Toggle */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid size={15} />
              Lịch thi tuần
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon size={15} />
              Danh sách Ca thi
            </button>
          </div>

          <button
            type="button"
            onClick={openBulkReschedule}
            className="inline-flex items-center gap-2 py-2.5 px-3.5 min-h-[44px] md:min-h-0 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer"
          >
            <CalendarClock size={16} />
            <span>Dời lịch hàng loạt</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateExamModal(null)}
            className="inline-flex items-center gap-2 py-2.5 px-4 min-h-[44px] md:min-h-0 bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm shadow-[#1B4498]/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Tạo Ca thi mới</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Môn sẵn sàng thi</p>
            <p className="text-2xl font-black text-[#1B4498] mt-1">
              {readinessSummary.eligible_count}
              <span className="text-sm font-semibold text-slate-400">
                /{readinessSummary.eligible_count + readinessSummary.in_progress_count}
              </span>
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Đạt ≥ {readinessSummary.min_required_pct}% tiến độ buổi học
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] border border-blue-100 flex items-center justify-center shrink-0">
            <BookOpenCheck size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tổng số ca thi</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{kpiStats.total}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {kpiStats.upcomingOrLive} ca sắp & đang diễn ra
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <CalendarCheck size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Cổng đang mở</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{kpiStats.openGates}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Cho phép SV check-in AI</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <Unlock size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Check-in Thí sinh</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {kpiStats.checkedInTotal}
              <span className="text-sm font-semibold text-slate-400">/{kpiStats.totalCandidates}</span>
            </p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
              Đạt {kpiStats.checkinPct}% tổng lượt xếp thi
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
        </div>
      </div>

      {/* SUBJECT READINESS TRACKER PANEL (Theo dõi tiến độ môn học gần xong mới cho tạo lịch thi) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setReadinessPanelOpen((p) => !p)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setReadinessPanelOpen((p) => !p);
          }}
          className="px-4 sm:px-5 py-3.5 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1B4498] border border-blue-200/80 flex items-center justify-center shrink-0">
              <GraduationCap size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Theo dõi tiến độ Môn học sẵn sàng xếp lịch thi
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {readinessSummary.eligible_count} đủ điều kiện (≥ {readinessSummary.min_required_pct}%)
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  {readinessSummary.in_progress_count} đang học (chưa đủ)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Quy chế đào tạo: Chỉ môn học đã hoàn thành từ {readinessSummary.min_required_pct}% tiến độ buổi học trở lên (học gần xong) mới được phép tạo lịch thi.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {readinessPanelOpen ? 'Thu gọn' : 'Mở rộng'}
            </span>
            {readinessPanelOpen ? <ChevronUp size={17} className="text-slate-500" /> : <ChevronDown size={17} className="text-slate-500" />}
          </div>
        </div>

        {readinessPanelOpen && (
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-nowrap md:flex-wrap overflow-x-auto md:overflow-visible w-full md:w-auto pb-1 md:pb-0">
                {[
                  { id: 'eligible', label: `Sẵn sàng xếp lịch thi (${readinessSummary.eligible_count})` },
                  { id: 'in_progress', label: `Đang học — Chưa đủ (${readinessSummary.in_progress_count})` },
                  { id: 'opened', label: `Tất cả môn đang mở lớp (${readinessSummary.eligible_count + readinessSummary.in_progress_count})` }
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setReadinessTab(t.id)}
                    className={`px-3 py-1.5 min-h-[44px] md:min-h-0 shrink-0 whitespace-nowrap md:whitespace-normal rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      readinessTab === t.id
                        ? 'bg-[#1B4498] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleReadinessCards.length === 0 ? (
              <div className="py-6 px-4 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
                {readinessTab === 'eligible'
                  ? `Hiện chưa có môn học nào trong học kỳ đạt ngưỡng ≥ ${readinessSummary.min_required_pct}% tiến độ buổi học.`
                  : 'Không có môn học nào trong nhóm này.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {visibleReadinessCards.map((item) => {
                  const isCompleted = item.readiness_status === 'COMPLETED';
                  const isEligible = item.is_eligible;
                  return (
                    <div
                      key={item.mon_hoc_id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-all ${
                        isEligible
                          ? 'bg-white border-blue-200/80 hover:border-[#1B4498] shadow-sm'
                          : 'bg-slate-50/70 border-slate-200/80'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {item.ma_mon}
                          </span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={10} /> Hoàn thành
                            </span>
                          ) : isEligible ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                              Gần xong • Sẵn sàng
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Lock size={10} /> Chưa đủ {item.min_required_pct}%
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                            {item.ten_mon}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                            <span>{item.class_count} lớp HP</span>
                            <span>•</span>
                            <span>{item.enrolled_students} SV</span>
                            {item.existing_exam_count > 0 && (
                              <>
                                <span>•</span>
                                <span className="font-semibold text-emerald-700">
                                  Đã xếp {item.existing_exam_count} ca
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                            <span className="text-slate-600">
                              Tiến độ: {item.total_completed_sessions}/{item.total_target_sessions} buổi
                            </span>
                            <span
                              className={`font-bold ${
                                isCompleted
                                  ? 'text-emerald-700'
                                  : isEligible
                                    ? 'text-[#1B4498]'
                                    : 'text-amber-700'
                              }`}
                            >
                              {item.completion_pct}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isCompleted
                                  ? 'bg-emerald-500'
                                  : isEligible
                                    ? 'bg-[#1B4498]'
                                    : 'bg-amber-400'
                              }`}
                              style={{ width: `${item.completion_pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                            <span>
                              {item.last_session_date
                                ? `Buổi cuối: ${formatYmdVi(item.last_session_date)}`
                                : 'Chưa có ngày học'}
                            </span>
                            {item.remaining_sessions > 0 && (
                              <span>Còn {item.remaining_sessions} buổi</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isEligible ? (
                        <button
                          type="button"
                          onClick={() =>
                            openCreateExamModal({
                              mon_hoc_id: item.mon_hoc_id,
                              hoc_ky_id: selectedSemesterId !== 'all' ? selectedSemesterId : item.classes[0]?.hoc_ky_id,
                              ngay_thi: item.suggested_exam_date
                            })
                          }
                          className="w-full py-2 px-3 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Plus size={14} /> Tạo lịch thi môn này
                        </button>
                      ) : (
                        <div className="w-full py-1.5 px-2.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500 text-center flex items-center justify-center gap-1">
                          <Lock size={11} /> Cần hoàn thành thêm để mở tạo lịch
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unified Smart Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Semester + Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="sm:w-72 shrink-0">
              <select
                value={selectedSemesterId}
                onChange={(e) => handleSemesterFilterChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] cursor-pointer"
              >
                <option value="all">Tất cả Học kỳ ({exams.length} ca thi)</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatSemesterOptionLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh theo môn thi, mã môn, phòng thi, cán bộ coi thi..."
                className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Right: Status Filter Pills */}
          <div className="flex items-center gap-1.5 flex-nowrap md:flex-wrap overflow-x-auto md:overflow-visible pb-1 md:pb-0">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'open', label: 'Đang mở cổng' },
              { id: 'upcoming', label: 'Sắp & Đang thi' },
              { id: 'expired', label: 'Đã hết giờ' }
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 shrink-0 whitespace-nowrap rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
                className="px-2.5 py-1.5 min-h-[44px] md:min-h-0 shrink-0 whitespace-nowrap rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer"
                title="Đặt lại bộ lọc"
              >
                <RotateCcw size={12} /> Xóa lọc
              </button>
            )}
          </div>
        </div>

        {/* Week Navigation Bar (Calendar Mode only) */}
        {viewMode === 'calendar' && (
          <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setWeekAnchorYmd((prev) => shiftYmd(prev, -7))}
                  className="p-2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-[#1B4498] transition-colors cursor-pointer"
                  title="Tuần trước"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekAnchorYmd(getMondayYmd(todayYmd))}
                  className="px-3 py-1.5 min-h-[44px] md:min-h-0 text-xs font-bold text-slate-700 hover:bg-white hover:text-[#1B4498] rounded-lg transition-colors cursor-pointer"
                >
                  Tuần này
                </button>
                <button
                  type="button"
                  onClick={() => setWeekAnchorYmd((prev) => shiftYmd(prev, 7))}
                  className="p-2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-[#1B4498] transition-colors cursor-pointer"
                  title="Tuần sau"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-blue-50/70 border border-blue-100 text-xs sm:text-sm font-bold text-[#1B4498] flex items-center gap-2">
                <Calendar size={15} />
                <span>
                  {formatYmdVi(weekAnchorYmd)} – {formatYmdVi(weekEndYmd)}
                </span>
              </div>

              <input
                type="date"
                value={weekAnchorYmd}
                onChange={(e) => {
                  if (e.target.value) setWeekAnchorYmd(getMondayYmd(e.target.value));
                }}
                title="Chọn ngày để nhảy đến tuần tương ứng"
                className="px-2.5 py-1.5 min-h-[44px] md:min-h-0 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-[#1B4498] cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                <span className={`w-2 h-2 rounded-full ${weekExamMap.countInWeek > 0 ? 'bg-[#1B4498]' : 'bg-slate-400'}`} />
                {weekExamMap.countInWeek} ca thi trong tuần
              </span>

              {weekExamMap.countInWeek === 0 && nearestExamYmd && (
                <button
                  type="button"
                  onClick={() => setWeekAnchorYmd(getMondayYmd(nearestExamYmd))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1B4498] font-bold border border-blue-200 transition-colors cursor-pointer"
                >
                  <Sparkles size={13} />
                  Đến tuần có ca thi ({formatYmdVi(nearestExamYmd)})
                  <ArrowRight size={13} />
                </button>
              )}

              <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                Bấm ô trống để xếp lịch • Bấm biểu tượng đồng hồ trên thẻ để dời lịch
              </span>
            </div>
          </div>
        )}
      </div>

      {/* MAIN CONTENT: WEEKLY CALENDAR OR DATAVIEW */}
      {viewMode === 'calendar' ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {loading && exams.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-4 border-[#1B4498] border-t-transparent mb-2" />
              <p className="text-sm font-semibold">Đang tải lịch thi...</p>
            </div>
          ) : (
            <>
            {/* Mobile: chọn ngày + danh sách ca thi trong ngày (thay cho lưới 7 cột) */}
            <div className="md:hidden">
              <div
                className="flex flex-nowrap gap-2 overflow-x-auto px-3 py-3 border-b border-slate-200 snap-x"
                role="tablist"
                aria-label="Chọn ngày trong tuần"
              >
                {weekDays.map((day) => {
                  const active = day.ymd === activeMobileDay?.ymd;
                  const count = weekDayCounts[day.ymd] || 0;
                  return (
                    <button
                      key={day.ymd}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMobileDayYmd(day.ymd)}
                      className={`shrink-0 snap-start min-w-[64px] min-h-[60px] px-2 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1B4498] border-[#1B4498] text-white'
                          : day.isToday
                            ? 'bg-blue-50 border-blue-200 text-[#1B4498]'
                            : 'bg-white border-slate-200 text-slate-700 active:bg-slate-50'
                      }`}
                    >
                      <span className="text-[13px] font-bold leading-none">{day.short}</span>
                      <span className={`text-[11px] font-mono ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                        {day.shortDate}
                      </span>
                      <span
                        className={`text-[10px] font-semibold leading-none ${
                          active ? 'text-white' : count > 0 ? 'text-[#1B4498]' : 'text-slate-400'
                        }`}
                      >
                        {count > 0 ? `${count} ca` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeMobileDay && (
                <div className="p-3 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 text-[15px] font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>
                        {activeMobileDay.label}, {formatYmdVi(activeMobileDay.ymd)}
                      </span>
                      {activeMobileDay.isToday && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1B4498] border border-blue-200 text-[11px] font-bold">
                          Hôm nay
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-[13px] text-slate-500">
                      {weekDayCounts[activeMobileDay.ymd] || 0} ca thi
                    </span>
                  </div>

                  {EXAM_SHIFTS.map((shift) => {
                    const shiftExams = weekExamMap.map[`${activeMobileDay.ymd}__${shift.id}`] || [];
                    return (
                      <section key={shift.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-slate-900">
                              {shift.name} <span className="font-normal text-slate-500">· {shift.sub}</span>
                            </div>
                            <div className="text-[12px] font-mono font-semibold text-[#1B4498]">{shift.range}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openCreateExamModal({
                                fromCalendar: true,
                                ngay_thi: activeMobileDay.ymd,
                                gio_bat_dau: shift.start,
                                gio_ket_thuc: shift.end,
                                shiftName: shift.name
                              })
                            }
                            className="shrink-0 h-11 px-3 rounded-xl border border-dashed border-slate-300 text-[#1B4498] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer active:bg-blue-50"
                          >
                            <Plus size={16} />
                            {shiftExams.length === 0 ? 'Xếp ca thi' : 'Thêm phòng'}
                          </button>
                        </div>
                        {shiftExams.length > 0 && (
                          <MobileCardList columns={calendarMobileColumns} data={shiftExams} keyField="id" />
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1060px] border-collapse table-fixed">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="w-32 bg-slate-50/90 p-3 text-left border-r border-slate-200 sticky left-0 z-10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                        Khung Ca thi
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">5 ca tiêu chuẩn</span>
                    </th>
                    {weekDays.map((day) => (
                      <th
                        key={day.ymd}
                        className={`p-3 text-center border-r last:border-r-0 border-slate-200 transition-colors ${
                          day.isToday
                            ? 'bg-[#1B4498] text-white'
                            : 'bg-slate-50/80 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-xs font-extrabold uppercase tracking-wide">
                            {day.label}
                          </span>
                          {day.isToday && (
                            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                              Hôm nay
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-xs font-mono mt-0.5 ${
                            day.isToday ? 'text-blue-100 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {day.shortDate}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200">
                  {EXAM_SHIFTS.map((shift) => (
                    <tr key={shift.id} className="align-top">
                      {/* Left Shift Header */}
                      <td className="p-3 bg-slate-50/90 border-r border-slate-200 sticky left-0 z-10">
                        <div className="font-bold text-xs text-slate-900">{shift.name}</div>
                        <div className="text-[11px] font-mono font-semibold text-[#1B4498] mt-0.5">
                          {shift.range}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{shift.sub}</div>
                      </td>

                      {/* 7 Day Cells */}
                      {weekDays.map((day) => {
                        const cellKey = `${day.ymd}__${shift.id}`;
                        const cellExams = weekExamMap.map[cellKey] || [];
                        return (
                          <td
                            key={cellKey}
                            className={`p-2 border-r last:border-r-0 border-slate-200/80 min-h-[124px] transition-colors ${
                              day.isToday ? 'bg-blue-50/25' : 'bg-white'
                            }`}
                          >
                            <div className="flex flex-col gap-2 min-h-[108px]">
                              {cellExams.map((ex) => {
                                const st = getExamStatus(ex);
                                const checked = Number(ex.checked_in_count || 0);
                                const total = Number(ex.total_candidates || 0);
                                const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
                                const isSelected = selectedExam?.id === ex.id;

                                const accentBorder = st.isExpired
                                  ? 'border-l-slate-300 bg-slate-50/70'
                                  : ex.is_active
                                    ? 'border-l-emerald-500 bg-white'
                                    : 'border-l-[#1B4498] bg-white';

                                return (
                                  <div
                                    key={ex.id}
                                    className={`group rounded-xl border border-slate-200/90 border-l-[3.5px] p-2.5 shadow-sm hover:shadow-md transition-all ${accentBorder} ${
                                      isSelected ? 'ring-2 ring-[#1B4498]/35 border-[#1B4498]' : ''
                                    }`}
                                  >
                                    {/* Card Top: Code + Gate Status */}
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 truncate max-w-[74px]">
                                        {ex.ma_mon || `#${ex.id}`}
                                      </span>
                                      {st.isExpired ? (
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-600 shrink-0">
                                          Hết giờ
                                        </span>
                                      ) : ex.is_active ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                          Mở cổng
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-50 text-[#1B4498] border border-blue-100 shrink-0">
                                          Đã khóa
                                        </span>
                                      )}
                                    </div>

                                    {Number(ex.reschedule_count || 0) > 0 && (
                                      <div
                                        className="mb-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9.5px] font-bold"
                                        title={ex.last_reschedule_reason ? `Đã dời từ ${formatYmdVi(ex.last_old_date)}: ${ex.last_reschedule_reason}` : 'Ca thi đã dời lịch'}
                                      >
                                        <CalendarClock size={9.5} /> Đã dời lịch ({ex.reschedule_count})
                                      </div>
                                    )}

                                    {/* Subject Name */}
                                    <button
                                      type="button"
                                      onClick={() => setDetailExam(ex)}
                                      className="text-left text-xs font-bold text-slate-900 hover:text-[#1B4498] line-clamp-2 leading-snug mb-1.5 cursor-pointer w-full"
                                      title={ex.ten_mon}
                                    >
                                      {ex.ten_mon}
                                    </button>

                                    {/* Metadata */}
                                    <div className="space-y-0.5 text-[11px] text-slate-500">
                                      <div className="flex items-center gap-1 font-mono text-slate-700 font-semibold">
                                        <Clock size={11} className="text-slate-400 shrink-0" />
                                        {toTimeInput(ex.gio_bat_dau)} – {toTimeInput(ex.gio_ket_thuc)}
                                      </div>
                                      <div className="flex items-center gap-1 truncate">
                                        <MapPin size={11} className="text-[#1B4498] shrink-0" />
                                        <span className="font-semibold text-slate-700 truncate">{ex.phong_thi}</span>
                                      </div>
                                      <div className="flex items-center gap-1 truncate">
                                        <UserCheck size={11} className="text-slate-400 shrink-0" />
                                        <span
                                          className={`truncate ${
                                            ex.ten_giam_thi ? 'text-slate-600' : 'text-amber-600 font-semibold'
                                          }`}
                                        >
                                          {ex.ten_giam_thi || 'Chưa gán CBCT'}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Candidate progress */}
                                    <div className="mt-2 pt-1.5 border-t border-slate-100">
                                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 mb-1">
                                        <span className="inline-flex items-center gap-1">
                                          <Users size={10} /> {checked}/{total} SV
                                        </span>
                                        <span>{pct}%</span>
                                      </div>
                                      <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className={`h-full rounded-full ${
                                            ex.is_active && !st.isExpired ? 'bg-emerald-500' : 'bg-[#1B4498]'
                                          }`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>

                                    {/* Quick Action Bar */}
                                    <div className="mt-2 flex items-center justify-between gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleSelectExam(ex)}
                                        className="flex-1 py-1 px-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                                        title="Quản lý & Xếp thí sinh"
                                      >
                                        <Users size={11} /> SV
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => openSingleReschedule(ex)}
                                        className="p-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/70 cursor-pointer transition-colors"
                                        title="Dời ngày / lịch thi"
                                      >
                                        <CalendarClock size={12} />
                                      </button>

                                      {!st.isExpired && (
                                        <button
                                          type="button"
                                          onClick={() => handleToggleExamActive(ex.id)}
                                          className={`p-1 rounded-lg cursor-pointer transition-colors ${
                                            ex.is_active
                                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-600'
                                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                          }`}
                                          title={ex.is_active ? 'Khóa cổng check-in' : 'Mở cổng check-in'}
                                        >
                                          {ex.is_active ? <Lock size={12} /> : <Unlock size={12} />}
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => setEditExam(ex)}
                                        className="p-1 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-[#1B4498] cursor-pointer transition-colors"
                                        title="Chỉnh sửa ca thi"
                                      >
                                        <Edit2 size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteExam(ex)}
                                        className="p-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer transition-colors"
                                        title="Xóa ca thi"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              {/* Quick Add Slot Button */}
                              <button
                                type="button"
                                onClick={() =>
                                  openCreateExamModal({
                                    fromCalendar: true,
                                    ngay_thi: day.ymd,
                                    gio_bat_dau: shift.start,
                                    gio_ket_thuc: shift.end,
                                    shiftName: shift.name
                                  })
                                }
                                className={`w-full rounded-xl border border-dashed transition-all flex items-center justify-center gap-1 cursor-pointer ${
                                  cellExams.length === 0
                                    ? 'flex-1 min-h-[100px] border-slate-200/80 text-slate-300 hover:border-[#1B4498]/50 hover:bg-blue-50/40 hover:text-[#1B4498]'
                                    : 'py-1.5 border-slate-200 text-slate-400 hover:border-[#1B4498]/50 hover:bg-blue-50/40 hover:text-[#1B4498] text-[11px] font-semibold'
                                }`}
                                title={`Thêm ca thi mới vào ${day.label} (${day.shortDate}) - ${shift.name}`}
                              >
                                <Plus size={14} />
                                <span className="text-[11px] font-semibold">
                                  {cellExams.length === 0 ? 'Xếp ca thi' : 'Thêm phòng'}
                                </span>
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {/* Calendar Legend Footer */}
          <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="hidden md:flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm border-l-4 border-emerald-500 bg-white border border-slate-200" />
                Đang mở cổng Check-in AI
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm border-l-4 border-[#1B4498] bg-white border border-slate-200" />
                Sắp thi (Cổng đang khóa)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm border-l-4 border-slate-300 bg-slate-50 border border-slate-200" />
                Đã hết giờ thi
              </span>
            </div>
            <span className="font-medium text-slate-400">
              Hiển thị {filteredExams.length} ca thi phù hợp bộ lọc
            </span>
          </div>
        </div>
      ) : (
        <DataView
          title="Danh sách Ca thi chi tiết"
          subtitle="Chuyển đổi linh hoạt giữa Bảng, Danh sách và Thẻ lưới — đồng bộ bộ lọc học kỳ ở trên"
          data={filteredExams}
          columns={columns}
          renderListItem={renderListItem}
          renderBoxItem={renderBoxItem}
          searchKeys={['ten_mon', 'ma_mon', 'phong_thi', 'ten_hoc_ky', 'ten_giam_thi']}
          searchPlaceholder="Lọc nhanh trong bảng..."
        />
      )}

      {/* Selected Exam Candidates Panel */}
      {selectedExam && (
        <div
          ref={candidatesSectionRef}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] border border-blue-200 flex items-center justify-center shrink-0">
                <Users size={19} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg text-slate-900 font-bold leading-snug">
                  Danh sách Thí sinh: {selectedExam.ten_mon}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-0.5">
                  <span className="font-semibold text-slate-700">Phòng {selectedExam.phong_thi}</span>
                  <span>•</span>
                  <span>{formatYmdVi(toLocalYmd(selectedExam.ngay_thi))}</span>
                  <span>•</span>
                  <span className="font-mono">
                    {toTimeInput(selectedExam.gio_bat_dau)} – {toTimeInput(selectedExam.gio_ket_thuc)}
                  </span>
                  <span>•</span>
                  <span className="font-bold text-[#1B4498]">{candidates.length} thí sinh</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-auto">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={candidateSearch}
                  onChange={(e) => setCandidateSearch(e.target.value)}
                  placeholder="Tìm SBD, Mã SV, Họ tên..."
                  className="pl-8 pr-3 py-2 min-h-[44px] sm:min-h-0 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-[#1B4498] w-full sm:w-52"
                />
              </div>

              <button
                type="button"
                onClick={openAssignModal}
                className="flex-1 sm:flex-none justify-center min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Plus size={15} /> Xếp Thí sinh
              </button>
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {loadingCandidates ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                Đang tải danh sách thí sinh...
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <Users size={34} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-semibold text-slate-600">
                  {candidates.length === 0
                    ? 'Chưa có thí sinh nào được xếp vào ca thi này.'
                    : 'Không tìm thấy thí sinh khớp từ khóa.'}
                </p>
                {candidates.length === 0 && (
                  <p className="text-xs text-slate-400 mt-1">
                    Bấm "Xếp Thí sinh" để gán sinh viên và cấp số báo danh (SBD).
                  </p>
                )}
              </div>
            ) : (
              <>
              <div className="md:hidden">
                <MobileCardList columns={candidateMobileColumns} data={filteredCandidates} keyField="sinh_vien_id" />
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 uppercase text-[11px] font-bold tracking-wider">
                      <th className="py-2.5 px-3">SBD</th>
                      <th className="py-2.5 px-3">Mã SV</th>
                      <th className="py-2.5 px-3">Họ và Tên</th>
                      <th className="py-2.5 px-3">Lớp</th>
                      <th className="py-2.5 px-3">Vị trí ngồi</th>
                      <th className="py-2.5 px-3">Face AI</th>
                      <th className="py-2.5 px-3">Check-in</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCandidates.map((c) => (
                      <tr key={c.sinh_vien_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-[#1B4498]">
                          {c.so_bao_danh}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700">{c.ma_sv}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900">{c.ho_ten}</td>
                        <td className="py-3 px-3 text-slate-600">{c.ten_lop || '---'}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                            {c.vi_tri_ngoi || '---'}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {c.has_face_registered ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1B4498] border border-blue-100">
                              <CheckCircle2 size={11} /> Đã có Face
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500">
                              Chưa đăng ký
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                              c.trang_thai === 'checkin'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : c.trang_thai === 'suspicious'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {c.trang_thai === 'checkin'
                              ? 'Đã Check-in'
                              : c.trang_thai === 'suspicious'
                                ? 'Nghi vấn'
                                : 'Chưa Check-in'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tạo Ca Thi Mới (Chỉ cho chọn môn đã học gần xong >= 75%) */}
      <Modal
        isOpen={isExamModalOpen}
        onClose={() => setIsExamModalOpen(false)}
        title="Tạo Ca thi mới"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateExam} className="space-y-4">
          {/* Selected Calendar Slot Banner */}
          {createContextSlot && (
            <div className="rounded-xl bg-blue-50/80 border border-blue-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#1B4498] text-white flex items-center justify-center shrink-0">
                  <Calendar size={17} />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#1B4498]">
                    Vị trí đã chọn trên Lịch thi tuần
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    {getVietnameseWeekday(examForm.ngay_thi)} ({formatYmdVi(examForm.ngay_thi)}) •{' '}
                    {createContextSlot.shiftName || 'Ca thi'}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#1B4498] text-white font-mono text-xs font-bold">
                {examForm.gio_bat_dau} – {examForm.gio_ket_thuc}
              </span>
            </div>
          )}

          {/* Semester + Eligible Subject */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Học kỳ <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={examForm.hoc_ky_id}
                onChange={(e) => setExamForm({ ...examForm, hoc_ky_id: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-medium sm:mt-[34px]"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatSemesterOptionLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Môn thi đủ điều kiện <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] font-bold text-emerald-700">
                  {modalSubjectGroups.eligible.length} môn đủ ≥ {readinessSummary.min_required_pct}%
                </span>
              </div>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  placeholder="Lọc nhanh mã môn hoặc tên môn..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1B4498]"
                />
              </div>
              <select
                required
                value={examForm.mon_hoc_id}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  const meta = modalReadinessList.find((r) => String(r.mon_hoc_id) === String(chosenId));
                  setExamForm((prev) => ({
                    ...prev,
                    mon_hoc_id: chosenId,
                    ngay_thi: !createContextSlot && meta?.suggested_exam_date ? meta.suggested_exam_date : prev.ngay_thi
                  }));
                }}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-medium"
              >
                <option value="">
                  {modalSubjectGroups.eligible.length > 0
                    ? '-- Chọn môn học đã gần xong --'
                    : '-- Học kỳ này chưa có môn đạt ≥ 75% --'}
                </option>
                {modalSubjectGroups.eligible.length > 0 && (
                  <optgroup label={`✅ Đủ điều kiện xếp lịch thi (≥ ${readinessSummary.min_required_pct}% tiến độ)`}>
                    {modalSubjectGroups.eligible.map((item) => (
                      <option key={item.mon_hoc_id} value={item.mon_hoc_id}>
                        [{item.ma_mon}] {item.ten_mon} ({item.completion_pct}% • {item.total_completed_sessions}/{item.total_target_sessions} buổi)
                      </option>
                    ))}
                  </optgroup>
                )}
                {modalSubjectGroups.inProgress.length > 0 && (
                  <optgroup label={`🔒 Đang học — Chưa đủ ${readinessSummary.min_required_pct}% (Bị khóa)`}>
                    {modalSubjectGroups.inProgress.map((item) => (
                      <option key={item.mon_hoc_id} value={item.mon_hoc_id} disabled>
                        [{item.ma_mon}] {item.ten_mon} — Mới học {item.completion_pct}% ({item.total_completed_sessions}/{item.total_target_sessions} buổi)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          {/* Selected Subject Readiness Proof Banner */}
          {selectedSubjectReadiness ? (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-emerald-900">
                    Đủ điều kiện xếp lịch thi ({selectedSubjectReadiness.completion_pct}% — {selectedSubjectReadiness.total_completed_sessions}/{selectedSubjectReadiness.total_target_sessions} buổi)
                  </span>
                  <div className="text-[11px] text-emerald-800/80">
                    {selectedSubjectReadiness.class_count} lớp học phần • {selectedSubjectReadiness.enrolled_students} SV theo học
                    {selectedSubjectReadiness.last_session_date && (
                      <> • Buổi học cuối: <strong>{formatYmdVi(selectedSubjectReadiness.last_session_date)}</strong></>
                    )}
                  </div>
                </div>
              </div>
              {selectedSubjectReadiness.suggested_exam_date && (
                <button
                  type="button"
                  onClick={() =>
                    setExamForm((p) => ({ ...p, ngay_thi: selectedSubjectReadiness.suggested_exam_date }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
                >
                  Gợi ý: {formatYmdVi(selectedSubjectReadiness.suggested_exam_date)}
                </button>
              )}
            </div>
          ) : (
            modalSubjectGroups.eligible.length === 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <Lock size={15} className="shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Học kỳ này chưa có môn học nào hoàn thành tối thiểu <strong>{readinessSummary.min_required_pct}%</strong> tiến độ buổi học. Hệ thống tạm khóa tạo lịch thi cho các môn chưa học gần xong.
                </span>
              </div>
            )
          )}

          {/* Date + Room */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(() => {
              const chosenSem = semesters.find((s) => String(s.id) === String(examForm.hoc_ky_id));
              return (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Ngày thi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={chosenSem?.ngay_bat_dau ? toLocalYmd(chosenSem.ngay_bat_dau) : undefined}
                    max={chosenSem?.ngay_ket_thuc ? toLocalYmd(chosenSem.ngay_ket_thuc) : undefined}
                    value={examForm.ngay_thi}
                    onChange={(e) => setExamForm({ ...examForm, ngay_thi: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-medium"
                  />
                  {chosenSem?.ngay_bat_dau && chosenSem?.ngay_ket_thuc && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Khung {chosenSem.ten_hoc_ky}: {formatYmdVi(chosenSem.ngay_bat_dau)} – {formatYmdVi(chosenSem.ngay_ket_thuc)}
                    </p>
                  )}
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Phòng thi <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  list="smartedu-exam-rooms"
                  placeholder="vd: P.Thi 401 - Nhà B1"
                  value={examForm.phong_thi}
                  onChange={(e) => setExamForm({ ...examForm, phong_thi: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 placeholder-slate-400 font-medium"
                />
                <datalist id="smartedu-exam-rooms">
                  {roomSuggestions.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {examEarlierThanLastSession && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>
                Lưu ý: Ngày thi ({formatYmdVi(examForm.ngay_thi)}) đang sớm hơn buổi học cuối dự kiến của môn ({formatYmdVi(selectedSubjectReadiness.last_session_date)}).
              </span>
            </div>
          )}

          {/* Quick Shift Presets + Native Time Pickers */}
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Chọn nhanh Khung ca thi
              </span>
              {durationMinutes > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1B4498] border border-blue-100 text-[11px] font-bold">
                  Thời lượng: {durationMinutes} phút
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXAM_SHIFTS.map((sh) => {
                const isActiveShift =
                  examForm.gio_bat_dau === sh.start && examForm.gio_ket_thuc === sh.end;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() =>
                      setExamForm((p) => ({
                        ...p,
                        gio_bat_dau: sh.start,
                        gio_ket_thuc: sh.end
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                      isActiveShift
                        ? 'bg-[#1B4498] text-white border-[#1B4498] shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#1B4498]/50 hover:text-[#1B4498]'
                    }`}
                  >
                    {sh.name} ({sh.start}–{sh.end})
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Giờ bắt đầu <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={examForm.gio_bat_dau}
                  onChange={(e) => setExamForm({ ...examForm, gio_bat_dau: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Giờ kết thúc <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={examForm.gio_ket_thuc}
                  onChange={(e) => setExamForm({ ...examForm, gio_ket_thuc: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-mono font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Proctor / Teacher Picker */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Cán bộ coi thi / Điểm danh ca thi
              </label>
              <span className="text-[11px] text-slate-400">
                {filteredTeachersForForm.length} giảng viên
              </span>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Tìm nhanh theo mã GV hoặc họ tên..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1B4498]"
              />
            </div>
            <select
              value={examForm.giang_vien_id}
              onChange={(e) => setExamForm({ ...examForm, giang_vien_id: e.target.value })}
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] text-slate-800 font-medium"
            >
              <option value="">-- Chưa phân công cán bộ coi thi --</option>
              {filteredTeachersForForm.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ho_ten} ({t.ma_gv})
                </option>
              ))}
            </select>
          </div>

          {/* Real-time Conflict Warning */}
          {createConflicts.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-amber-800">
                <AlertTriangle size={15} className="shrink-0" />
                Phát hiện cảnh báo trùng lịch thi ({createConflicts.length})
              </div>
              <ul className="list-disc pl-5 space-y-1 text-amber-800">
                {createConflicts.map((c, idx) => (
                  <li key={idx}>{c.text}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsExamModalOpen(false)}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submittingExam || !examForm.mon_hoc_id}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B4498] hover:bg-[#15367A] active:scale-[0.99] rounded-xl shadow-sm shadow-[#1B4498]/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              <Plus size={16} />
              {submittingExam ? 'Đang tạo ca thi...' : 'Lưu & Tạo Ca thi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Xếp Thí Sinh */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title={`Xếp Thí sinh vào Ca thi: ${selectedExam?.ten_mon || ''}`}
      >
        <form onSubmit={handleAssignCandidate} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Chọn Sinh viên <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {filteredStudentsForAssign.length} sinh viên
              </span>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Tìm nhanh theo Mã SV, Họ tên hoặc Lớp..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1B4498]"
              />
            </div>
            <select
              required
              value={assignForm.sinh_vien_id}
              onChange={(e) => setAssignForm({ ...assignForm, sinh_vien_id: e.target.value })}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
            >
              {filteredStudentsForAssign.map((st) => {
                const alreadyIn = assignedStudentIds.has(String(st.id));
                return (
                  <option key={st.id} value={st.id}>
                    {st.ho_ten} ({st.ma_sv}) - {st.ten_lop || 'Chưa có lớp'} {alreadyIn ? '✓ Đã xếp' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Số báo danh (SBD) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="vd: SBD001"
                value={assignForm.so_bao_danh}
                onChange={(e) => setAssignForm({ ...assignForm, so_bao_danh: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] font-mono font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Vị trí ngồi thi
              </label>
              <input
                type="text"
                placeholder="vd: Bàn 01"
                value={assignForm.vi_tri_ngoi}
                onChange={(e) => setAssignForm({ ...assignForm, vi_tri_ngoi: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAssignModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer font-semibold text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white font-semibold text-sm cursor-pointer shadow-sm"
            >
              Xác nhận xếp chỗ
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Dời ngày / Dời lịch thi (Đơn lẻ & Hàng loạt) */}
      <ExamRescheduleModal
        isOpen={rescheduleState.isOpen}
        mode={rescheduleState.mode}
        exam={rescheduleState.exam}
        exams={exams}
        semesters={semesters}
        teachers={teachers}
        selectedSemesterId={selectedSemesterId}
        onClose={() => setRescheduleState({ isOpen: false, mode: 'single', exam: null })}
        onSuccess={(msg, jumpDate) => {
          setNotice({ type: 'success', message: msg || 'Dời lịch thi thành công!' });
          if (jumpDate) {
            setWeekAnchorYmd(getMondayYmd(jumpDate));
          }
          loadData();
        }}
      />

      {/* 3 Popups: Details, Edit, Delete */}
      <ExamDetailModal
        isOpen={Boolean(detailExam)}
        exam={detailExam}
        onClose={() => setDetailExam(null)}
        onEdit={(ex) => setEditExam(ex)}
        onReschedule={(ex) => openSingleReschedule(ex)}
      />

      <ExamEditModal
        isOpen={Boolean(editExam)}
        exam={editExam}
        exams={exams}
        subjects={subjects}
        semesters={semesters}
        teachers={teachers}
        onClose={() => setEditExam(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Cập nhật ca thi thành công!' });
          loadData();
        }}
      />

      <ExamDeleteModal
        isOpen={Boolean(deleteExam)}
        exam={deleteExam}
        onClose={() => setDeleteExam(null)}
        onSuccess={() => {
          setNotice({ type: 'success', message: 'Đã xóa ca thi thành công!' });
          loadData();
          if (selectedExam?.id === deleteExam?.id) {
            setSelectedExam(null);
          }
        }}
      />
    </div>
  );
}
