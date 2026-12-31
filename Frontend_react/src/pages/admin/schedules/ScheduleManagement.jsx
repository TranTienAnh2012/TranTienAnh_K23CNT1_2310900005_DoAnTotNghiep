import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { adminService } from '../../../services/adminService';
import {
  toLocalYmd,
  getTodayLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel,
  findActiveSemester,
  getSemesterTimeMeta,
  parseCohortMeta
} from '../../../utils/semesterUtils';
import DataView from '../../../components/common/DataView';
import Modal from '../../../components/common/Modal';
import Notification from '../../../components/common/Notification';
import CourseSearchSelect from '../../../components/common/CourseSearchSelect';
import FallbackApprovalPanel from '../../../components/attendance/FallbackApprovalPanel';
import { MobileCardList } from '../../../components/common/MobileRecordCard';
import toast from '../../../utils/notify';
import {
  Calendar,
  Clock,
  MapPin,
  BookOpenCheck,
  Plus,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Trash2,
  Edit2,
  CalendarDays,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Search,
  Users,
  Building2,
  ChevronLeft,
  ChevronRight,
  Copy,
  PlusCircle,
  Check,
  Layers,
  CalendarRange,
  CheckSquare,
  Table as TableIcon,
  LayoutGrid,
  Unlock,
  Bell,
  ShieldCheck
} from 'lucide-react';

export default function ScheduleManagement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [classes, setClasses] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  // Yêu cầu mở lại cổng điểm danh từ Giảng viên
  const [reopenRequests, setReopenRequests] = useState([]);
  const [reopenDurationMap, setReopenDurationMap] = useState({});
  const [processingReopenId, setProcessingReopenId] = useState(null);
  const highlightReopenSessionId = searchParams.get('reopenSessionId');

  // Yêu cầu duyệt điểm danh sự cố Camera (Giảng viên & Sinh viên)
  const [fallbackRequests, setFallbackRequests] = useState([]);
  const highlightFallbackId = searchParams.get('fallbackRequestId');

  // Filters
  const [selectedFacultyId, setSelectedFacultyId] = useState('all');
  const [selectedCohort, setSelectedCohort] = useState('all');
  const [selectedClassId, setSelectedClassId] = useState('all');
  const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get('courseId') || 'all');
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || '');
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');

  // Các ca học chuẩn tiêu chuẩn của trường
  const STANDARD_SHIFTS = [
    { label: 'Ca 1 (07:00 - 09:15)', name: 'Ca 1', start: '07:00', end: '09:15' },
    { label: 'Ca 1b (07:30 - 10:00)', name: 'Ca 1b', start: '07:30', end: '10:00' },
    { label: 'Ca 2 (09:30 - 11:45)', name: 'Ca 2', start: '09:30', end: '11:45' },
    { label: 'Ca 2b (09:15 - 11:45)', name: 'Ca 2b', start: '09:15', end: '11:45' },
    { label: 'Ca 2c (10:00 - 12:30)', name: 'Ca 2c', start: '10:00', end: '12:30' },
    { label: 'Ca 3 (13:00 - 15:15)', name: 'Ca 3', start: '13:00', end: '15:15' },
    { label: 'Ca 3b (13:30 - 15:30)', name: 'Ca 3b', start: '13:30', end: '15:30' },
    { label: 'Ca 4 (15:30 - 17:45)', name: 'Ca 4', start: '15:30', end: '17:45' },
    { label: 'Ca 4b (15:00 - 17:45)', name: 'Ca 4b', start: '15:00', end: '17:45' },
    { label: 'Ca 5 (18:00 - 20:15)', name: 'Ca 5', start: '18:00', end: '20:15' },
    { label: 'Ca 6 (20:30 - 22:45)', name: 'Ca 6', start: '20:30', end: '22:45' }
  ];

  const extractTimeFromCaHoc = (caHocStr) => {
    let start = '07:00';
    let end = '09:15';
    if (caHocStr) {
      const match = String(caHocStr).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
      if (match) {
        start = `${match[1].padStart(2, '0')}:${match[2]}`;
        end = `${match[3].padStart(2, '0')}:${match[4]}`;
      }
    }
    return { start, end };
  };

  const formatCaHoc = (caHoc) => {
    if (!caHoc || caHoc === 0 || caHoc === '0') {
      return 'Ca 1 (07:00 - 09:15)';
    }
    return String(caHoc);
  };

  // Bảng màu cho các môn học trên Lưới Tuần
  const COURSE_COLORS = [
    { bg: 'bg-blue-50', border: 'border-blue-300', text: 'text-blue-800', tag: 'bg-blue-600', lightBorder: 'border-blue-200' },
    { bg: 'bg-emerald-50', border: 'border-emerald-300', text: 'text-emerald-800', tag: 'bg-emerald-600', lightBorder: 'border-emerald-200' },
    { bg: 'bg-purple-50', border: 'border-purple-300', text: 'text-purple-800', tag: 'bg-purple-600', lightBorder: 'border-purple-200' },
    { bg: 'bg-amber-50', border: 'border-amber-300', text: 'text-amber-800', tag: 'bg-amber-600', lightBorder: 'border-amber-200' },
    { bg: 'bg-rose-50', border: 'border-rose-300', text: 'text-rose-800', tag: 'bg-rose-600', lightBorder: 'border-rose-200' },
    { bg: 'bg-cyan-50', border: 'border-cyan-300', text: 'text-cyan-800', tag: 'bg-cyan-600', lightBorder: 'border-cyan-200' },
    { bg: 'bg-indigo-50', border: 'border-indigo-300', text: 'text-indigo-800', tag: 'bg-indigo-600', lightBorder: 'border-indigo-200' },
    { bg: 'bg-teal-50', border: 'border-teal-300', text: 'text-teal-800', tag: 'bg-teal-600', lightBorder: 'border-teal-200' }
  ];

  const getCourseColor = (courseId) => {
    if (!courseId) return COURSE_COLORS[0];
    const hash = String(courseId).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return COURSE_COLORS[hash % COURSE_COLORS.length];
  };

  // Bảng màu phân định theo Khoa để tránh nhầm lẫn giữa các khoa
  const FACULTY_COLOR_MAP = [
    { bg: 'bg-blue-50/90', border: 'border-blue-400', text: 'text-blue-900', badge: 'bg-blue-600 text-white', lightBadge: 'bg-blue-100 text-blue-800 border-blue-200' },
    { bg: 'bg-amber-50/90', border: 'border-amber-400', text: 'text-amber-900', badge: 'bg-amber-600 text-white', lightBadge: 'bg-amber-100 text-amber-800 border-amber-200' },
    { bg: 'bg-emerald-50/90', border: 'border-emerald-400', text: 'text-emerald-900', badge: 'bg-emerald-600 text-white', lightBadge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    { bg: 'bg-purple-50/90', border: 'border-purple-400', text: 'text-purple-900', badge: 'bg-purple-600 text-white', lightBadge: 'bg-purple-100 text-purple-800 border-purple-200' },
    { bg: 'bg-rose-50/90', border: 'border-rose-400', text: 'text-rose-900', badge: 'bg-rose-600 text-white', lightBadge: 'bg-rose-100 text-rose-800 border-rose-200' },
    { bg: 'bg-cyan-50/90', border: 'border-cyan-400', text: 'text-cyan-900', badge: 'bg-cyan-600 text-white', lightBadge: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
    { bg: 'bg-indigo-50/90', border: 'border-indigo-400', text: 'text-indigo-900', badge: 'bg-indigo-600 text-white', lightBadge: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
    { bg: 'bg-teal-50/90', border: 'border-teal-400', text: 'text-teal-900', badge: 'bg-teal-600 text-white', lightBadge: 'bg-teal-100 text-teal-800 border-teal-200' }
  ];

  const getFacultyColor = (facultyId) => {
    if (!facultyId) return FACULTY_COLOR_MAP[0];
    const num = Number(facultyId);
    if (!isNaN(num)) {
      return FACULTY_COLOR_MAP[Math.abs(num) % FACULTY_COLOR_MAP.length];
    }
    const hash = String(facultyId).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return FACULTY_COLOR_MAP[hash % FACULTY_COLOR_MAP.length];
  };

  // Helper tính ngày Thứ Hai đầu tuần
  const getMondayOfWeek = (d) => {
    const date = new Date(d);
    const day = date.getDay(); // 0: CN, 1: T2, ..., 6: T7
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(date.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  };

  // Helper tính 7 ngày trong tuần từ Thứ Hai đến Chủ Nhật
  const getDaysOfWeek = (baseDate) => {
    const monday = getMondayOfWeek(baseDate);
    const days = [];
    const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
    for (let i = 0; i < 7; i++) {
      const nextDate = new Date(monday);
      nextDate.setDate(monday.getDate() + i);
      const yyyy = nextDate.getFullYear();
      const mm = String(nextDate.getMonth() + 1).padStart(2, '0');
      const dd = String(nextDate.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      days.push({
        dateStr,
        dayIndex: i === 6 ? 8 : i + 2, // 2: Thứ 2, 3: Thứ 3, ..., 7: Thứ 7, 8: CN
        dayName: dayNames[i],
        shortDate: `${dd}/${mm}`,
        fullDateFormatted: `${dayNames[i]}, ${dd}/${mm}/${yyyy}`,
        isToday: getTodayLocalYmd() === dateStr
      });
    }
    return days;
  };

  // 6 ca học tiêu chuẩn trên lưới tuần
  const WEEKLY_GRID_SHIFTS = [
    { key: 'Ca 1', label: 'Ca 1 (07:00 - 09:15)', time: '07:00 - 09:15', start: '07:00', end: '09:15' },
    { key: 'Ca 2', label: 'Ca 2 (09:30 - 11:45)', time: '09:30 - 11:45', start: '09:30', end: '11:45' },
    { key: 'Ca 3', label: 'Ca 3 (13:00 - 15:15)', time: '13:00 - 15:15', start: '13:00', end: '15:15' },
    { key: 'Ca 4', label: 'Ca 4 (15:30 - 17:45)', time: '15:30 - 17:45', start: '15:30', end: '17:45' },
    { key: 'Ca 5', label: 'Ca 5 (18:00 - 20:15)', time: '18:00 - 20:15', start: '18:00', end: '20:15' },
    { key: 'Ca 6', label: 'Ca 6 (20:30 - 22:45)', time: '20:30 - 22:45', start: '20:30', end: '22:45' }
  ];

  const getShiftKey = (caHocStr) => {
    if (!caHocStr) return 'Ca 1';
    const s = String(caHocStr).toLowerCase();
    if (s.includes('ca 1') || s.includes('07:00') || s.includes('07:30')) return 'Ca 1';
    if (s.includes('ca 2') || s.includes('09:15') || s.includes('09:30') || s.includes('10:00')) return 'Ca 2';
    if (s.includes('ca 3') || s.includes('13:00') || s.includes('13:30')) return 'Ca 3';
    if (s.includes('ca 4') || s.includes('15:00') || s.includes('15:30')) return 'Ca 4';
    if (s.includes('ca 5') || s.includes('18:00')) return 'Ca 5';
    if (s.includes('ca 6') || s.includes('20:30')) return 'Ca 6';
    return 'Ca 1';
  };

  // Modal Thêm buổi học & Thiết kế Lịch tuần đa môn
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createModalMode, setCreateModalMode] = useState('weekly'); // 'weekly' (Thiết kế tuần nhiều môn) hoặc 'single' (Thêm 1 buổi)
  const [modalFacultyId, setModalFacultyId] = useState('all'); // Khoa áp dụng cho modal thêm lịch
  const [modalClassId, setModalClassId] = useState('all'); // Lớp sinh hoạt áp dụng cho modal thêm lịch
  const [weekBaseDate, setWeekBaseDate] = useState(getTodayLocalYmd());
  const [repeatWeeks, setRepeatWeeks] = useState(1); // 1 = chỉ tuần này, 4, 8, 15 tuần
  const [weeklySlots, setWeeklySlots] = useState([
    {
      id: 'slot-1',
      lop_hoc_phan_id: '',
      dayOfWeek: 2, // 2 = Thứ 2
      ca_hoc: 'Ca 1 (07:00 - 09:15)',
      gio_bat_dau: '07:00',
      gio_ket_thuc: '09:15',
      phong_hoc: '',
      ghi_chu: ''
    }
  ]);

  const [createForm, setCreateForm] = useState({
    lop_hoc_phan_id: '',
    ngay_hoc: getTodayLocalYmd(),
    ca_hoc: 'Ca 1 (07:00 - 09:15)',
    gio_bat_dau: '07:00',
    gio_ket_thuc: '09:15',
    phong_hoc: '',
    ghi_chu: ''
  });

  // Modal Tạo lịch tự động theo tuần
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({
    lop_hoc_phan_id: '',
    ngay_bat_dau: getTodayLocalYmd(),
    thu_trong_tuan: 2, // Thứ 2
    so_buoi: '',
    ca_hoc: 'Ca 1 (07:00 - 09:15)',
    gio_bat_dau: '07:00',
    gio_ket_thuc: '09:15',
    phong_hoc: ''
  });

  // Modal Sửa buổi học
  const [editSession, setEditSession] = useState(null);
  const [editForm, setEditForm] = useState({
    lop_hoc_phan_id: '',
    ngay_hoc: '',
    ca_hoc: 'Ca 1 (07:00 - 09:15)',
    gio_bat_dau: '07:00',
    gio_ket_thuc: '09:15',
    phong_hoc: '',
    ghi_chu: '',
    is_active: true,
    reopen_duration_minutes: 45
  });

  // Trích xuất ghi chú văn bản thuần (ẩn JSON hệ thống teacher_attendance / reopen_request khỏi ô nhập)
  const extractPlainSessionNote = (raw) => {
    if (!raw) return '';
    if (typeof raw === 'object') return String(raw.note || raw.text || '').trim();
    const str = String(raw).trim();
    if (str.startsWith('{') && str.endsWith('}')) {
      try {
        const parsed = JSON.parse(str);
        return String(parsed?.note || parsed?.text || '').trim();
      } catch {
        return str;
      }
    }
    return str;
  };

  // Modal Chi tiết buổi học
  const [detailSession, setDetailSession] = useState(null);

  // Chế độ xem trang chính: 'calendar' (Thời khóa biểu & Lịch tuần) hoặc 'dataview' (Danh sách DataView)
  const [pageViewMode, setPageViewMode] = useState('calendar');
  const [calendarWeekDate, setCalendarWeekDate] = useState(getTodayLocalYmd());

  // UI điện thoại: ngày đang chọn trong lịch tuần (2 = Thứ 2 ... 8 = Chủ Nhật), mặc định là hôm nay
  const [mobileDayIndex, setMobileDayIndex] = useState(() => {
    const wd = new Date().getDay();
    return wd === 0 ? 8 : wd + 1;
  });
  // UI điện thoại: ngày đang chọn trong bảng xem trước lịch tuần của modal thiết kế lịch
  const [mobilePreviewDayIndex, setMobilePreviewDayIndex] = useState(2);

  // Điều hướng tuần cho Lịch hiển thị trên trang chính
  const handleCalendarWeekOffset = (days) => {
    if (days === 0) {
      setCalendarWeekDate(getTodayLocalYmd());
      return;
    }
    const [y, m, d] = calendarWeekDate.split('-').map(Number);
    const cur = new Date(y, m - 1, d);
    cur.setDate(cur.getDate() + days);
    setCalendarWeekDate(toLocalYmd(cur));
  };

  // 7 ngày của tuần đang xem trên giao diện chính
  const currentWeekDays = React.useMemo(() => {
    return getDaysOfWeek(calendarWeekDate);
  }, [calendarWeekDate]);

  // Lọc các buổi học thuộc tuần đang xem
  const sessionsInCurrentWeek = React.useMemo(() => {
    if (!sessions || sessions.length === 0) return [];
    const startDate = currentWeekDays[0]?.dateStr;
    const endDate = currentWeekDays[6]?.dateStr;
    return sessions.filter((s) => {
      const sDate = s.ngay_hoc ? String(s.ngay_hoc).substring(0, 10) : '';
      return sDate >= startDate && sDate <= endDate;
    });
  }, [sessions, currentWeekDays]);

  // Học kỳ đang chọn & kiểm tra tuần/ngày có thuộc khung học kỳ không
  const selectedSemesterObj = React.useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return null;
    return semesters.find((s) => String(s.id) === String(selectedSemesterId)) || null;
  }, [semesters, selectedSemesterId]);

  const activeSemesterObj = React.useMemo(() => findActiveSemester(semesters), [semesters]);

  const isDateOutsideSelectedSemester = (dateStr) => {
    if (!selectedSemesterObj || !dateStr) return false;
    const semStart = toLocalYmd(selectedSemesterObj.ngay_bat_dau);
    const semEnd = toLocalYmd(selectedSemesterObj.ngay_ket_thuc);
    if (!semStart || !semEnd) return false;
    return dateStr < semStart || dateStr > semEnd;
  };

  const isWeekOutsideSelectedSemester = React.useMemo(() => {
    if (!selectedSemesterObj || currentWeekDays.length < 7) return false;
    const semStart = toLocalYmd(selectedSemesterObj.ngay_bat_dau);
    const semEnd = toLocalYmd(selectedSemesterObj.ngay_ket_thuc);
    if (!semStart || !semEnd) return false;
    return currentWeekDays[6].dateStr < semStart || currentWeekDays[0].dateStr > semEnd;
  }, [selectedSemesterObj, currentWeekDays]);

  // Chuyển học kỳ -> tự động đồng bộ tuần hiển thị & form thêm lịch vào đúng khung thời gian của học kỳ đó (kể cả năm cũ hoặc năm sau!)
  const handleSemesterChange = (newSemesterId) => {
    setSelectedSemesterId(newSemesterId);
    setSelectedCourseId('all');
    if (newSemesterId === 'all') {
      const today = getTodayLocalYmd();
      setCalendarWeekDate(today);
      setWeekBaseDate(today);
      return;
    }
    const targetSem = semesters.find((s) => String(s.id) === String(newSemesterId));
    if (!targetSem) return;
    const meta = getSemesterTimeMeta(targetSem);
    const targetDate = meta.isCurrentByDate ? getTodayLocalYmd() : (meta.start || getTodayLocalYmd());
    setCalendarWeekDate(targetDate);
    setWeekBaseDate(targetDate);
    setCreateForm((prev) => ({ ...prev, ngay_hoc: targetDate }));
    setBulkForm((prev) => ({ ...prev, ngay_bat_dau: targetDate }));
  };

  // Thêm nhanh buổi học tại ô trống của ngày & ca (loại trừ Chủ Nhật và ngày ngoài khung học kỳ đang chọn)
  const handleQuickAddSessionAt = (dateStr, shiftObj, dayInfo) => {
    // Không cho phép thêm vào Chủ Nhật
    if (dayInfo?.dayIndex === 8 || dayInfo?.dayName === 'Chủ Nhật') {
      setNotice({ type: 'warning', message: 'Chủ Nhật là ngày nghỉ của trường, không thể xếp lịch học!' });
      return;
    }

    if (isDateOutsideSelectedSemester(dateStr)) {
      setNotice({
        type: 'warning',
        message: `Ngày ${formatYmdVi(dateStr)} nằm ngoài khung thời gian của ${selectedSemesterObj.ten_hoc_ky} (${selectedSemesterObj.nam_hoc}: ${formatYmdVi(selectedSemesterObj.ngay_bat_dau)} – ${formatYmdVi(selectedSemesterObj.ngay_ket_thuc)}).`
      });
      return;
    }

    const defaultCourse = filteredCoursesForFilter[0] || courses[0];
    const shiftLabel = (typeof shiftObj === 'object' && shiftObj?.label) ? shiftObj.label : String(shiftObj || 'Ca 1 (07:00 - 09:15)');
    const { start: parsedStart, end: parsedEnd } = extractTimeFromCaHoc(shiftLabel);
    const shiftStart = (typeof shiftObj === 'object' && shiftObj?.start) ? shiftObj.start : parsedStart;
    const shiftEnd = (typeof shiftObj === 'object' && shiftObj?.end) ? shiftObj.end : parsedEnd;

    setCreateForm({
      lop_hoc_phan_id: selectedCourseId !== 'all' ? selectedCourseId : (defaultCourse?.id || ''),
      ngay_hoc: dateStr,
      ca_hoc: shiftLabel,
      gio_bat_dau: shiftStart,
      gio_ket_thuc: shiftEnd,
      phong_hoc: defaultCourse?.phong_hoc_mac_dinh || 'P401',
      ghi_chu: '',
      dayName: dayInfo?.dayName || '',
      shortDate: dayInfo?.shortDate || '',
      isFromGrid: true
    });
    setModalFacultyId(selectedFacultyId);
    setModalClassId(selectedClassId);
    setCreateModalMode('single');
    setIsCreateModalOpen(true);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, semRes, fRes, clRes, cohortRes] = await Promise.all([
        adminService.getCourses(),
        adminService.getSemesters(),
        adminService.getFaculties(),
        adminService.getClasses(),
        adminService.getCohorts().catch(() => ({ success: false, data: [] }))
      ]);

      if (cRes.success) setCourses(cRes.data);

      let initialSemesterId = selectedSemesterId;
      if (semRes.success) {
        setSemesters(semRes.data);
        if (selectedSemesterId === 'all' && semRes.data.length > 0) {
          const activeSem = findActiveSemester(semRes.data);
          if (activeSem) {
            initialSemesterId = String(activeSem.id);
            setSelectedSemesterId(initialSemesterId);
            const meta = getSemesterTimeMeta(activeSem);
            const targetDate = meta.isCurrentByDate ? getTodayLocalYmd() : (meta.start || getTodayLocalYmd());
            setCalendarWeekDate(targetDate);
            setWeekBaseDate(targetDate);
          }
        }
      }

      let initialFacultyId = selectedFacultyId;
      if (fRes && fRes.success) {
        setFaculties(fRes.data);
        // Mặc định hiển thị Khoa đầu tiên để lịch của từng khoa tách biệt rõ ràng, không bị dồn cục
        if (!searchParams.get('facultyId') && selectedFacultyId === 'all' && fRes.data.length > 0) {
          initialFacultyId = String(fRes.data[0].id);
          setSelectedFacultyId(initialFacultyId);
        }
      }
      if (clRes && clRes.success) setClasses(clRes.data);
      if (cohortRes && cohortRes.success) setCohorts(cohortRes.data || []);

      const initParams = {};
      if (initialFacultyId !== 'all') initParams.facultyId = initialFacultyId;
      if (initialSemesterId !== 'all') initParams.semesterId = initialSemesterId;
      await fetchSessions(initParams);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const fetchSessions = async (overrideParams = {}) => {
    try {
      const params = { ...overrideParams };
      if (!params.courseId && selectedCourseId !== 'all') params.courseId = selectedCourseId;
      if (!params.date && selectedDate) params.date = selectedDate;
      if (!params.semesterId && selectedSemesterId !== 'all') params.semesterId = selectedSemesterId;
      if (!params.facultyId && selectedFacultyId !== 'all') params.facultyId = selectedFacultyId;
      if (!params.cohort && selectedCohort !== 'all') params.cohort = selectedCohort;
      if (!params.classId && selectedClassId !== 'all') params.classId = selectedClassId;

      const res = await adminService.getAllSessions(params);
      if (res.success) {
        setSessions(res.data);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const fetchReopenRequests = async () => {
    try {
      const res = await adminService.getReopenRequests();
      if (res?.success) {
        const list = Array.isArray(res.data) ? res.data : [];
        // Chỉ hiển thị các yêu cầu đang chờ duyệt hoặc đang trong khung giờ đã mở lại còn hiệu lực
        setReopenRequests(
          list.filter((r) => r.reopen_status === 'PENDING' || (r.reopen_status === 'APPROVED' && r.is_reopened))
        );
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách yêu cầu mở lại cổng điểm danh:', err?.message);
    }
  };

  const handleApproveReopen = async (sessionId) => {
    const duration = Number(reopenDurationMap[sessionId]) || 45;
    try {
      setProcessingReopenId(sessionId);
      const res = await adminService.approveReopenSession(sessionId, { duration_minutes: duration });
      if (res?.success) {
        toast.success(res.message || `Đã mở lại cổng điểm danh trong ${duration} phút!`);
        await Promise.all([fetchReopenRequests(), fetchSessions()]);
      } else {
        toast.error(res?.message || 'Không thể duyệt mở lại cổng điểm danh.');
      }
    } catch (err) {
      toast.error(err?.message || 'Lỗi khi duyệt mở lại cổng điểm danh.');
    } finally {
      setProcessingReopenId(null);
    }
  };

  const handleRejectReopen = async (sessionId) => {
    try {
      setProcessingReopenId(sessionId);
      const res = await adminService.rejectReopenSession(sessionId, {
        reason: 'Admin từ chối yêu cầu mở lại cổng điểm danh.'
      });
      if (res?.success) {
        toast.success(res.message || 'Đã từ chối yêu cầu mở lại cổng điểm danh.');
        await Promise.all([fetchReopenRequests(), fetchSessions()]);
      } else {
        toast.error(res?.message || 'Không thể từ chối yêu cầu.');
      }
    } catch (err) {
      toast.error(err?.message || 'Lỗi khi từ chối yêu cầu mở lại cổng điểm danh.');
    } finally {
      setProcessingReopenId(null);
    }
  };

  const fetchFallbackRequests = async () => {
    try {
      const res = await adminService.getFallbackAttendanceRequests();
      if (res?.success) {
        setFallbackRequests(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.warn('Lỗi tải yêu cầu điểm danh dự phòng:', err?.message);
    }
  };

  const handleReviewFallback = async (requestId, payload) => {
    try {
      const res = await adminService.reviewFallbackAttendanceRequest(requestId, payload);
      if (res?.success) {
        toast.success(res.message || 'Đã xử lý yêu cầu điểm danh sự cố camera!');
        await Promise.all([fetchFallbackRequests(), fetchSessions()]);
      } else {
        toast.error(res?.message || 'Không thể xử lý yêu cầu.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Lỗi khi duyệt yêu cầu.');
      fetchFallbackRequests();
    }
  };

  useEffect(() => {
    loadData();
    fetchReopenRequests();
    fetchFallbackRequests();
    const timer = setInterval(() => {
      fetchReopenRequests();
      fetchFallbackRequests();
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [selectedCourseId, selectedDate, selectedSemesterId, selectedFacultyId, selectedCohort, selectedClassId]);

  // Lọc danh sách Lớp sinh hoạt hiển thị trong dropdown lọc theo Khoa & Khóa học (K23, K24...)
  const filteredClassesForFilter = React.useMemo(() => {
    let result = classes;
    if (selectedFacultyId !== 'all') {
      result = result.filter((c) => String(c.khoa_id) === String(selectedFacultyId));
    }
    if (selectedCohort !== 'all') {
      result = result.filter((c) => String(c.khoa_hoc || '') === String(selectedCohort));
    }
    return result;
  }, [classes, selectedFacultyId, selectedCohort]);

  // Lọc danh sách Lớp học phần theo Học kỳ, Khoa, Khóa và Lớp đang chọn
  const filteredCoursesForFilter = React.useMemo(() => {
    let result = courses;
    if (selectedSemesterId !== 'all') {
      result = result.filter((c) => String(c.hoc_ky_id) === String(selectedSemesterId));
    }
    if (selectedFacultyId !== 'all') {
      result = result.filter((c) => String(c.khoa_id) === String(selectedFacultyId));
    }
    if (selectedCohort !== 'all') {
      result = result.filter((c) => {
        const cCohorts = c.enrolled_cohorts ? String(c.enrolled_cohorts).split(',') : [];
        return cCohorts.includes(String(selectedCohort));
      });
    }
    if (selectedClassId !== 'all') {
      result = result.filter((c) => {
        const enrolledIds = c.enrolled_class_ids ? String(c.enrolled_class_ids).split(',') : [];
        return enrolledIds.includes(String(selectedClassId)) || String(c.lop_id) === String(selectedClassId);
      });
    }
    return result;
  }, [courses, selectedSemesterId, selectedFacultyId, selectedCohort, selectedClassId]);

  // Lọc danh sách Lớp sinh hoạt hiển thị trong Modal theo Khoa đang chọn trong Modal
  const modalFilteredClasses = React.useMemo(() => {
    let result = classes;
    if (modalFacultyId !== 'all') {
      result = result.filter((c) => String(c.khoa_id) === String(modalFacultyId));
    }
    if (selectedCohort !== 'all') {
      result = result.filter((c) => String(c.khoa_hoc || '') === String(selectedCohort));
    }
    return result;
  }, [classes, modalFacultyId, selectedCohort]);

  // Lọc danh sách Lớp học phần (Môn học) hiển thị trong Modal theo Học kỳ, Khoa, Khóa & Lớp đang chọn
  const modalFilteredCourses = React.useMemo(() => {
    let result = courses;
    if (selectedSemesterId !== 'all') {
      result = result.filter((c) => String(c.hoc_ky_id) === String(selectedSemesterId));
    }
    if (modalFacultyId !== 'all') {
      result = result.filter((c) => String(c.khoa_id) === String(modalFacultyId));
    }
    if (selectedCohort !== 'all') {
      result = result.filter((c) => {
        const cCohorts = c.enrolled_cohorts ? String(c.enrolled_cohorts).split(',') : [];
        return cCohorts.includes(String(selectedCohort));
      });
    }
    if (modalClassId !== 'all') {
      result = result.filter((c) => {
        const enrolledIds = c.enrolled_class_ids ? String(c.enrolled_class_ids).split(',') : [];
        return enrolledIds.includes(String(modalClassId)) || String(c.lop_id) === String(modalClassId);
      });
    }
    return result;
  }, [courses, selectedSemesterId, modalFacultyId, selectedCohort, modalClassId]);

  const handleToggleActive = async (sessionId) => {
    try {
      const res = await adminService.toggleSessionActive(sessionId);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        fetchSessions();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  // ===== CÁC HÀM QUẢN LÝ THIẾT KẾ LỊCH TUẦN ĐA MÔN =====
  const handleAddWeeklySlot = (initialDay = 2, initialCa = 'Ca 1 (07:00 - 09:15)') => {
    // Chặn không thêm vào Chủ Nhật (dayIndex = 8)
    if (Number(initialDay) === 8) {
      setNotice({ type: 'warning', message: 'Chủ Nhật là ngày nghỉ của trường, không thể xếp lịch học!' });
      return;
    }
    const shift = STANDARD_SHIFTS.find(s => s.label === initialCa) || STANDARD_SHIFTS[0];
    const availableCourses = modalFilteredCourses.length > 0 ? modalFilteredCourses : courses;
    const defaultCourse = availableCourses[0];
    const newSlot = {
      id: 'slot-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      lop_hoc_phan_id: defaultCourse ? defaultCourse.id : '',
      dayOfWeek: initialDay,
      ca_hoc: shift.label,
      gio_bat_dau: shift.start || '07:00',
      gio_ket_thuc: shift.end || '09:15',
      phong_hoc: defaultCourse?.phong_hoc_mac_dinh || 'P401',
      ghi_chu: ''
    };
    setWeeklySlots(prev => [...prev, newSlot]);
  };

  const handleDuplicateWeeklySlot = (index) => {
    const target = weeklySlots[index];
    if (!target) return;
    const duplicated = {
      ...target,
      id: 'slot-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4)
    };
    const newSlots = [...weeklySlots];
    newSlots.splice(index + 1, 0, duplicated);
    setWeeklySlots(newSlots);
  };

  const handleRemoveWeeklySlot = (index) => {
    if (weeklySlots.length <= 1) {
      // Giữ ít nhất 1 slot để người dùng tiện thao tác
      const defaultCourse = courses[0];
      setWeeklySlots([{
        id: 'slot-' + Date.now(),
        lop_hoc_phan_id: '',
        dayOfWeek: 2,
        ca_hoc: 'Ca 1 (07:00 - 09:15)',
        gio_bat_dau: '07:00',
        gio_ket_thuc: '09:15',
        phong_hoc: defaultCourse?.phong_hoc_mac_dinh || '',
        ghi_chu: ''
      }]);
      return;
    }
    setWeeklySlots(weeklySlots.filter((_, idx) => idx !== index));
  };

  const handleSlotChange = (index, field, value) => {
    const updated = [...weeklySlots];
    if (field === 'lop_hoc_phan_id') {
      const foundCourse = courses.find(c => String(c.id) === String(value));
      updated[index] = {
        ...updated[index],
        lop_hoc_phan_id: value,
        phong_hoc: foundCourse?.phong_hoc_mac_dinh || updated[index].phong_hoc
      };
    } else {
      updated[index] = {
        ...updated[index],
        [field]: value
      };
    }
    setWeeklySlots(updated);
  };

  const handleShiftChangeForSlot = (index, shiftLabel) => {
    const shift = STANDARD_SHIFTS.find(s => s.label === shiftLabel);
    const updated = [...weeklySlots];
    if (shift) {
      updated[index] = {
        ...updated[index],
        ca_hoc: shift.label,
        gio_bat_dau: shift.start,
        gio_ket_thuc: shift.end
      };
    } else {
      updated[index] = {
        ...updated[index],
        ca_hoc: shiftLabel
      };
    }
    setWeeklySlots(updated);
  };

  // Điều hướng tuần
  const handleWeekOffset = (days) => {
    if (days === 0) {
      setWeekBaseDate(new Date().toISOString().split('T')[0]);
      return;
    }
    const cur = new Date(weekBaseDate);
    cur.setDate(cur.getDate() + days);
    setWeekBaseDate(cur.toISOString().split('T')[0]);
  };

  // Lưu lịch tuần đa môn
  const handleSaveWeeklySchedule = async (e) => {
    if (e) e.preventDefault();
    if (!weeklySlots || weeklySlots.length === 0) {
      setNotice({ type: 'error', message: 'Vui lòng thêm ít nhất một buổi học vào tuần!' });
      return;
    }

    const invalidSlot = weeklySlots.find(s => !s.lop_hoc_phan_id || !s.phong_hoc);
    if (invalidSlot) {
      setNotice({ type: 'error', message: 'Vui lòng chọn đầy đủ môn học và phòng học cho tất cả các buổi học trong tuần!' });
      return;
    }

    try {
      setLoading(true);
      const days = getDaysOfWeek(weekBaseDate);
      const numWeeks = parseInt(repeatWeeks) || 1;
      let payload = [];

      for (let w = 0; w < numWeeks; w++) {
        for (const slot of weeklySlots) {
          const dayInfo = days.find(d => Number(d.dayIndex) === Number(slot.dayOfWeek)) || days[0];
          const baseDate = new Date(dayInfo.dateStr);
          baseDate.setDate(baseDate.getDate() + w * 7);

          const yyyy = baseDate.getFullYear();
          const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
          const dd = String(baseDate.getDate()).padStart(2, '0');
          const calculatedDate = `${yyyy}-${mm}-${dd}`;

          payload.push({
            lop_hoc_phan_id: slot.lop_hoc_phan_id,
            ngay_hoc: calculatedDate,
            ca_hoc: slot.ca_hoc,
            gio_bat_dau: slot.gio_bat_dau,
            gio_ket_thuc: slot.gio_ket_thuc,
            phong_hoc: slot.phong_hoc,
            ghi_chu: slot.ghi_chu || (numWeeks > 1 ? `Tuần ${w + 1}/${numWeeks}` : '')
          });
        }
      }

      const res = await adminService.createSession(payload);
      if (res.success) {
        setNotice({
          type: 'success',
          message: `Đã thiết kế & tạo thành công ${payload.length} buổi học trong lịch trình!`
        });
        setIsCreateModalOpen(false);
        fetchSessions();
      } else {
        setNotice({ type: 'error', message: res.message || 'Lỗi lưu lịch học' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: 'Lỗi: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!createForm.lop_hoc_phan_id) {
      setNotice({ type: 'error', message: 'Vui lòng chọn lớp học phần!' });
      return;
    }
    try {
      const res = await adminService.createSession(createForm);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        setIsCreateModalOpen(false);
        setCreateForm({
          lop_hoc_phan_id: '',
          ngay_hoc: getTodayLocalYmd(),
          ca_hoc: 'Ca 1 (07:00 - 09:15)',
          phong_hoc: '',
          ghi_chu: ''
        });
        fetchSessions();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || err.message });
    }
  };

  const handleBulkCreate = async (e) => {
    e.preventDefault();
    if (!bulkForm.lop_hoc_phan_id) {
      setNotice({ type: 'error', message: 'Vui lòng chọn lớp học phần!' });
      return;
    }

    try {
      setLoading(true);
      const [sy, sm, sd] = bulkForm.ngay_bat_dau.split('-').map(Number);
      const startDate = new Date(sy, sm - 1, sd);
      const createdCount = parseInt(bulkForm.so_buoi) || 15;

      const batchSessions = [];
      for (let i = 0; i < createdCount; i++) {
        const sessionDate = new Date(startDate);
        sessionDate.setDate(startDate.getDate() + i * 7); // Cách nhau mỗi 7 ngày
        const formattedDate = toLocalYmd(sessionDate);

        batchSessions.push({
          lop_hoc_phan_id: bulkForm.lop_hoc_phan_id,
          ngay_hoc: formattedDate,
          ca_hoc: bulkForm.ca_hoc,
          phong_hoc: bulkForm.phong_hoc,
          ghi_chu: `Buổi ${i + 1}/${createdCount}`
        });
      }

      const res = await adminService.createSession({ sessions: batchSessions });
      if (res.success) {
        setNotice({ type: 'success', message: res.message || `Đã tự động tạo thành công ${createdCount} buổi học hàng tuần!` });
        setIsBulkModalOpen(false);
        fetchSessions();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || ('Lỗi tạo lịch tự động: ' + err.message) });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEdit = (session) => {
    setEditSession(session);
    const { start, end } = extractTimeFromCaHoc(session.ca_hoc);
    const dateFormatted = session.ngay_hoc ? String(session.ngay_hoc).substring(0, 10) : '';

    setEditForm({
      lop_hoc_phan_id: session.lop_hoc_phan_id || '',
      ngay_hoc: dateFormatted,
      ca_hoc: session.ca_hoc || 'Ca 1 (07:00 - 09:15)',
      gio_bat_dau: start,
      gio_ket_thuc: end,
      phong_hoc: session.phong_hoc || '',
      ghi_chu: extractPlainSessionNote(session.ghi_chu),
      is_active: Boolean(session.is_active),
      reopen_duration_minutes: 45
    });
  };

  const handleUpdateSession = async (e) => {
    e.preventDefault();
    if (!editSession) return;
    try {
      const res = await adminService.updateSession(editSession.id, editForm);
      if (res.success) {
        toast.success(res.message || 'Cập nhật buổi học thành công!');
        setNotice({ type: 'success', message: res.message });
        setEditSession(null);
        await Promise.all([fetchSessions(), fetchReopenRequests()]);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa buổi học này khỏi lịch trình?')) return;
    try {
      const res = await adminService.deleteSession(sessionId);
      if (res.success) {
        setNotice({ type: 'success', message: res.message });
        fetchSessions();
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const columns = [
    {
      header: 'Thời gian',
      mobile: 'subtitle',
      mobileRender: (row) => {
        const dayStr = new Date(row.ngay_hoc).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
        return (
          <span className="inline-flex items-center gap-1.5 flex-wrap">
            <Calendar size={13} className="text-blue-600 shrink-0" />
            <span className="font-semibold text-slate-700">{dayStr}</span>
            <span>• {formatCaHoc(row.ca_hoc)}</span>
          </span>
        );
      },
      render: (row) => {
        const dateObj = new Date(row.ngay_hoc);
        const dayStr = dateObj.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
        return (
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={14} style={{ color: '#2563eb' }} />
              {dayStr}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
              <Clock size={12} />
              {formatCaHoc(row.ca_hoc)}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Lớp học phần & Môn',
      mobile: 'title',
      mobileRender: (row) => (
        <>
          {row.ten_lhp}
          <span className="block mt-0.5 text-[13px] font-normal text-slate-500">
            <span className="font-mono font-semibold text-blue-700">{row.ma_lhp}</span>
            {row.ten_mon ? ` • ${row.ten_mon}` : ''}
          </span>
        </>
      ),
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>
            {row.ten_lhp}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
            <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#2563eb' }}>{row.ma_lhp}</span> • {row.ten_mon} {row.so_buoi_hoc ? `(${row.so_buoi_hoc} buổi quy định)` : ''}
          </div>
        </div>
      )
    },
    {
      header: 'Phòng học',
      accessor: 'phong_hoc',
      mobile: 'meta',
      mobileLabel: 'Phòng',
      mobileRender: (row) => row.phong_hoc || '—',
      render: (row) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#f8fafc', padding: '4px 8px', borderRadius: '6px', fontWeight: 600, fontSize: '0.8rem', color: '#334155' }}>
          <MapPin size={13} style={{ color: '#ef4444' }} /> {row.phong_hoc}
        </span>
      )
    },
    {
      header: 'Giảng viên',
      accessor: 'ten_giang_vien',
      mobile: 'meta',
      mobileRender: (row) => row.ten_giang_vien || 'Chưa phân công',
      render: (row) => (
        <span style={{ fontSize: '0.85rem', color: '#334155' }}>
          {row.ten_giang_vien || 'Chưa phân công'}
        </span>
      )
    },
    {
      header: 'Điểm danh SV',
      mobile: 'meta',
      mobileLabel: 'Điểm danh',
      render: (row) => {
        const total = row.total_enrolled || 0;
        const present = row.count_present || 0;
        const late = row.count_late || 0;
        const absent = row.count_absent || 0;
        const checked = present + late + absent;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569' }}>
              Check-in: <span style={{ color: '#0f172a' }}>{checked}/{total} SV</span>
            </div>
            <div style={{ display: 'flex', gap: '4px', fontSize: '0.7rem' }}>
              <span style={{ color: '#16a34a', background: '#dcfce7', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>{present} Đúng giờ</span>
              {late > 0 && <span style={{ color: '#d97706', background: '#fef3c7', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>{late} Muộn</span>}
              {absent > 0 && <span style={{ color: '#dc2626', background: '#fee2e2', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>{absent} Vắng</span>}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Cổng điểm danh',
      mobile: 'badge',
      // Trên thẻ điện thoại: cùng nút đóng/mở cổng, phóng to vùng chạm ≥44px
      mobileRender: (row) => {
        const isExpired = Boolean(row.is_expired || row.lifecycle_status === 'ENDED');
        if (isExpired) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300 whitespace-nowrap">
              <Clock size={12} /> ĐÃ HẾT GIỜ
            </span>
          );
        }
        return (
          <button
            type="button"
            onClick={() => handleToggleActive(row.id)}
            aria-label={row.is_active ? 'Khóa cổng điểm danh Face AI' : 'Mở cổng điểm danh Face AI'}
            className={`h-11 px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              row.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}
          >
            {row.is_active ? <ToggleRight size={18} className="text-emerald-600" /> : <ToggleLeft size={18} />}
            {row.is_active ? 'ĐANG MỞ' : 'ĐÃ KHÓA'}
          </button>
        );
      },
      render: (row) => {
        const isExpired = Boolean(row.is_expired || row.lifecycle_status === 'ENDED');
        if (isExpired) {
          return (
            <span
              title="Buổi học đã quá thời gian kết thúc thực tế"
              style={{
                background: '#f1f5f9',
                color: '#64748b',
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                border: '1px solid #cbd5e1'
              }}
            >
              <Clock size={14} />
              ĐÃ HẾT GIỜ
            </span>
          );
        }
        return (
          <button
            onClick={() => handleToggleActive(row.id)}
            title={row.is_active ? 'Nhấn để Khóa cổng điểm danh Face AI' : 'Nhấn để Mở cổng điểm danh Face AI'}
            style={{
              background: row.is_active ? '#ecfdf5' : '#f8fafc',
              color: row.is_active ? '#059669' : '#94a3b8',
              padding: '5px 10px',
              borderRadius: '9999px',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s ease',
              border: `1px solid ${row.is_active ? '#a7f3d0' : '#e2e8f0'}`
            }}
          >
            {row.is_active ? (
              <>
                <ToggleRight size={18} style={{ color: '#10b981' }} />
                ĐANG MỞ
              </>
            ) : (
              <>
                <ToggleLeft size={18} />
                ĐÃ KHÓA
              </>
            )}
          </button>
        );
      }
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (row) => [
        { label: 'Xem chi tiết', icon: Eye, onClick: () => setDetailSession(row), primary: true },
        { label: 'Chỉnh sửa buổi học', icon: Edit2, onClick: () => handleOpenEdit(row) },
        { label: 'Xóa buổi học', icon: Trash2, onClick: () => handleDeleteSession(row.id), tone: 'danger' }
      ],
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            onClick={() => setDetailSession(row)}
            title="Xem chi tiết buổi học"
            style={{ border: 'none', background: '#f1f5f9', color: '#334155', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Eye size={14} />
          </button>
          <button
            onClick={() => handleOpenEdit(row)}
            title="Chỉnh sửa buổi học"
            style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Edit2 size={14} />
          </button>
          <button
            onClick={() => handleDeleteSession(row.id)}
            title="Xóa buổi học"
            style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )
    }
  ];

  const renderListItem = (row) => (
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
            background: row.is_active ? '#eff6ff' : '#f8fafc',
            color: row.is_active ? '#2563eb' : '#64748b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Calendar size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
            {new Date(row.ngay_hoc).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} • {formatCaHoc(row.ca_hoc)}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '3px' }}>
            Lớp: <strong style={{ color: '#1e293b' }}>{row.ten_lhp}</strong> ({row.ma_lhp}) • Phòng: <strong>{row.phong_hoc}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          onClick={() => handleToggleActive(row.id)}
          style={{
            border: 'none',
            background: row.is_active ? '#ecfdf5' : '#f8fafc',
            color: row.is_active ? '#059669' : '#94a3b8',
            padding: '6px 12px',
            borderRadius: '9999px',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {row.is_active ? 'Cổng Mở' : 'Cổng Khóa'}
        </button>
        <button
          onClick={() => handleOpenEdit(row)}
          style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Edit2 size={14} />
        </button>
        <button
          onClick={() => handleDeleteSession(row.id)}
          style={{ border: 'none', background: '#fef2f2', color: '#dc2626', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );

  const renderBoxItem = (row) => {
    const dateObj = new Date(row.ngay_hoc);
    const dayName = dateObj.toLocaleDateString('vi-VN', { weekday: 'long' });
    const dateFormatted = dateObj.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const total = row.total_enrolled || 0;
    const present = row.count_present || 0;
    const late = row.count_late || 0;
    const absent = row.count_absent || 0;
    const checked = present + late + absent;
    const percent = total > 0 ? Math.min(100, Math.round((checked / total) * 100)) : 0;

    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all duration-200 flex flex-col justify-between space-y-4">
        <div className="space-y-3.5">
          {/* Header Card: Status Cổng & ID Buổi */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            {row.is_expired || row.lifecycle_status === 'ENDED' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-slate-100 text-slate-600 border-slate-300">
                <Clock size={14} />
                <span>ĐÃ HẾT GIỜ</span>
              </span>
            ) : (
              <button
                onClick={() => handleToggleActive(row.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                  row.is_active
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                }`}
                title="Nhấn để Bật/Tắt cổng điểm danh Face AI"
              >
                {row.is_active ? <ToggleRight size={16} className="text-emerald-600" /> : <ToggleLeft size={16} className="text-slate-400" />}
                <span>{row.is_active ? 'CỔNG MỞ' : 'CỔNG ĐÓNG'}</span>
              </button>
            )}

            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
              Buổi #{row.id}
            </span>
          </div>

          {/* Tiêu đề Lớp học phần & Môn học */}
          <div>
            <h3 className="font-extrabold text-slate-900 text-base leading-snug line-clamp-2">
              {row.ten_lhp}
            </h3>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                {row.ma_lhp}
              </span>
              <span>•</span>
              <span className="font-medium text-slate-700">{row.ten_mon}</span>
            </div>
          </div>

          {/* Chi tiết Lịch học, Ca, Phòng, Giảng viên */}
          <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 space-y-2 text-xs">
            {/* Thời gian */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <Calendar size={14} className="text-blue-500 shrink-0" />
                Ngày học:
              </span>
              <span className="font-bold text-slate-800 capitalize">
                {dayName}, {dateFormatted}
              </span>
            </div>

            {/* Ca học */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <Clock size={14} className="text-purple-500 shrink-0" />
                Ca học:
              </span>
              <span className="font-semibold text-slate-800">
                {formatCaHoc(row.ca_hoc)}
              </span>
            </div>

            {/* Phòng học */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <MapPin size={14} className="text-rose-500 shrink-0" />
                Phòng học:
              </span>
              <span className="font-bold text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded">
                {row.phong_hoc || 'Chưa gán'}
              </span>
            </div>

            {/* Giảng viên */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <Users size={14} className="text-indigo-500 shrink-0" />
                Giảng viên:
              </span>
              <span className="font-semibold text-slate-900 truncate max-w-[150px]">
                {row.ten_giang_vien || 'Chưa phân công'}
              </span>
            </div>
          </div>

          {/* Thống kê điểm danh sinh viên */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600">Điểm danh SV:</span>
              <span className="text-slate-900 font-mono font-bold">
                {checked}/{total} SV ({percent}%)
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200/60">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${percent}%` }}
              ></div>
            </div>

            <div className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold flex-wrap">
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                {present} Đúng giờ
              </span>
              {late > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100">
                  {late} Muộn
                </span>
              )}
              {absent > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-100">
                  {absent} Vắng
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            onClick={() => handleToggleActive(row.id)}
            className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1"
          >
            <Sparkles size={13} /> {row.is_active ? 'Khóa cổng' : 'Mở cổng FaceAI'}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setDetailSession(row)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="Xem chi tiết buổi học"
            >
              <Eye size={14} />
            </button>
            <button
              onClick={() => handleOpenEdit(row)}
              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 transition-colors"
              title="Chỉnh sửa buổi học"
            >
              <Edit2 size={14} />
            </button>
            <button
              onClick={() => handleDeleteSession(row.id)}
              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
              title="Xóa buổi học"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 w-full animate-fade-in">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      {/* Top Banner / Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/admin/courses')}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm transition-all cursor-pointer"
          >
            ← Về Quản lý Lớp học phần
          </button>
          <span className="text-slate-300 font-bold hidden sm:inline">/</span>
          <span className="text-sm font-bold text-slate-900">
            Lịch học & Điều phối Buổi học
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setModalFacultyId(selectedFacultyId);
              setModalClassId(selectedClassId);
              setIsBulkModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-[#1B4498] font-bold text-xs hover:bg-blue-100 transition-colors shadow-sm cursor-pointer"
          >
            <Sparkles size={15} /> Tạo lịch tự động theo tuần
          </button>

          <button
            onClick={() => {
              setModalFacultyId(selectedFacultyId);
              setModalClassId(selectedClassId);
              setCreateModalMode('weekly');
              setIsCreateModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B4498] text-white font-bold text-xs hover:bg-[#15367A] shadow-sm transition-colors cursor-pointer"
          >
            <CalendarRange size={15} /> Thêm Buổi học / Lịch tuần
          </button>
        </div>
      </div>

      {/* PANEL DUYỆT YÊU CẦU MỞ LẠI CỔNG ĐIỂM DANH TỪ GIẢNG VIÊN */}
      {reopenRequests.length > 0 && (
        <div className="bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Bell size={18} />
              </div>
              <div>
                <h3 className="text-sm font-black text-amber-950 flex items-center gap-2">
                  <span>Yêu cầu mở lại cổng điểm danh từ Giảng viên</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-extrabold">
                    {reopenRequests.filter((r) => r.reopen_status === 'PENDING').length} chờ duyệt
                  </span>
                </h3>
                <p className="text-xs text-amber-800">
                  Khi duyệt, giảng viên sẽ nhận thông báo để xác thực lại <b>GPS hợp lệ (theo vị trí Admin cấu hình) + Face AI</b> và mở ca cho sinh viên điểm danh.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchReopenRequests}
              className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} /> Làm mới
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {reopenRequests.map((reqItem) => {
              const isPending = reqItem.reopen_status === 'PENDING';
              const isHighlighted = String(highlightReopenSessionId) === String(reqItem.id);
              const durationVal = reopenDurationMap[reqItem.id] || 45;
              const reqTimeStr = reqItem.reopen_request?.requested_at
                ? new Date(reqItem.reopen_request.requested_at).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : '';
              const untilTimeStr = reqItem.reopen_request?.reopen_until
                ? new Date(reqItem.reopen_request.reopen_until).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : '';

              return (
                <div
                  key={reqItem.id}
                  className={`rounded-2xl bg-white p-3.5 border transition-all space-y-2.5 ${
                    isHighlighted
                      ? 'border-amber-500 ring-2 ring-amber-300 shadow-md'
                      : 'border-amber-200 shadow-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1B4498] font-mono font-extrabold text-[11px] border border-blue-200">
                          {reqItem.ma_mon}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">
                          {reqItem.ten_mon}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        GV: <b className="text-slate-900">{reqItem.reopen_request?.requested_by_name || reqItem.ten_giang_vien}</b> • Lớp: <b>{reqItem.ten_lhp}</b>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        📅 {formatYmdVi(reqItem.ngay_hoc)} • ⏰ {reqItem.ca_hoc} • 📍 {reqItem.phong_hoc || '---'}
                        {reqTimeStr ? ` • Gửi lúc ${reqTimeStr}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        isPending
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      }`}
                    >
                      {isPending ? 'Chờ duyệt' : `Đã mở đến ${untilTimeStr}`}
                    </span>
                  </div>

                  {reqItem.reopen_request?.reason && (
                    <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                      <span className="font-bold text-slate-500">Lý do: </span>
                      {reqItem.reopen_request.reason}
                    </div>
                  )}

                  {isPending ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <Clock size={13} className="text-slate-400" />
                        <span>Mở trong:</span>
                        <select
                          value={durationVal}
                          onChange={(e) =>
                            setReopenDurationMap((prev) => ({
                              ...prev,
                              [reqItem.id]: Number(e.target.value)
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          <option value={30}>30 phút</option>
                          <option value={45}>45 phút</option>
                          <option value={60}>60 phút</option>
                          <option value={90}>90 phút</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={processingReopenId === reqItem.id}
                          onClick={() => handleRejectReopen(reqItem.id)}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          Từ chối
                        </button>
                        <button
                          type="button"
                          disabled={processingReopenId === reqItem.id}
                          onClick={() => handleApproveReopen(reqItem.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          <Unlock size={13} />
                          <span>{processingReopenId === reqItem.id ? 'Đang xử lý...' : 'Duyệt mở lại cổng'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-emerald-700 font-semibold">
                      <span className="flex items-center gap-1">
                        <ShieldCheck size={14} />
                        Đang mở cổng nhận diện (bắt buộc GPS hợp lệ theo cấu hình Admin)
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PANEL DUYỆT ĐIỂM DANH SỰ CỐ CAMERA (GIẢNG VIÊN & SINH VIÊN) */}
      <FallbackApprovalPanel
        title="Duyệt điểm danh sự cố Camera (Giảng viên & Sinh viên)"
        subtitle="Kiểm tra ảnh minh chứng, lý do & tọa độ GPS hợp lệ. Yêu cầu của Giảng viên do Admin hậu kiểm; yêu cầu của Sinh viên có thể do Giảng viên phụ trách hoặc Admin duyệt (chống duyệt trùng)."
        requests={fallbackRequests}
        highlightId={highlightFallbackId}
        role="admin"
        onRefresh={fetchFallbackRequests}
        onReview={handleReviewFallback}
      />

      {/* Thanh chuyển đổi Chế độ xem: Thời khóa biểu Lịch Tuần vs Danh Sách DataView */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200/90 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl">
          <button
            type="button"
            onClick={() => setPageViewMode('calendar')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              pageViewMode === 'calendar'
                ? 'bg-[#1B4498] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CalendarDays size={15} className="shrink-0" /> <span>🗓️ Lịch học theo tuần</span>
          </button>
          <button
            type="button"
            onClick={() => setPageViewMode('dataview')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              pageViewMode === 'dataview'
                ? 'bg-[#1B4498] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <TableIcon size={15} className="shrink-0" /> <span>📋 Danh sách ({sessions.length})</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium px-2">
          {pageViewMode === 'calendar' ? (
            <span className="flex items-center gap-1.5">
              💡 Bấm vào <strong className="text-[#1B4498]">Sửa lịch</strong> trên từng thẻ buổi học để chỉnh sửa trực tiếp.
            </span>
          ) : (
            <span>Xem & xuất dữ liệu dạng Bảng, Dòng hoặc Hộp bản ghi</span>
          )}
        </div>
      </div>

      {/* HIỂN THỊ CHẾ ĐỘ 1: LỊCH HỌC THEO TUẦN (WEEKLY TIMETABLE VIEW) */}
      {pageViewMode === 'calendar' && (
        <div className="space-y-4">
          {/* Hàng bộ lọc Khoa, Lớp, LHP, Học kỳ */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Search size={14} className="text-[#1B4498]" /> Bộ lọc hiển thị thời khóa biểu:
              </span>
              <button
                onClick={fetchSessions}
                title="Tải lại dữ liệu"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition-colors"
              >
                <RefreshCw size={13} /> Làm mới
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap text-xs">
              {/* Lọc theo Khoa */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 w-full sm:w-auto min-w-0">
                <Building2 size={13} className="text-slate-400 shrink-0" />
                <select
                  value={selectedFacultyId}
                  onChange={(e) => {
                    setSelectedFacultyId(e.target.value);
                    setSelectedClassId('all');
                    setSelectedCourseId('all');
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full sm:w-auto min-w-0 truncate text-base sm:text-xs"
                >
                  <option value="all">-- Tất cả các Khoa --</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      Khoa: {f.ten_khoa}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc theo Khóa học (K23, K24, ...) */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 w-full sm:w-auto min-w-0">
                <Layers size={13} className="text-slate-400 shrink-0" />
                <select
                  value={selectedCohort}
                  onChange={(e) => {
                    setSelectedCohort(e.target.value);
                    setSelectedClassId('all');
                    setSelectedCourseId('all');
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full sm:w-auto min-w-0 truncate text-base sm:text-xs"
                >
                  <option value="all">-- Tất cả các Khóa --</option>
                  {cohorts.map((co) => (
                    <option key={co.khoa_hoc} value={co.khoa_hoc}>
                      Khóa {co.label} ({co.total_classes} lớp)
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc theo Lớp sinh hoạt */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 w-full sm:w-auto min-w-0">
                <Users size={13} className="text-slate-400 shrink-0" />
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedCourseId('all');
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full sm:w-auto min-w-0 truncate text-base sm:text-xs"
                >
                  <option value="all">-- Tất cả các Lớp ({filteredClassesForFilter.length}) --</option>
                  {filteredClassesForFilter.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ten_lop} {c.ma_khoa_hoc ? `(${c.ma_khoa_hoc})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc theo LHP */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 w-full sm:w-auto min-w-0">
                <BookOpenCheck size={13} className="text-slate-400 shrink-0" />
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSearchParams((prev) => {
                      if (e.target.value === 'all') prev.delete('courseId');
                      else prev.set('courseId', e.target.value);
                      return prev;
                    });
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full sm:max-w-[200px] min-w-0 truncate text-base sm:text-xs"
                >
                  <option value="all">-- Tất cả LHP ({filteredCoursesForFilter.length}) --</option>
                  {filteredCoursesForFilter.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ma_lhp} - {c.ten_lhp}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc theo Học kỳ */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 w-full sm:w-auto min-w-0">
                <Calendar size={13} className="text-slate-400 shrink-0" />
                <select
                  value={selectedSemesterId}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer w-full sm:w-auto min-w-0 truncate text-base sm:text-xs"
                >
                  <option value="all">-- Tất cả Học kỳ --</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatSemesterOptionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Thanh điều hướng tuần */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 sm:p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <CalendarRange size={14} className="text-[#1B4498]" /> Xem tuần:
                </span>
                <button
                  type="button"
                  onClick={() => handleCalendarWeekOffset(-7)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} /> Tuần trước
                </button>
                <button
                  type="button"
                  onClick={() => handleCalendarWeekOffset(0)}
                  className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1B4498] text-xs font-bold transition-colors cursor-pointer"
                >
                  Tuần hiện tại
                </button>
                <button
                  type="button"
                  onClick={() => handleCalendarWeekOffset(7)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  Tuần sau <ChevronRight size={14} />
                </button>
                <input
                  type="date"
                  value={calendarWeekDate}
                  onChange={(e) => setCalendarWeekDate(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-slate-700 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="px-3 py-1 rounded-lg bg-blue-100/80 text-blue-800 font-bold border border-blue-200">
                  📅 {currentWeekDays[0]?.fullDateFormatted} — {currentWeekDays[6]?.fullDateFormatted}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100/80 text-emerald-800 font-bold border border-emerald-200">
                  {sessionsInCurrentWeek.length} buổi học trong tuần này
                </span>
              </div>
            </div>

            {/* Banner khung thời gian học kỳ đang xem */}
            {selectedSemesterObj && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isWeekOutsideSelectedSemester
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-50/70 border-blue-200/80 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <AlertTriangle
                    size={15}
                    className={isWeekOutsideSelectedSemester ? 'text-amber-600 shrink-0' : 'text-[#1B4498] shrink-0'}
                  />
                  <span>
                    <strong>
                      {selectedSemesterObj.ten_hoc_ky} ({selectedSemesterObj.nam_hoc})
                    </strong>{' '}
                    • Khung thời gian: <strong>{formatYmdVi(selectedSemesterObj.ngay_bat_dau)}</strong> –{' '}
                    <strong>{formatYmdVi(selectedSemesterObj.ngay_ket_thuc)}</strong> (
                    {getSemesterTimeMeta(selectedSemesterObj).label}).
                    {isWeekOutsideSelectedSemester
                      ? ' Tuần đang xem nằm ngoài khung học kỳ này — không thể xếp lịch vào các ngày ngoài khung.'
                      : sessions.length === 0
                        ? ' Chưa có buổi học nào được xếp trong học kỳ này (bạn có thể bấm + vào ô trống để lập lịch cho kỳ này hoặc năm học tới).'
                        : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isWeekOutsideSelectedSemester && selectedSemesterObj.ngay_bat_dau && (
                    <button
                      type="button"
                      onClick={() => setCalendarWeekDate(toLocalYmd(selectedSemesterObj.ngay_bat_dau))}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold hover:bg-amber-100 cursor-pointer"
                    >
                      Tới tuần đầu học kỳ
                    </button>
                  )}
                  {activeSemesterObj && String(activeSemesterObj.id) !== String(selectedSemesterId) && (
                    <button
                      type="button"
                      onClick={() => handleSemesterChange(String(activeSemesterObj.id))}
                      className="px-2.5 py-1 rounded-lg bg-[#1B4498] text-white font-bold hover:bg-[#15367A] cursor-pointer"
                    >
                      Về học kỳ hiện tại
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* THANH TABS CHỌN KHOA NHANH & LỌC THEO LỚP */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200/90 shadow-sm space-y-2.5 overflow-hidden">
            <div className="flex items-center justify-between flex-wrap gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1B4498] animate-pulse shrink-0"></span>
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 size={15} className="text-[#1B4498] shrink-0" />
                  Chọn Khoa hiển thị lịch:
                </span>
                <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
                  (Bấm từng Khoa để xem thời khóa biểu riêng, tránh chồng chéo các ngành)
                </span>
              </div>

              {/* Dropdown lọc nhanh Lớp nếu đã chọn Khoa cụ thể */}
              {selectedFacultyId !== 'all' && (
                <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
                  <span className="text-xs font-bold text-slate-600 flex items-center gap-1 shrink-0">
                    <Users size={13} className="text-indigo-600" /> Lớp:
                  </span>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="flex-1 min-w-0 w-full sm:w-auto sm:flex-initial px-2.5 py-2 sm:py-1 text-sm sm:text-xs rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-800 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="all">-- Tất cả các Lớp của Khoa --</option>
                    {filteredClassesForFilter.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.ten_lop}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Danh sách các Pills Tab Khoa */}
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 max-w-full scrollbar-none">
              <button
                type="button"
                onClick={() => {
                  setSelectedFacultyId('all');
                  setSelectedClassId('all');
                  setSelectedCourseId('all');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                  selectedFacultyId === 'all'
                    ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-900/20'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <LayoutGrid size={13} />
                <span>Toàn trường (Tất cả khoa)</span>
              </button>

              {faculties.map((f) => {
                const isSelected = String(selectedFacultyId) === String(f.id);
                const fColor = getFacultyColor(f.id);

                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedFacultyId(String(f.id));
                      setSelectedClassId('all');
                      setSelectedCourseId('all');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? `${fColor.badge} shadow-sm ring-2 ring-blue-500/20`
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Building2 size={13} />
                    <span>{f.ten_khoa}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MOBILE: CHỌN NGÀY TRONG TUẦN + DANH SÁCH THẺ BUỔI HỌC CỦA NGÀY ĐÓ (< md) */}
          <div className="md:hidden space-y-3">
            {/* Thanh 7 ngày cuộn ngang, mỗi nút ≥ 44px */}
            <div className="flex flex-nowrap items-stretch gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none" role="tablist" aria-label="Chọn ngày trong tuần">
              {currentWeekDays.map((d) => {
                const isSunday = d.dayIndex === 8 || d.dayName === 'Chủ Nhật';
                const isSelected = Number(mobileDayIndex) === Number(d.dayIndex);
                const count = sessionsInCurrentWeek.filter((s) => (s.ngay_hoc ? String(s.ngay_hoc).substring(0, 10) : '') === d.dateStr).length;
                return (
                  <button
                    key={d.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setMobileDayIndex(d.dayIndex)}
                    className={`shrink-0 min-w-[64px] min-h-[56px] px-2.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#1B4498] border-[#1B4498] text-white'
                        : d.isToday
                          ? 'bg-blue-50 border-blue-200 text-[#1B4498]'
                          : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="text-[13px] font-bold leading-tight whitespace-nowrap">{isSunday ? 'CN' : d.dayName.replace('Thứ ', 'T')}</span>
                    <span className={`text-[11px] font-semibold leading-tight ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>{d.shortDate}</span>
                    <span
                      className={`mt-0.5 min-w-[20px] h-4 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                        isSelected ? 'bg-white text-[#1B4498]' : count > 0 ? 'bg-blue-100 text-[#1B4498]' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {currentWeekDays
              .filter((d) => Number(d.dayIndex) === Number(mobileDayIndex))
              .map((d) => {
                const isSunday = d.dayIndex === 8 || d.dayName === 'Chủ Nhật';
                const daySessions = sessionsInCurrentWeek.filter((s) => {
                  const sDate = s.ngay_hoc ? String(s.ngay_hoc).substring(0, 10) : '';
                  return sDate === d.dateStr;
                });
                return (
                  <div key={d.dayIndex} className="space-y-3">
                    {/* Tiêu đề ngày đang xem */}
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15px] font-bold text-slate-900">{d.dayName}</span>
                        <span className="text-[13px] text-slate-500">{d.shortDate}</span>
                        {d.isToday && (
                          <span className="px-2 py-0.5 text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200 rounded-full">Hôm nay</span>
                        )}
                      </div>
                      <span className="text-[13px] font-semibold text-slate-500 shrink-0">
                        {isSunday ? 'Nghỉ' : `${daySessions.length} buổi`}
                      </span>
                    </div>

                    {daySessions.length === 0 ? (
                      <div className="bg-white rounded-xl border border-dashed border-slate-200 p-4 flex flex-col items-center gap-3 text-center">
                        <span className="text-[13px] text-slate-500">
                          {isSunday
                            ? 'Chủ Nhật — Nghỉ cuối tuần'
                            : isDateOutsideSelectedSemester(d.dateStr)
                              ? 'Ngày nằm ngoài khung học kỳ đang chọn'
                              : 'Chưa có buổi học nào'}
                        </span>
                        {!isSunday && !isDateOutsideSelectedSemester(d.dateStr) && (
                          <button
                            type="button"
                            onClick={() => handleQuickAddSessionAt(d.dateStr, WEEKLY_GRID_SHIFTS[0], d)}
                            className="h-11 px-4 rounded-xl bg-blue-50 text-[#1B4498] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:bg-blue-100"
                          >
                            <Plus size={18} /> Thêm lịch
                          </button>
                        )}
                      </div>
                    ) : (
                      <MobileCardList
                        columns={[]}
                        data={daySessions}
                        keyField="id"
                        renderMobileCard={(s) => {
                          const fColor = getFacultyColor(s.khoa_id);
                          return (
                            <article className="m-card bg-white rounded-xl border border-slate-200 p-4">
                              <header className="flex items-start gap-3">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold uppercase ${fColor.badge}`}>
                                      {s.ma_khoa || s.ten_khoa || 'Khoa'}
                                    </span>
                                    <span className="font-mono font-bold text-[11px] text-[#1B4498] bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                                      {getShiftKey(s.ca_hoc)}
                                    </span>
                                  </div>
                                  <h5 className="text-[15px] font-bold text-slate-900 leading-snug break-words">{s.ten_mon || s.ten_lhp}</h5>
                                  <div className="text-[13px] text-slate-500 break-words">
                                    <span className="font-mono font-semibold text-blue-700">{s.ma_lhp}</span> · {formatCaHoc(s.ca_hoc)}
                                  </div>
                                </div>
                                <div className="shrink-0">
                                  {s.is_expired || s.lifecycle_status === 'ENDED' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300 whitespace-nowrap">
                                      <Clock size={12} /> ĐÃ HẾT GIỜ
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleActive(s.id)}
                                      aria-label={s.is_active ? 'Đóng cổng điểm danh Face AI' : 'Mở cổng điểm danh Face AI'}
                                      className={`h-11 px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                                        s.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    >
                                      {s.is_active ? <ToggleRight size={18} className="text-emerald-600" /> : <ToggleLeft size={18} className="text-slate-400" />}
                                      <span>{s.is_active ? 'CỔNG MỞ' : 'CỔNG ĐÓNG'}</span>
                                    </button>
                                  )}
                                </div>
                              </header>

                              <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                                <dt className="text-slate-500 leading-5">Lớp</dt>
                                <dd className="text-slate-800 min-w-0 break-words leading-5">{s.enrolled_class_names || 'Chưa gán lớp'}</dd>
                                {s.phong_hoc && (
                                  <>
                                    <dt className="text-slate-500 leading-5">Phòng</dt>
                                    <dd className="text-slate-800 min-w-0 break-words leading-5">{s.phong_hoc}</dd>
                                  </>
                                )}
                                <dt className="text-slate-500 leading-5">Giảng viên</dt>
                                <dd className="text-slate-800 min-w-0 break-words leading-5">{s.ten_giang_vien || 'Chưa phân công'}</dd>
                                <dt className="text-slate-500 leading-5">Có mặt</dt>
                                <dd className="text-slate-800 min-w-0 break-words leading-5 font-semibold">
                                  {s.so_sv_co_mat || 0}/{s.tong_sv || 0} SV
                                </dd>
                              </dl>

                              <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(s)}
                                  className="flex-1 h-11 px-4 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                                >
                                  <Edit2 size={18} /> Sửa lịch
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/admin/sessions/${s.id}/attendance`)}
                                  className="w-11 h-11 rounded-xl bg-white text-slate-700 border border-slate-200 inline-flex items-center justify-center cursor-pointer active:bg-slate-100"
                                  title="Điểm danh"
                                  aria-label="Xem điểm danh buổi học"
                                >
                                  <Eye size={18} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSession(s.id)}
                                  className="w-11 h-11 rounded-xl bg-white text-rose-600 border border-slate-200 inline-flex items-center justify-center cursor-pointer active:bg-rose-50"
                                  title="Xóa buổi học"
                                  aria-label="Xóa buổi học"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </footer>
                            </article>
                          );
                        }}
                      />
                    )}
                  </div>
                );
              })}
          </div>

          {/* BẢNG LƯỚI LỊCH TUẦN TOÀN DIỆN (Tablet & Desktop, sticky cột Ca học) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[950px] text-left">
                <thead>
                  <tr>
                    <th className="p-3 border border-slate-200 bg-slate-100 text-slate-800 text-xs font-extrabold w-[110px] text-center sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                      Ca học / Giờ
                    </th>
                    {currentWeekDays.map((d) => {
                      const isSunday = d.dayIndex === 8 || d.dayName === 'Chủ Nhật';
                      return (
                        <th
                          key={d.dayIndex}
                          className={`p-2.5 border border-slate-200 text-center transition-colors ${
                            d.isToday 
                              ? 'bg-[#1B4498] text-white shadow-sm' 
                              : isSunday
                              ? 'bg-slate-100/90 text-slate-500'
                              : 'bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="font-extrabold text-xs">
                            {d.dayName} {isSunday && <span className="text-[10px] font-normal text-rose-500 block sm:inline">(Nghỉ)</span>}
                          </div>
                          <div
                            className={`text-[11px] font-semibold mt-0.5 ${
                              d.isToday ? 'text-blue-100 font-bold' : 'text-slate-500'
                            }`}
                          >
                            {d.shortDate}
                          </div>
                          {d.isToday && (
                            <span className="inline-block mt-1 px-1.5 py-0.5 text-[9px] font-bold bg-white text-[#1B4498] rounded-full">
                              Hôm nay
                            </span>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {WEEKLY_GRID_SHIFTS.map((shift) => (
                    <tr key={shift.key}>
                      {/* Cột hiển thị Ca & Khung giờ - Sticky left on horizontal scroll */}
                      <td className="p-2.5 border border-slate-200 bg-white align-top text-center w-[110px] sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                        <div className="font-extrabold text-xs text-[#1B4498]">{shift.key}</div>
                        <div className="text-[10px] font-mono font-bold text-slate-600 mt-0.5 leading-tight">
                          {shift.time}
                        </div>
                      </td>

                      {/* 7 Cột ngày */}
                      {currentWeekDays.map((d) => {
                        const isSunday = d.dayIndex === 8 || d.dayName === 'Chủ Nhật';
                        const cellSessions = sessionsInCurrentWeek.filter((s) => {
                          const sDate = s.ngay_hoc ? String(s.ngay_hoc).substring(0, 10) : '';
                          return sDate === d.dateStr && getShiftKey(s.ca_hoc) === shift.key;
                        });

                        return (
                          <td
                            key={d.dayIndex}
                            className={`p-2 border border-slate-200 align-top transition-colors min-h-[110px] ${
                              isSunday
                                ? 'bg-slate-50/60'
                                : d.isToday
                                ? 'bg-blue-50/15'
                                : 'bg-white hover:bg-slate-50/50'
                            }`}
                          >
                            <div className="space-y-2 min-h-[90px] flex flex-col justify-start">
                              {/* Cảnh báo / Chú thích nếu có nhiều lớp học cùng ca nhưng khác phòng */}
                              {cellSessions.length > 1 && (
                                <div className="p-1 px-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold flex items-center justify-between gap-1 shadow-sm">
                                  <span className="flex items-center gap-1">
                                    <Users size={11} className="text-amber-600 shrink-0" />
                                    <span>{cellSessions.length} lớp học song song</span>
                                  </span>
                                  <span className="text-[9px] font-semibold text-amber-700 bg-amber-100 px-1 py-0.2 rounded">
                                    Khác phòng
                                  </span>
                                </div>
                              )}

                              {/* Danh sách các buổi học trong ca này */}
                              {cellSessions.map((s) => {
                                const fColor = getFacultyColor(s.khoa_id);

                                return (
                                  <div
                                    key={s.id}
                                    className={`p-2.5 rounded-xl border text-xs leading-normal shadow-sm relative group transition-all ${fColor.bg} ${fColor.border} ${fColor.text}`}
                                  >
                                    {/* Header card: Badge Khoa, Số hiệu buổi & Nút mở cổng Face AI */}
                                    <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200/60 mb-1.5">
                                      <div className="flex items-center gap-1 flex-wrap">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shadow-sm ${fColor.badge}`}>
                                          {s.ma_khoa || s.ten_khoa || 'Khoa'}
                                        </span>
                                        <span className="font-mono font-bold text-[10px] px-1 py-0.5 rounded bg-white/90 border border-slate-200 text-slate-700">
                                          #{s.id}
                                        </span>
                                      </div>

                                      {s.is_expired || s.lifecycle_status === 'ENDED' ? (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border bg-slate-100 text-slate-600 border-slate-300">
                                          <Clock size={10} />
                                          <span>ĐÃ HẾT GIỜ</span>
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleToggleActive(s.id);
                                          }}
                                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border transition-all cursor-pointer ${
                                            s.is_active
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                                          }`}
                                          title="Bấm để Đóng/Mở cổng điểm danh Face AI"
                                        >
                                          {s.is_active ? (
                                            <ToggleRight size={12} className="text-emerald-600" />
                                          ) : (
                                            <ToggleLeft size={12} className="text-slate-400" />
                                          )}
                                          <span>{s.is_active ? 'CỔNG MỞ' : 'CỔNG ĐÓNG'}</span>
                                        </button>
                                      )}
                                    </div>

                                    {/* Phân định Lớp sinh hoạt và Phòng học to rõ nổi bật */}
                                    <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-indigo-900 border border-indigo-200 text-[10px] font-extrabold shadow-sm">
                                        <Users size={11} className="text-indigo-600" />
                                        Lớp: {s.enrolled_class_names || 'Chưa gán lớp'}
                                      </span>
                                      {s.phong_hoc && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white text-rose-800 border border-rose-200 text-[10px] font-bold shadow-sm">
                                          <MapPin size={10} className="text-rose-500" /> {s.phong_hoc}
                                        </span>
                                      )}
                                    </div>

                                    {/* Tên môn học & LHP */}
                                    <h5 className="font-extrabold text-slate-900 text-xs leading-snug line-clamp-2">
                                      {s.ten_mon || s.ten_lhp}
                                    </h5>
                                    <div className="text-[10px] text-blue-700 font-mono font-bold mt-0.5">
                                      {s.ma_lhp} {s.ten_khoa ? `• ${s.ten_khoa}` : ''}
                                    </div>

                                    {/* Thông tin phòng & giảng viên */}
                                    <div className="space-y-1 text-[11px] text-slate-600 mt-2 pt-1.5 border-t border-slate-200/50">
                                      {s.ten_giang_vien && (
                                        <div className="flex items-center gap-1 text-[10px] text-slate-600">
                                          <Users size={11} className="text-purple-500 shrink-0" />
                                          <span className="truncate">GV: {s.ten_giang_vien}</span>
                                        </div>
                                      )}

                                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                                        <span>SV có mặt:</span>
                                        <span className="font-bold text-slate-700">
                                          {s.so_sv_co_mat || 0}/{s.tong_sv || 0} ({s.ty_le_diem_danh || 0}%)
                                        </span>
                                      </div>
                                    </div>

                                    {/* Thanh công cụ chỉnh sửa trực tiếp trên lịch */}
                                    <div className="flex items-center gap-1 pt-2 mt-2 border-t border-slate-200/60">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEdit(s)}
                                        className="flex-1 py-1 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                                        title="Chỉnh sửa buổi học này (Ngày, Giờ, Ca, Phòng, Ghi chú)"
                                      >
                                        <Edit2 size={11} /> Sửa lịch
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => navigate(`/admin/sessions/${s.id}/attendance`)}
                                        className="p-1 rounded-lg bg-white/90 hover:bg-white text-slate-600 hover:text-blue-600 border border-slate-200 transition-colors cursor-pointer"
                                        title="Xem danh sách điểm danh buổi học"
                                      >
                                        <Eye size={12} />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSession(s.id)}
                                        className="p-1 rounded-lg bg-white/90 hover:bg-white text-slate-600 hover:text-rose-600 border border-slate-200 transition-colors cursor-pointer"
                                        title="Xóa buổi học này khỏi lịch"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              {/* Nếu ô trống */}
                              {cellSessions.length === 0 && (
                                isSunday ? (
                                  <div className="w-full h-full min-h-[90px] rounded-xl border border-dashed border-slate-200/80 bg-slate-100/40 flex flex-col items-center justify-center p-2 text-center text-slate-400 select-none">
                                    <span className="text-[10px] font-bold text-slate-400">Chủ Nhật</span>
                                    <span className="text-[9px] text-slate-400">Nghỉ cuối tuần</span>
                                  </div>
                                ) : isDateOutsideSelectedSemester(d.dateStr) ? (
                                  <div
                                    title="Ngày này nằm ngoài khung thời gian học kỳ đang chọn"
                                    className="w-full h-full min-h-[90px] rounded-xl border border-dashed border-slate-200/70 bg-slate-50/70 flex flex-col items-center justify-center p-2 text-center text-slate-300 select-none"
                                  >
                                    <span className="text-[10px] font-semibold text-slate-400">Ngoài học kỳ</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickAddSessionAt(d.dateStr, shift, d)}
                                    title={`Thêm buổi học vào ${d.dayName} (${d.shortDate}) - ${shift.key}`}
                                    className="w-full h-full min-h-[90px] rounded-xl border border-dashed border-slate-200/90 hover:border-blue-400 hover:bg-blue-50/40 flex flex-col items-center justify-center gap-1.5 text-slate-300 hover:text-blue-600 transition-all cursor-pointer group"
                                  >
                                    <Plus size={16} className="group-hover:scale-125 transition-transform" />
                                    <span className="text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                                      + Thêm lịch vào ca này
                                    </span>
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* HIỂN THỊ CHẾ ĐỘ 2: DANH SÁCH CHI TIẾT (DATAVIEW: BẢNG / DÒNG / HỘP) */}
      {pageViewMode === 'dataview' && (
      <DataView
        title="Lịch học & Buổi học Toàn hệ thống"
        subtitle="Quản lý lịch trình, phòng học, ca học và đóng/mở cổng điểm danh Face AI theo từng buổi học"
        data={sessions}
        columns={columns}
        renderListItem={renderListItem}
        renderBoxItem={renderBoxItem}
        loading={loading}
        searchFields={['ten_lhp', 'ma_lhp', 'ten_mon', 'phong_hoc', 'ten_giang_vien']}
        searchPlaceholder="Tìm kiếm theo lớp học phần, phòng học, ca học, giảng viên..."
        activeFilterCount={
          [selectedFacultyId, selectedClassId, selectedCourseId, selectedCohort, selectedSemesterId].filter(
            (v) => v && v !== 'all'
          ).length + (selectedDate ? 1 : 0)
        }
        filters={
          <div className="flex items-center gap-2 flex-wrap">
            {/* Lọc theo Khoa */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <Building2 size={13} className="text-slate-400" />
              <select
                value={selectedFacultyId}
                onChange={(e) => {
                  setSelectedFacultyId(e.target.value);
                  setSelectedClassId('all');
                  setSelectedCourseId('all');
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">-- Tất cả các Khoa --</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    Khoa: {f.ten_khoa}
                  </option>
                ))}
              </select>
            </div>

            {/* Lọc theo Lớp sinh hoạt */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <Users size={13} className="text-slate-400" />
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedCourseId('all');
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">-- Tất cả các Lớp --</option>
                {filteredClassesForFilter.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp: {c.ten_lop}
                  </option>
                ))}
              </select>
            </div>

            {/* Lọc theo LHP */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <BookOpenCheck size={13} className="text-slate-400" />
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSearchParams((prev) => {
                    if (e.target.value === 'all') prev.delete('courseId');
                    else prev.set('courseId', e.target.value);
                    return prev;
                  });
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer max-w-[200px] truncate"
              >
                <option value="all">-- Tất cả LHP ({filteredCoursesForFilter.length}) --</option>
                {filteredCoursesForFilter.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ma_lhp} - {c.ten_lhp}
                  </option>
                ))}
              </select>
            </div>

            {/* Lọc theo Khóa học */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <Layers size={13} className="text-slate-400" />
              <select
                value={selectedCohort}
                onChange={(e) => {
                  setSelectedCohort(e.target.value);
                  setSelectedClassId('all');
                  setSelectedCourseId('all');
                }}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">-- Tất cả Khóa --</option>
                {cohorts.map((co) => (
                  <option key={co.khoa_hoc} value={co.khoa_hoc}>
                    {co.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Lọc theo Học kỳ */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <Calendar size={13} className="text-slate-400" />
              <select
                value={selectedSemesterId}
                onChange={(e) => handleSemesterChange(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">-- Tất cả Học kỳ --</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatSemesterOptionLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            {/* Lọc theo Ngày */}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSearchParams((prev) => {
                  if (!e.target.value) prev.delete('date');
                  else prev.set('date', e.target.value);
                  return prev;
                });
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 focus:outline-none cursor-pointer"
            />

            {selectedDate && (
              <button
                onClick={() => {
                  setSelectedDate('');
                  setSearchParams((prev) => {
                    prev.delete('date');
                    return prev;
                  });
                }}
                className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer transition-colors"
              >
                Xóa ngày
              </button>
            )}

            <button
              onClick={fetchSessions}
              title="Tải lại dữ liệu"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        }
      />
      )}

      {/* Modal Thêm Buổi Học & Thiết kế Lịch Tuần Đa Môn */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Thêm Buổi học vào Lịch trình"
        maxWidth={createModalMode === 'weekly' ? 'max-w-7xl' : 'max-w-xl'}
      >
        {/* Datalist phòng học dùng chung */}
        <datalist id="common-schedule-rooms">
          <option value="P401" />
          <option value="P402" />
          <option value="P.502" />
          <option value="Lab 302" />
          <option value="Hội Trường T4" />
          <option value="B402 - Phòng học 402" />
          <option value="A205 - Phòng lý thuyết 205" />
        </datalist>

        {/* Thanh chuyển đổi chế độ */}
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setCreateModalMode('weekly')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              createModalMode === 'weekly'
                ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <CalendarRange size={15} /> Thiết kế Lịch tuần đa môn (Nhiều môn & Nhiều buổi)
          </button>
          <button
            type="button"
            onClick={() => setCreateModalMode('single')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              createModalMode === 'single'
                ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Plus size={15} /> Thêm 1 buổi học đơn lẻ
          </button>
        </div>

        {/* BỘ CHỌN KHOA VÀ LỚP ÁP DỤNG TRONG MODAL (SCOPE SELECTOR) */}
        <div className="mb-4 bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-slate-50 border border-blue-200/90 rounded-2xl p-3 sm:p-3.5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 size={14} className="text-blue-600" />
                Phân loại Khoa & Lớp áp dụng
              </span>
            </div>
            <span className="text-[10px] font-bold text-blue-700 bg-blue-100/70 border border-blue-200 px-2 py-0.5 rounded-lg">
              Tự động lọc môn & thời khóa biểu
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Chọn Khoa */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Building2 size={13} className="text-blue-600" /> Khoa đào tạo
              </label>
              <select
                value={modalFacultyId}
                onChange={(e) => {
                  const newFacId = e.target.value;
                  setModalFacultyId(newFacId);
                  if (newFacId !== 'all') {
                    const cls = classes.find((c) => String(c.id) === String(modalClassId));
                    if (cls && String(cls.khoa_id) !== String(newFacId)) {
                      setModalClassId('all');
                    }
                  }
                }}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="all">-- Tất cả các Khoa trong trường --</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.ten_khoa} {f.ma_khoa ? `(${f.ma_khoa})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Chọn Lớp sinh hoạt */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Users size={13} className="text-indigo-600" /> Lớp sinh hoạt / Lớp theo học
              </label>
              <select
                value={modalClassId}
                onChange={(e) => setModalClassId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="all">
                  {modalFacultyId === 'all'
                    ? '-- Tất cả các Lớp trong trường --'
                    : `-- Tất cả các Lớp thuộc ${faculties.find((f) => String(f.id) === String(modalFacultyId))?.ten_khoa || 'Khoa'} --`}
                </option>
                {modalFilteredClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.ten_lop} {cls.ma_lop ? `(${cls.ma_lop})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dòng trạng thái tóm tắt */}
          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-blue-100 text-[11px] text-slate-600 flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-slate-600">Đang chọn:</span>
              <span className="font-bold text-blue-700">
                {modalFacultyId === 'all'
                  ? 'Tất cả Khoa'
                  : faculties.find((f) => String(f.id) === String(modalFacultyId))?.ten_khoa || 'Khoa đã chọn'}
              </span>
              <span>•</span>
              <span className="font-bold text-indigo-700">
                {modalClassId === 'all'
                  ? 'Tất cả Lớp'
                  : classes.find((c) => String(c.id) === String(modalClassId))?.ten_lop || 'Lớp đã chọn'}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                {modalFilteredCourses.length} môn học phần khả dụng
              </span>
            </div>

            {(modalFacultyId !== 'all' || modalClassId !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setModalFacultyId('all');
                  setModalClassId('all');
                }}
                className="text-[11px] text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
              >
                Đặt lại (Xem toàn trường)
              </button>
            )}
          </div>
        </div>

        {createModalMode === 'weekly' ? (
          /* ========================================================
             CHẾ ĐỘ THIẾT KẾ LỊCH TUẦN ĐA MÔN & BẢNG XEM TRƯỚC LỊCH TUẦN
             ======================================================== */
          <div className="space-y-4">
            {/* Thanh điều hướng tuần */}
            {(() => {
              const weekDays = getDaysOfWeek(weekBaseDate);
              const startDateFormatted = weekDays[0]?.fullDateFormatted;
              const endDateFormatted = weekDays[6]?.fullDateFormatted;

              return (
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar size={15} className="text-blue-600" /> Chọn tuần:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleWeekOffset(-7)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={14} /> Tuần trước
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWeekOffset(0)}
                      className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Tuần hiện tại
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWeekOffset(7)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      Tuần sau <ChevronRight size={14} />
                    </button>
                    <input
                      type="date"
                      value={weekBaseDate}
                      onChange={(e) => setWeekBaseDate(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-blue-100/70 text-blue-800 font-bold border border-blue-200">
                      {startDateFormatted} — {endDateFormatted}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100/70 text-emerald-800 font-bold border border-emerald-200">
                      Đang xếp: {weeklySlots.length} buổi
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Bố cục chính 2 Cột */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* CỘT TRÁI: DANH SÁCH CÁC BUỔI HỌC CẦN XẾP TRONG TUẦN */}
              <div className="xl:col-span-5 space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers size={14} className="text-blue-600" />
                    Các buổi học trong tuần ({weeklySlots.length})
                  </h4>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Tùy chỉnh môn & ngày ca
                  </span>
                </div>

                {/* Danh sách các slot thẻ */}
                <div className="max-h-[500px] overflow-y-auto space-y-3 pr-1.5 custom-scrollbar">
                  {weeklySlots.map((slot, index) => {
                    const days = getDaysOfWeek(weekBaseDate);
                    const courseColor = getCourseColor(slot.lop_hoc_phan_id);
                    const selectedCourse = courses.find((c) => String(c.id) === String(slot.lop_hoc_phan_id));

                    return (
                      <div
                        key={slot.id || index}
                        className={`p-3.5 rounded-2xl border transition-all relative ${courseColor.bg} ${courseColor.border} shadow-sm space-y-2.5`}
                      >
                        {/* Header của Slot */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`w-5 h-5 rounded-full ${courseColor.tag} text-white font-extrabold text-[10px] flex items-center justify-center`}>
                              {index + 1}
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              Buổi học #{index + 1}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDuplicateWeeklySlot(index)}
                              title="Nhân bản buổi học này"
                              className="p-1 rounded-lg bg-white/80 hover:bg-white text-slate-600 hover:text-blue-600 border border-slate-200/60 transition-colors cursor-pointer"
                            >
                              <Copy size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveWeeklySlot(index)}
                              title="Xóa buổi này"
                              className="p-1 rounded-lg bg-white/80 hover:bg-white text-slate-600 hover:text-rose-600 border border-slate-200/60 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Chọn Môn / Lớp học phần */}
                        <div>
                          <div className="flex items-center justify-between mb-0.5">
                            <label className="block text-[11px] font-bold text-slate-700">
                              Môn học / Lớp học phần *
                            </label>
                            {selectedCourse && (
                              <span className="text-[10px] font-bold text-blue-600">
                                {selectedCourse.ma_lhp}
                              </span>
                            )}
                          </div>
                          <CourseSearchSelect
                            compact
                            value={slot.lop_hoc_phan_id}
                            courses={modalFilteredCourses}
                            allCourses={courses}
                            placeholder="-- Tìm & chọn môn học / lớp học phần --"
                            onChange={(cId) => handleSlotChange(index, 'lop_hoc_phan_id', cId)}
                          />

                          {/* Chi tiết Khoa & Lớp của môn học đã chọn */}
                          {selectedCourse && (
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[10px] bg-white/90 px-2 py-1 rounded-lg border border-slate-200/80 shadow-sm">
                              <span className="font-bold text-blue-700 flex items-center gap-0.5">
                                <Building2 size={11} /> {selectedCourse.ten_khoa || 'Khoa chung'}
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="font-bold text-indigo-700 flex items-center gap-0.5">
                                <Users size={11} /> {selectedCourse.enrolled_class_names || 'Tất cả SV'}
                              </span>
                              {selectedCourse.ten_giang_vien && (
                                <>
                                  <span className="text-slate-300">•</span>
                                  <span className="text-slate-600 font-medium">GV: {selectedCourse.ten_giang_vien}</span>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Thứ & Ca học */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                              Thứ trong tuần *
                            </label>
                            <select
                              value={slot.dayOfWeek}
                              onChange={(e) => handleSlotChange(index, 'dayOfWeek', Number(e.target.value))}
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                              {days.filter((d) => Number(d.dayIndex) !== 8).map((d) => (
                                <option key={d.dayIndex} value={d.dayIndex}>
                                  {d.dayName} ({d.shortDate})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                              Ca học mẫu *
                            </label>
                            <select
                              value={slot.ca_hoc}
                              onChange={(e) => handleShiftChangeForSlot(index, e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                              {WEEKLY_GRID_SHIFTS.map((s, sIdx) => (
                                <option key={sIdx} value={s.label}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Khung giờ & Phòng học */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Khung giờ học
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="time"
                                value={slot.gio_bat_dau}
                                onChange={(e) => handleSlotChange(index, 'gio_bat_dau', e.target.value)}
                                className="w-full px-1.5 py-1 text-xs rounded-lg border border-slate-300 bg-white font-mono font-bold"
                              />
                              <span className="text-slate-400 font-bold">-</span>
                              <input
                                type="time"
                                value={slot.gio_ket_thuc}
                                onChange={(e) => handleSlotChange(index, 'gio_ket_thuc', e.target.value)}
                                className="w-full px-1.5 py-1 text-xs rounded-lg border border-slate-300 bg-white font-mono font-bold"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Phòng học *
                            </label>
                            <input
                              type="text"
                              list="common-schedule-rooms"
                              placeholder="vd: P.402 hoặc B402"
                              value={slot.phong_hoc}
                              onChange={(e) => handleSlotChange(index, 'phong_hoc', e.target.value)}
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Ghi chú */}
                        <div>
                          <input
                            type="text"
                            placeholder="Ghi chú (vd: Buổi lý thuyết / Thực hành Lab / Chương 1...)"
                            value={slot.ghi_chu}
                            onChange={(e) => handleSlotChange(index, 'ghi_chu', e.target.value)}
                            className="w-full px-2 py-1 text-[11px] rounded-lg border border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Nút thêm slot */}
                <button
                  type="button"
                  onClick={() => handleAddWeeklySlot()}
                  className="w-full py-2.5 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <PlusCircle size={15} /> + Thêm buổi học khác vào tuần này
                </button>

                {/* Tùy chọn lặp tuần tự động */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500" />
                    Tự động lặp lại cho các tuần tiếp theo:
                  </label>
                  <select
                    value={repeatWeeks}
                    onChange={(e) => setRepeatWeeks(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 focus:outline-none"
                  >
                    <option value={1}>1 tuần (Chỉ áp dụng riêng cho tuần đang chọn)</option>
                    <option value={2}>2 tuần tiếp theo</option>
                    <option value={4}>4 tuần tiếp theo (Khoảng 1 tháng)</option>
                    <option value={8}>8 tuần tiếp theo (Nửa học kỳ)</option>
                    <option value={15}>15 tuần liên tiếp (Toàn bộ học kỳ chuẩn)</option>
                  </select>
                  <p className="text-[11px] text-slate-500">
                    💡 Giúp thiết kế thời khóa biểu cố định cho toàn bộ học kỳ chỉ trong 1 thao tác duy nhất.
                  </p>
                </div>
              </div>

              {/* CỘT PHẢI: BẢNG LỊCH TUẦN TRỰC QUAN (WEEKLY TIMETABLE PREVIEW) */}
              <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3 overflow-hidden">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-slate-100">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <CalendarDays size={15} className="text-blue-600" />
                      Bảng Lịch Tuần Trực Quan (Xem trước)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {modalClassId !== 'all' ? (
                        <span className="text-indigo-700 font-semibold">
                          📌 Đang đối soát theo Lớp:{' '}
                          <strong>{classes.find((c) => String(c.id) === String(modalClassId))?.ten_lop}</strong>
                        </span>
                      ) : modalFacultyId !== 'all' ? (
                        <span className="text-blue-700 font-semibold">
                          📌 Đang đối soát theo Khoa:{' '}
                          <strong>{faculties.find((f) => String(f.id) === String(modalFacultyId))?.ten_khoa}</strong>
                        </span>
                      ) : (
                        'Mẹo: Nhấn trực tiếp vào bất kỳ ô trống nào để thêm môn vào Ngày & Ca đó.'
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1 text-slate-600 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Đang xếp
                    </span>
                    <span className="flex items-center gap-1 text-slate-600 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Đã có sẵn
                    </span>
                  </div>
                </div>

                {/* Ma trận Lịch tuần 7 cột x 6 ca */}
                {(() => {
                  const days = getDaysOfWeek(weekBaseDate);

                  // Dữ liệu của 1 ô (Ngày × Ca): buổi nháp đang xếp, buổi đã có sẵn và cảnh báo trùng phòng
                  const getPreviewCell = (d, shift) => {
                    // Lọc các slot draft trong weeklySlots
                    const matchingDrafts = weeklySlots
                      .map((slot, originalIdx) => ({ slot, originalIdx }))
                      .filter(
                        ({ slot }) =>
                          Number(slot.dayOfWeek) === Number(d.dayIndex) &&
                          getShiftKey(slot.ca_hoc) === shift.key
                      );

                    // Lọc các buổi đã có trong CSDL (lọc theo Khoa/Lớp đang chọn trong Modal)
                    const existingSessionsInSlot = sessions.filter((s) => {
                      const sDate = s.ngay_hoc ? String(s.ngay_hoc).substring(0, 10) : '';
                      const matchDateAndShift = sDate === d.dateStr && getShiftKey(s.ca_hoc) === shift.key;
                      if (!matchDateAndShift) return false;

                      if (modalClassId !== 'all') {
                        const enrolledIds = s.enrolled_class_ids ? String(s.enrolled_class_ids).split(',') : [];
                        return enrolledIds.includes(String(modalClassId)) || String(s.lop_id) === String(modalClassId);
                      }
                      if (modalFacultyId !== 'all') {
                        return String(s.khoa_id) === String(modalFacultyId);
                      }
                      return true;
                    });

                    // Kiểm tra xung đột (trùng phòng hoặc trùng lớp)
                    const isRoomConflict =
                      matchingDrafts.length > 1 &&
                      matchingDrafts.some((item, i) =>
                        matchingDrafts.some(
                          (other, j) =>
                            i !== j &&
                            item.slot.phong_hoc &&
                            other.slot.phong_hoc &&
                            item.slot.phong_hoc.toLowerCase().trim() === other.slot.phong_hoc.toLowerCase().trim()
                        )
                      );

                    return { matchingDrafts, existingSessionsInSlot, isRoomConflict };
                  };

                  const mobileDay = days.find((d) => Number(d.dayIndex) === Number(mobilePreviewDayIndex)) || days[0];
                  const mobileIsSunday = Number(mobileDay?.dayIndex) === 8;

                  return (
                    <>
                    {/* MOBILE: chọn 1 ngày → danh sách các ca của ngày đó (< md) */}
                    <div className="md:hidden space-y-3">
                      <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Chọn ngày xem trước">
                        {days.map((d) => {
                          const isSelected = Number(d.dayIndex) === Number(mobilePreviewDayIndex);
                          const draftCount = weeklySlots.filter((slot) => Number(slot.dayOfWeek) === Number(d.dayIndex)).length;
                          return (
                            <button
                              key={d.dayIndex}
                              type="button"
                              role="tab"
                              aria-selected={isSelected}
                              onClick={() => setMobilePreviewDayIndex(d.dayIndex)}
                              className={`shrink-0 min-w-[60px] min-h-[52px] px-2 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : Number(d.dayIndex) === 8
                                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                                    : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className="text-[13px] font-bold leading-tight whitespace-nowrap">
                                {Number(d.dayIndex) === 8 ? 'CN' : d.dayName.replace('Thứ ', 'T')}
                              </span>
                              <span className={`text-[11px] font-semibold leading-tight ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                                {d.shortDate}
                              </span>
                              {draftCount > 0 && (
                                <span className={`min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${isSelected ? 'bg-white text-blue-700' : 'bg-blue-100 text-blue-700'}`}>
                                  {draftCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {mobileIsSunday && (
                        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-4 text-center text-[13px] text-slate-500">
                          Chủ Nhật — Nghỉ cuối tuần
                        </div>
                      )}
                      {(
                        <div className="flex flex-col gap-3">
                          {WEEKLY_GRID_SHIFTS.map((shift) => {
                            const { matchingDrafts, existingSessionsInSlot, isRoomConflict } = getPreviewCell(mobileDay, shift);
                            const isEmpty = matchingDrafts.length === 0 && existingSessionsInSlot.length === 0;
                            if (mobileIsSunday && isEmpty) return null;
                            return (
                              <div
                                key={shift.key}
                                className={`bg-white rounded-xl border p-4 space-y-2.5 ${isRoomConflict ? 'border-rose-300' : 'border-slate-200'}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-[15px] font-bold text-slate-900">{shift.key}</div>
                                    <div className="text-[13px] text-slate-500 font-mono">{shift.time}</div>
                                  </div>
                                  {isRoomConflict && (
                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-bold shrink-0">
                                      <AlertTriangle size={13} className="text-rose-600" /> Trùng phòng!
                                    </span>
                                  )}
                                </div>

                                {existingSessionsInSlot.map((ex) => (
                                  <div
                                    key={ex.id}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[13px]"
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0 font-semibold text-slate-800">
                                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                                      <span className="truncate">{ex.ma_lhp || ex.ten_mon}</span>
                                    </span>
                                    <span className="flex items-center gap-1.5 shrink-0 text-slate-500">
                                      <span className="font-mono">{ex.phong_hoc}</span>
                                      <span className="text-[11px] bg-slate-200 text-slate-700 px-1.5 rounded font-semibold">Đã lưu</span>
                                    </span>
                                  </div>
                                ))}

                                {matchingDrafts.map(({ slot, originalIdx }) => {
                                  const courseObj = courses.find((c) => String(c.id) === String(slot.lop_hoc_phan_id));
                                  const cColor = getCourseColor(slot.lop_hoc_phan_id);
                                  return (
                                    <div
                                      key={slot.id || originalIdx}
                                      className={`flex items-center gap-2 pl-3 pr-1 py-1 rounded-lg border ${cColor.bg} ${cColor.lightBorder} ${cColor.text}`}
                                    >
                                      <div className="min-w-0 flex-1 py-1">
                                        <div className="text-[13px] font-bold truncate">{courseObj ? courseObj.ma_lhp : 'Chưa chọn'}</div>
                                        <div className="text-[12px] text-slate-600 truncate">
                                          {courseObj ? courseObj.ten_mon : 'Chưa chọn môn'} • {slot.gio_bat_dau}-{slot.gio_ket_thuc} • {slot.phong_hoc || '---'}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveWeeklySlot(originalIdx)}
                                        aria-label="Xóa buổi này"
                                        className="w-11 h-11 rounded-xl text-rose-600 inline-flex items-center justify-center shrink-0 cursor-pointer active:bg-rose-50"
                                      >
                                        <Trash2 size={17} />
                                      </button>
                                    </div>
                                  );
                                })}

                                {isEmpty && !mobileIsSunday && (
                                  <button
                                    type="button"
                                    onClick={() => handleAddWeeklySlot(mobileDay.dayIndex, shift.label)}
                                    className="w-full h-11 rounded-xl border border-dashed border-slate-300 text-[#1B4498] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:bg-blue-50"
                                  >
                                    <Plus size={17} /> Xếp môn vào ca này
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full border-collapse min-w-[620px] text-left">
                        <thead>
                          <tr>
                            <th className="p-2 border border-slate-200 bg-slate-100 text-slate-700 text-[11px] font-extrabold w-[95px] text-center">
                              Ca / Giờ
                            </th>
                            {days.map((d) => (
                              <th
                                key={d.dayIndex}
                                className={`p-2 border border-slate-200 text-center text-xs font-bold transition-colors ${
                                  d.dayIndex === 8
                                    ? 'bg-slate-100 text-slate-400'
                                    : d.isToday
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-50 text-slate-800'
                                }`}
                              >
                                <div className="leading-tight">
                                  {d.dayIndex === 8 ? 'Chủ Nhật (Nghỉ)' : d.dayName}
                                </div>
                                <div
                                  className={`text-[10px] font-semibold mt-0.5 ${
                                    d.dayIndex === 8
                                      ? 'text-slate-400'
                                      : d.isToday
                                      ? 'text-blue-100'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {d.shortDate}
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {WEEKLY_GRID_SHIFTS.map((shift) => (
                            <tr key={shift.key}>
                              {/* Cột hiển thị Ca & Giờ */}
                              <td className="p-2 border border-slate-200 bg-slate-50/70 text-slate-800 align-top text-center">
                                <div className="font-extrabold text-[11px] text-blue-700">
                                  {shift.key}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500 mt-0.5 leading-tight">
                                  {shift.time}
                                </div>
                              </td>

                              {/* 7 Cột tương ứng 7 ngày */}
                              {days.map((d) => {
                                const isSunday = Number(d.dayIndex) === 8;

                                const { matchingDrafts, existingSessionsInSlot, isRoomConflict } = getPreviewCell(d, shift);

                                return (
                                  <td
                                    key={d.dayIndex}
                                    className={`p-1.5 border border-slate-200 align-top transition-colors min-h-[90px] ${
                                      isSunday
                                        ? 'bg-slate-50/70 text-slate-400'
                                        : isRoomConflict
                                        ? 'bg-rose-50/80 border-rose-300'
                                        : d.isToday
                                        ? 'bg-blue-50/20'
                                        : 'bg-white hover:bg-slate-50/60'
                                    }`}
                                  >
                                    <div className="space-y-1 min-h-[75px] flex flex-col justify-start">
                                      {/* Cảnh báo xung đột nếu có */}
                                      {isRoomConflict && (
                                        <div className="p-1 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold flex items-center gap-1">
                                          <AlertTriangle size={11} className="shrink-0 text-rose-600" />
                                          <span>Trùng phòng!</span>
                                        </div>
                                      )}

                                      {/* Hiển thị các buổi học đã có sẵn trong CSDL */}
                                      {existingSessionsInSlot.map((ex) => (
                                        <div
                                          key={ex.id}
                                          className="p-1.5 rounded-lg border border-slate-200 bg-slate-100/90 text-slate-700 text-[10px] leading-tight"
                                          title={`Đã có sẵn: ${ex.ten_mon} - ${ex.ca_hoc} (${ex.phong_hoc})`}
                                        >
                                          <div className="flex items-center gap-1 font-bold truncate text-slate-800">
                                            <CheckCircle2 size={10} className="text-emerald-600 shrink-0" />
                                            <span className="truncate">{ex.ma_lhp || ex.ten_mon}</span>
                                          </div>
                                          <div className="flex items-center justify-between text-[9px] text-slate-500 font-mono mt-0.5">
                                            <span className="truncate">{ex.phong_hoc}</span>
                                            <span className="text-[8px] bg-slate-200 text-slate-700 px-1 rounded font-semibold shrink-0">
                                              Đã lưu
                                            </span>
                                          </div>
                                        </div>
                                      ))}

                                      {/* Hiển thị các buổi học mới đang xếp (Draft) */}
                                      {matchingDrafts.map(({ slot, originalIdx }) => {
                                        const courseObj = courses.find((c) => String(c.id) === String(slot.lop_hoc_phan_id));
                                        const cColor = getCourseColor(slot.lop_hoc_phan_id);

                                        return (
                                          <div
                                            key={slot.id || originalIdx}
                                            className={`p-1.5 rounded-xl border text-[11px] leading-tight shadow-sm relative group transition-all ${cColor.bg} ${cColor.border} ${cColor.text}`}
                                          >
                                            <div className="flex items-start justify-between gap-1">
                                              <span className="font-extrabold truncate text-[11px]">
                                                {courseObj ? courseObj.ma_lhp : 'Chưa chọn'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveWeeklySlot(originalIdx)}
                                                title="Xóa buổi này"
                                                className="opacity-60 hover:opacity-100 hover:text-rose-600 transition-opacity p-0.5 rounded cursor-pointer"
                                              >
                                                <Trash2 size={11} />
                                              </button>
                                            </div>

                                            <div className="font-semibold text-[10px] truncate text-slate-700 mt-0.5">
                                              {courseObj ? courseObj.ten_mon : 'Nhấp để chọn môn'}
                                            </div>

                                            <div className="flex items-center justify-between gap-1 text-[9px] text-slate-600 font-mono mt-1 pt-1 border-t border-slate-200/60">
                                              <span className="flex items-center gap-0.5 font-bold">
                                                <Clock size={9} /> {slot.gio_bat_dau}-{slot.gio_ket_thuc}
                                              </span>
                                              <span className="flex items-center gap-0.5 font-bold text-blue-700 bg-white/90 px-1 rounded">
                                                <MapPin size={9} /> {slot.phong_hoc || '---'}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}

                                      {/* Cột Chủ Nhật: hiển thị Nghỉ */}
                                      {isSunday && (
                                        <div className="h-full min-h-[68px] rounded-xl bg-slate-100/50 border border-dashed border-slate-200 flex flex-col items-center justify-center p-1 text-slate-400 select-none">
                                          <span className="text-[10px] font-bold">Nghỉ</span>
                                          <span className="text-[9px] text-slate-400">Cuối tuần</span>
                                        </div>
                                      )}

                                      {/* Nếu ô hoàn toàn trống và không phải Chủ Nhật -> hiển thị nút click để thêm */}
                                      {!isSunday && matchingDrafts.length === 0 && existingSessionsInSlot.length === 0 && (
                                        <button
                                          type="button"
                                          onClick={() => handleAddWeeklySlot(d.dayIndex, shift.label)}
                                          title={`Thêm môn học vào ${d.dayName} - ${shift.key}`}
                                          className="w-full h-full min-h-[68px] rounded-xl border border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 flex flex-col items-center justify-center gap-1 text-slate-300 hover:text-blue-600 transition-all cursor-pointer group"
                                        >
                                          <Plus size={13} className="group-hover:scale-125 transition-transform" />
                                          <span className="text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                                            + Xếp môn
                                          </span>
                                        </button>
                                      )}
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
                  );
                })()}
              </div>
            </div>

            {/* Footer của Modal Thiết kế Lịch tuần */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-600 font-medium">
                Tổng số buổi dự kiến tạo:{' '}
                <strong className="text-blue-700 text-sm font-bold">
                  {weeklySlots.length} buổi/tuần × {repeatWeeks} tuần = {weeklySlots.length * repeatWeeks} buổi học
                </strong>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSaveWeeklySchedule}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer"
                >
                  <CheckSquare size={15} />
                  {loading ? 'Đang khởi tạo...' : `Lưu tất cả ${weeklySlots.length * repeatWeeks} buổi học vào Lịch trình`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================
             CHẾ ĐỘ THÊM 1 BUỔI HỌC (TỰ ĐỘNG CONVERT THEO NGÀY & CA ĐÃ CHỌN TRÊN LỊCH)
             ======================================================== */
          <form onSubmit={handleCreateSession} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Banner hiển thị Ngày & Ca học đã chọn tự động convert */}
            {createForm.isFromGrid ? (
              <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <CalendarDays size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-blue-600 block">
                      Vị trí đã chọn trên Thời khóa biểu
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-900 leading-tight">
                      {createForm.dayName ? `${createForm.dayName} ` : ''}
                      {createForm.ngay_hoc ? `(${new Date(createForm.ngay_hoc).toLocaleDateString('vi-VN')})` : ''} •{' '}
                      <span className="text-blue-700">{createForm.ca_hoc}</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Thời gian được tự động chuyển đổi theo ca học đã chọn.
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-mono font-bold inline-block shadow-sm">
                    ⏰ {createForm.gio_bat_dau} - {createForm.gio_ket_thuc}
                  </span>
                  <span className="block text-[10px] text-emerald-600 font-bold mt-1">
                    ✓ Đã convert chuẩn
                  </span>
                </div>
              </div>
            ) : null}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Lớp học phần (Môn học) *
                </label>
                <span className="text-[11px] font-semibold text-blue-600">
                  ({modalFilteredCourses.length} môn phù hợp bộ lọc)
                </span>
              </div>
              <CourseSearchSelect
                required
                value={createForm.lop_hoc_phan_id}
                courses={modalFilteredCourses}
                allCourses={courses}
                placeholder="-- Tìm & chọn môn học / lớp học phần --"
                onChange={(cId, foundCourse) => {
                  const targetCourse = foundCourse || courses.find((c) => String(c.id) === String(cId));
                  setCreateForm({
                    ...createForm,
                    lop_hoc_phan_id: cId,
                    phong_hoc: targetCourse?.phong_hoc_mac_dinh || createForm.phong_hoc
                  });
                }}
              />

              {/* Chi tiết Khoa & Lớp của môn học đã chọn */}
              {(() => {
                const chosenCourse = courses.find((c) => String(c.id) === String(createForm.lop_hoc_phan_id));
                if (!chosenCourse) return null;
                return (
                  <div className="flex items-center gap-2 flex-wrap text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-slate-700 mt-2">
                    <span className="font-bold text-blue-700 flex items-center gap-1">
                      <Building2 size={13} className="text-blue-600" /> {chosenCourse.ten_khoa || 'Khoa chung'}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="font-bold text-indigo-700 flex items-center gap-1">
                      <Users size={13} className="text-indigo-600" /> Lớp: {chosenCourse.enrolled_class_names || 'Tất cả sinh viên đăng ký'}
                    </span>
                    {chosenCourse.ten_giang_vien && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-600 font-medium">Giảng viên: {chosenCourse.ten_giang_vien}</span>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Nếu không phải click từ ô lưới lịch thì hiện chọn ngày và ca như bình thường */}
            {!createForm.isFromGrid && (
              <>
                {(() => {
                  const chosenCourse = courses.find((c) => String(c.id) === String(createForm.lop_hoc_phan_id));
                  const semMin = chosenCourse?.hoc_ky_ngay_bat_dau || undefined;
                  const semMax = chosenCourse?.hoc_ky_ngay_ket_thuc || undefined;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Ngày học *
                        </label>
                        <input
                          type="date"
                          required
                          min={semMin}
                          max={semMax}
                          value={createForm.ngay_hoc}
                          onChange={(e) => setCreateForm({ ...createForm, ngay_hoc: e.target.value })}
                          className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                        {semMin && semMax && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Khung {chosenCourse.ten_hoc_ky}: {formatYmdVi(semMin)} – {formatYmdVi(semMax)}
                          </p>
                        )}
                      </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Ca học mẫu
                    </label>
                    <select
                      value={STANDARD_SHIFTS.some((s) => s.label === createForm.ca_hoc) ? createForm.ca_hoc : 'custom'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val !== 'custom') {
                          const shift = STANDARD_SHIFTS.find((s) => s.label === val);
                          if (shift) {
                            setCreateForm({
                              ...createForm,
                              ca_hoc: shift.label,
                              gio_bat_dau: shift.start,
                              gio_ket_thuc: shift.end
                            });
                          }
                        }
                      }}
                      className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      {STANDARD_SHIFTS.map((s, idx) => (
                        <option key={idx} value={s.label}>
                          {s.label}
                        </option>
                      ))}
                      <option value="custom">⚙️ Tùy chỉnh giờ...</option>
                    </select>
                  </div>
                </div>
                  );
                })()}

                {/* Ô điều chỉnh Giờ Bắt Đầu - Giờ Kết Thúc linh hoạt */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold text-slate-600 block">
                    Khung giờ học thực tế (Bắt đầu - Kết thúc):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Giờ bắt đầu
                      </label>
                      <input
                        type="time"
                        required
                        value={createForm.gio_bat_dau}
                        onChange={(e) => {
                          const newStart = e.target.value;
                          const newCa = `Ca (${newStart} - ${createForm.gio_ket_thuc})`;
                          setCreateForm({ ...createForm, gio_bat_dau: newStart, ca_hoc: newCa });
                        }}
                        className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Giờ kết thúc
                      </label>
                      <input
                        type="time"
                        required
                        value={createForm.gio_ket_thuc}
                        onChange={(e) => {
                          const newEnd = e.target.value;
                          const newCa = `Ca (${createForm.gio_bat_dau} - ${newEnd})`;
                          setCreateForm({ ...createForm, gio_ket_thuc: newEnd, ca_hoc: newCa });
                        }}
                        className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                      />
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600">
                    Định dạng lưu: <strong className="text-blue-700">{createForm.ca_hoc}</strong>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phòng học *
              </label>
              <input
                type="text"
                required
                list="common-schedule-rooms"
                placeholder="vd: P.402 hoặc B402 - Phòng học 402"
                value={createForm.phong_hoc}
                onChange={(e) => setCreateForm({ ...createForm, phong_hoc: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ghi chú nội dung buổi học
              </label>
              <input
                type="text"
                placeholder="vd: Buổi 1: Giới thiệu đề cương môn học..."
                value={createForm.ghi_chu}
                onChange={(e) => setCreateForm({ ...createForm, ghi_chu: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus size={14} /> Thêm Buổi học vào Lịch
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tạo Lịch Tự Động Theo Tuần */}
      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        title="Tạo Lịch Học Tự Động Theo Tuần (Batch Scheduler)"
      >
        <form onSubmit={handleBulkCreate} className="space-y-4">
          <div className="bg-emerald-50/80 p-3 rounded-xl border border-emerald-200 text-emerald-800 text-xs">
            💡 Hệ thống sẽ tự động tính toán và sinh ra các buổi học cố định theo tuần kể từ ngày bắt đầu.
          </div>

          {/* Phân loại Khoa & Lớp trong modal tự động */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Building2 size={13} className="text-blue-600" /> Khoa đào tạo
              </label>
              <select
                value={modalFacultyId}
                onChange={(e) => {
                  const newFacId = e.target.value;
                  setModalFacultyId(newFacId);
                  if (newFacId !== 'all') {
                    const cls = classes.find((c) => String(c.id) === String(modalClassId));
                    if (cls && String(cls.khoa_id) !== String(newFacId)) {
                      setModalClassId('all');
                    }
                  }
                }}
                className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 focus:outline-none"
              >
                <option value="all">-- Tất cả các Khoa --</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.ten_khoa}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Users size={13} className="text-indigo-600" /> Lớp sinh hoạt
              </label>
              <select
                value={modalClassId}
                onChange={(e) => setModalClassId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 focus:outline-none"
              >
                <option value="all">-- Tất cả các Lớp --</option>
                {modalFilteredClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.ten_lop}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700">
                Lớp học phần *
              </label>
              <span className="text-[11px] font-semibold text-blue-600">
                ({modalFilteredCourses.length} môn khả dụng)
              </span>
            </div>
            <CourseSearchSelect
              required
              showRequiredSessions
              value={bulkForm.lop_hoc_phan_id}
              courses={modalFilteredCourses}
              allCourses={courses}
              placeholder="-- Tìm & chọn lớp học phần --"
              onChange={(cId, foundCourse) => {
                const targetCourse = foundCourse || courses.find((c) => String(c.id) === String(cId));
                setBulkForm({
                  ...bulkForm,
                  lop_hoc_phan_id: cId,
                  so_buoi: targetCourse?.so_buoi_hoc || 15,
                  phong_hoc: targetCourse?.phong_hoc_mac_dinh || bulkForm.phong_hoc
                });
              }}
            />
          </div>

          {(() => {
            const chosenBulkCourse = courses.find((c) => String(c.id) === String(bulkForm.lop_hoc_phan_id));
            const semMin = chosenBulkCourse?.hoc_ky_ngay_bat_dau || undefined;
            const semMax = chosenBulkCourse?.hoc_ky_ngay_ket_thuc || undefined;
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ngày bắt đầu buổi đầu tiên *
                  </label>
                  <input
                    type="date"
                    required
                    min={semMin}
                    max={semMax}
                    value={bulkForm.ngay_bat_dau}
                    onChange={(e) => setBulkForm({ ...bulkForm, ngay_bat_dau: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  {semMin && semMax && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Khung {chosenBulkCourse.ten_hoc_ky}: {formatYmdVi(semMin)} – {formatYmdVi(semMax)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tổng số buổi cần tạo *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    required
                    value={bulkForm.so_buoi}
                    onChange={(e) => setBulkForm({ ...bulkForm, so_buoi: parseInt(e.target.value) || 15 })}
                    className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ca học mẫu cố định *
              </label>
              <select
                value={STANDARD_SHIFTS.some(s => s.label === bulkForm.ca_hoc) ? bulkForm.ca_hoc : 'custom'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== 'custom') {
                    const shift = STANDARD_SHIFTS.find(s => s.label === val);
                    if (shift) {
                      setBulkForm({
                        ...bulkForm,
                        ca_hoc: shift.label,
                        gio_bat_dau: shift.start,
                        gio_ket_thuc: shift.end
                      });
                    }
                  }
                }}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {STANDARD_SHIFTS.map((s, idx) => (
                  <option key={idx} value={s.label}>
                    {s.label}
                  </option>
                ))}
                <option value="custom">⚙️ Tùy chỉnh giờ...</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phòng học *
              </label>
              <input
                type="text"
                required
                list="common-schedule-rooms"
                value={bulkForm.phong_hoc}
                onChange={(e) => setBulkForm({ ...bulkForm, phong_hoc: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Ô Giờ bắt đầu - Giờ kết thúc cho Bulk */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
            <span className="text-[11px] font-bold text-slate-600 block">
              Khung giờ các ca học tạo tự động:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Giờ bắt đầu
                </label>
                <input
                  type="time"
                  required
                  value={bulkForm.gio_bat_dau}
                  onChange={(e) => {
                    const newStart = e.target.value;
                    const newCa = `Ca (${newStart} - ${bulkForm.gio_ket_thuc})`;
                    setBulkForm({ ...bulkForm, gio_bat_dau: newStart, ca_hoc: newCa });
                  }}
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Giờ kết thúc
                </label>
                <input
                  type="time"
                  required
                  value={bulkForm.gio_ket_thuc}
                  onChange={(e) => {
                    const newEnd = e.target.value;
                    const newCa = `Ca (${bulkForm.gio_bat_dau} - ${newEnd})`;
                    setBulkForm({ ...bulkForm, gio_ket_thuc: newEnd, ca_hoc: newCa });
                  }}
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                />
              </div>
            </div>
            <div className="text-[11px] font-mono text-slate-600">
              Ca học tạo hàng tuần: <strong className="text-emerald-700">{bulkForm.ca_hoc}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsBulkModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              {loading ? 'Đang tạo...' : `Khởi tạo ${bulkForm.so_buoi} buổi học`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Sửa Buổi Học Thông Minh */}
      {editSession && (
        <Modal
          isOpen={Boolean(editSession)}
          onClose={() => setEditSession(null)}
          title={`Chỉnh sửa Buổi học #${editSession.id}`}
        >
          <form onSubmit={handleUpdateSession} className="space-y-4">
            {/* Lớp học phần có thể thay đổi */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Lớp học phần phụ trách *
              </label>
              <select
                required
                value={editForm.lop_hoc_phan_id}
                onChange={(e) => setEditForm({ ...editForm, lop_hoc_phan_id: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ma_lhp} - {c.ten_lhp} ({c.ten_mon})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ngày học *
                </label>
                <input
                  type="date"
                  required
                  value={editForm.ngay_hoc}
                  onChange={(e) => setEditForm({ ...editForm, ngay_hoc: e.target.value })}
                  className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ca học mẫu
                </label>
                <select
                  value={STANDARD_SHIFTS.some(s => s.label === editForm.ca_hoc) ? editForm.ca_hoc : 'custom'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val !== 'custom') {
                      const shift = STANDARD_SHIFTS.find(s => s.label === val);
                      if (shift) {
                        setEditForm({
                          ...editForm,
                          ca_hoc: shift.label,
                          gio_bat_dau: shift.start,
                          gio_ket_thuc: shift.end
                        });
                      }
                    }
                  }}
                  className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {/* Nếu ca_hoc hiện tại chưa có trong mẫu chuẩn, giữ nguyên để không bị đổi sang Ca 1 */}
                  {!STANDARD_SHIFTS.some(s => s.label === editForm.ca_hoc) && editForm.ca_hoc && (
                    <option value={editForm.ca_hoc}>
                      ★ {editForm.ca_hoc} (Hiện tại)
                    </option>
                  )}
                  <optgroup label="Danh sách ca học chuẩn">
                    {STANDARD_SHIFTS.map((s, idx) => (
                      <option key={idx} value={s.label}>
                        {s.label}
                      </option>
                    ))}
                  </optgroup>
                  <option value="custom">⚙️ Tự do tùy chỉnh giờ (Custom)...</option>
                </select>
              </div>
            </div>

            {/* Ô tinh chỉnh Giờ Bắt Đầu - Giờ Kết Thúc */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
              <span className="text-[11px] font-bold text-slate-600 block">
                Khung giờ buổi học (Giờ bắt đầu - Giờ kết thúc):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Giờ bắt đầu
                  </label>
                  <input
                    type="time"
                    required
                    value={editForm.gio_bat_dau}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      const newCa = `Ca (${newStart} - ${editForm.gio_ket_thuc})`;
                      setEditForm({ ...editForm, gio_bat_dau: newStart, ca_hoc: newCa });
                    }}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Giờ kết thúc
                  </label>
                  <input
                    type="time"
                    required
                    value={editForm.gio_ket_thuc}
                    onChange={(e) => {
                      const newEnd = e.target.value;
                      const newCa = `Ca (${editForm.gio_bat_dau} - ${newEnd})`;
                      setEditForm({ ...editForm, gio_ket_thuc: newEnd, ca_hoc: newCa });
                    }}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-600">
                Ca học cập nhật: <strong className="text-blue-700">{editForm.ca_hoc}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phòng học *
                </label>
                <input
                  type="text"
                  required
                  list="common-schedule-rooms"
                  value={editForm.phong_hoc}
                  onChange={(e) => setEditForm({ ...editForm, phong_hoc: e.target.value })}
                  className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cổng điểm danh Face AI
                </label>
                <select
                  value={editForm.is_active ? '1' : '0'}
                  onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === '1' })}
                  className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="1">🟢 Mở cổng điểm danh</option>
                  <option value="0">🔒 Khóa cổng điểm danh</option>
                </select>
              </div>
            </div>

            {editForm.is_active &&
              (editSession.reopen_status === 'PENDING' ||
                editSession.is_expired ||
                editSession.time_window_status === 'EXPIRED') && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                      <Unlock size={14} className="text-amber-600 shrink-0" />
                      Mở lại cổng điểm danh cho buổi học hết giờ / đang chờ duyệt
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-amber-900">
                      <span>Gia hạn:</span>
                      <select
                        value={editForm.reopen_duration_minutes || 45}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            reopen_duration_minutes: Number(e.target.value) || 45
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        <option value={30}>30 phút</option>
                        <option value={45}>45 phút</option>
                        <option value={60}>60 phút</option>
                        <option value={90}>90 phút</option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Khi bấm <b>Lưu Thay Đổi</b>, hệ thống sẽ tự động <b>phê duyệt yêu cầu mở lại cổng</b>, thông báo ngay tới Giảng viên và mở cổng nhận diện (bắt buộc đứng đúng vị trí GPS đã cấu hình trong Admin).
                  </p>
                </div>
              )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ghi chú nội dung buổi học
              </label>
              <input
                type="text"
                placeholder="vd: Buổi 2: Kiểm tra giữa kỳ / Thuyết trình nhóm..."
                value={editForm.ghi_chu}
                onChange={(e) => setEditForm({ ...editForm, ghi_chu: e.target.value })}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditSession(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                Lưu Thay Đổi
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Chi tiết buổi học */}
      {detailSession && (
        <Modal
          isOpen={Boolean(detailSession)}
          onClose={() => setDetailSession(null)}
          title="Thông Tin Chi Tiết Buổi Học"
        >
          <div className="flex flex-col gap-4 max-h-[75vh] overflow-y-auto pr-0.5">
            <div className="border-b border-slate-200 pb-3.5">
              <div className="text-base sm:text-lg font-bold text-slate-900">
                {detailSession.ten_lhp}
              </div>
              <div className="text-xs sm:text-sm text-slate-500 mt-1">
                Mã LHP: <span className="font-mono font-semibold text-[#1B4498]">{detailSession.ma_lhp}</span> • Môn: {detailSession.ten_mon}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg">
                <span className="text-xs text-slate-500 block">Thời gian học</span>
                <span className="text-sm font-semibold text-slate-900">
                  {new Date(detailSession.ngay_hoc).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                </span>
                <div className="text-xs text-slate-600 mt-0.5">{formatCaHoc(detailSession.ca_hoc)}</div>
              </div>

              <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg">
                <span className="text-xs text-slate-500 block">Phòng học</span>
                <span className="text-sm font-semibold text-slate-900">
                  {detailSession.phong_hoc}
                </span>
                <div className="text-xs text-slate-600 mt-0.5">GV: {detailSession.ten_giang_vien || 'Chưa phân công'}</div>
              </div>
            </div>

            <div className="bg-slate-100 p-3.5 rounded-xl">
              <span className="text-xs font-semibold text-slate-700 block mb-2">
                Thống kê điểm danh Face AI
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-center">
                <div className="bg-white p-2.5 rounded-lg">
                  <div className="text-lg font-bold text-slate-900">{detailSession.total_enrolled || 0}</div>
                  <div className="text-[11px] text-slate-500">Sĩ số lớp</div>
                </div>
                <div className="bg-emerald-50 p-2.5 rounded-lg">
                  <div className="text-lg font-bold text-emerald-600">{detailSession.count_present || 0}</div>
                  <div className="text-[11px] text-emerald-700">Đúng giờ</div>
                </div>
                <div className="bg-amber-50 p-2.5 rounded-lg">
                  <div className="text-lg font-bold text-amber-600">{detailSession.count_late || 0}</div>
                  <div className="text-[11px] text-amber-700">Đi muộn</div>
                </div>
                <div className="bg-rose-50 p-2.5 rounded-lg">
                  <div className="text-lg font-bold text-rose-600">{detailSession.count_absent || 0}</div>
                  <div className="text-[11px] text-rose-700">Vắng mặt</div>
                </div>
              </div>
            </div>

            {detailSession.ghi_chu && (
              <div className="text-xs sm:text-sm text-slate-600">
                <strong>Ghi chú:</strong> {detailSession.ghi_chu}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDetailSession(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer font-semibold text-sm text-slate-700"
              >
                Đóng
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
