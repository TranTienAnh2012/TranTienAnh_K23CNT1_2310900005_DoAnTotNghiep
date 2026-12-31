import React, { useState, useEffect, useMemo, useRef } from 'react';
import { studentService } from '../../services/studentService';
import { useNavigate, Link } from 'react-router-dom';
import {
  toLocalYmd,
  getTodayLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel,
  findActiveSemester,
  computeWeekOffsetForDate,
  getSemesterTimeMeta
} from '../../utils/semesterUtils';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Users,
  LayoutGrid,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Building2,
  Layers,
  Search,
  X,
  Camera,
  BookOpen,
  GraduationCap,
  Sparkles,
  AlertCircle,
  UserCheck,
  Check,
  Filter,
  ArrowRight
} from 'lucide-react';

export default function StudentSchedule() {
  const navigate = useNavigate();

  // Dữ liệu thời khóa biểu & bộ lọc
  const [sessions, setSessions] = useState([]);
  const [myInfo, setMyInfo] = useState(null);
  const [faculties, setFaculties] = useState([]);
  const [classes, setClasses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Chế độ tra cứu: 'my_schedule' (Lịch cá nhân) | 'by_class' (Băm nhỏ theo Khoa -> Lớp)
  const [filterMode, setFilterMode] = useState('my_schedule');

  // Lựa chọn Khoa & Lớp
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');
  const initializedSemesterRef = useRef(false);

  // Chế độ hiển thị: 'grid' (Lưới thời khóa biểu theo tuần) | 'cards' (Danh sách thẻ buổi học)
  const [viewMode, setViewMode] = useState('grid');

  // Quản lý Tuần cho chế độ Thời Khóa Biểu (0 = tuần hiện tại)
  const [weekOffset, setWeekOffset] = useState(0);

  // Bộ lọc môn học
  const [subjectFilter, setSubjectFilter] = useState('all');

  // Modal xem chi tiết Buổi học & Danh sách Sinh viên
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');

  // Các ca học chuẩn
  const STANDARD_SHIFTS = [
    { id: 'ca1', label: 'Ca 1 (07:00 - 09:15)', name: 'Ca 1', start: '07:00', end: '09:15' },
    { id: 'ca2', label: 'Ca 2 (09:15 - 11:45)', name: 'Ca 2', start: '09:15', end: '11:45' },
    { id: 'ca3', label: 'Ca 3 (13:00 - 15:15)', name: 'Ca 3', start: '13:00', end: '15:15' },
    { id: 'ca4', label: 'Ca 4 (15:00 - 17:45)', name: 'Ca 4', start: '15:00', end: '17:45' },
    { id: 'ca5', label: 'Ca 5 (18:00 - 20:15)', name: 'Ca 5', start: '18:00', end: '20:15' }
  ];

  // Helper tính toán các ngày trong tuần đang chọn
  const weekDays = useMemo(() => {
    const now = new Date();
    // Chuyển về đầu tuần (Thứ Hai)
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1) + weekOffset * 7;
    const monday = new Date(now.setDate(diff));

    const days = [];
    const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

    const todayStr = getTodayLocalYmd();

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = toLocalYmd(d);
      const isToday = todayStr === dateStr;

      days.push({
        name: dayNames[i],
        dateStr,
        dayNumber: d.getDate(),
        month: d.getMonth() + 1,
        year: d.getFullYear(),
        isToday
      });
    }
    return days;
  }, [weekOffset]);

  // Danh sách các Lớp được lọc theo Khoa đang chọn
  const filteredClasses = useMemo(() => {
    if (!selectedFacultyId) return classes;
    return classes.filter((c) => String(c.khoa_id) === String(selectedFacultyId));
  }, [classes, selectedFacultyId]);

  // Tải dữ liệu thời khóa biểu
  const loadScheduleData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {
        mode: filterMode,
        hoc_ky_id: selectedSemesterId
      };

      if (filterMode === 'by_class') {
        if (selectedFacultyId) params.khoa_id = selectedFacultyId;
        if (selectedClassId) params.lop_id = selectedClassId;
      }

      const res = await studentService.getSchedule(params);
      if (res.success) {
        setSessions(res.data || []);
        if (res.faculties) setFaculties(res.faculties);
        if (res.classes) setClasses(res.classes);
        if (res.semesters) {
          setSemesters(res.semesters);
          if (!initializedSemesterRef.current && res.semesters.length > 0) {
            initializedSemesterRef.current = true;
            const activeSem = findActiveSemester(res.semesters);
            if (activeSem && String(activeSem.id) !== String(selectedSemesterId)) {
              setSelectedSemesterId(String(activeSem.id));
            }
          }
        }
        if (res.myInfo) {
          setMyInfo(res.myInfo);
          // Khởi tạo giá trị mặc định cho khoa và lớp nếu chưa chọn
          if (!selectedFacultyId && res.myInfo.khoa_id) {
            setSelectedFacultyId(String(res.myInfo.khoa_id));
          }
          if (!selectedClassId && res.myInfo.lop_id) {
            setSelectedClassId(String(res.myInfo.lop_id));
          }
        }
      }
    } catch (err) {
      console.warn('Lỗi nạp lịch học sinh viên:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadScheduleData();
  }, [filterMode, selectedFacultyId, selectedClassId, selectedSemesterId]);

  // Chuyển đổi khi đổi Khoa -> tự chọn lớp đầu tiên của khoa đó
  const handleFacultyChange = (newFacultyId) => {
    setSelectedFacultyId(newFacultyId);
    const classesInFaculty = classes.filter((c) => String(c.khoa_id) === String(newFacultyId));
    if (classesInFaculty.length > 0) {
      setSelectedClassId(String(classesInFaculty[0].id));
    } else {
      setSelectedClassId('');
    }
  };

  // Nạp chi tiết buổi học và danh sách sinh viên
  const openSessionDetail = async (sessionId) => {
    setSelectedSessionId(sessionId);
    setLoadingDetail(true);
    setStudentSearchTerm('');
    try {
      const res = await studentService.getSessionStudentDetails(sessionId);
      if (res.success) {
        setSessionDetail(res.data);
      }
    } catch (err) {
      console.error('Lỗi nạp chi tiết sinh viên buổi học:', err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeSessionDetail = () => {
    setSelectedSessionId(null);
    setSessionDetail(null);
  };

  // Lọc sinh viên trong modal chi tiết
  const filteredStudents = useMemo(() => {
    if (!sessionDetail?.students) return [];
    if (!studentSearchTerm.trim()) return sessionDetail.students;
    const term = studentSearchTerm.toLowerCase().trim();
    return sessionDetail.students.filter(
      (s) =>
        s.ho_ten?.toLowerCase().includes(term) ||
        s.ma_sv?.toLowerCase().includes(term) ||
        s.ten_lop?.toLowerCase().includes(term)
    );
  }, [sessionDetail, studentSearchTerm]);

  // Danh sách các môn duy nhất trong các ca học để lọc nhanh
  const uniqueSubjects = useMemo(() => {
    const map = new Map();
    sessions.forEach((s) => {
      if (s.ten_mon && !map.has(s.ten_mon)) {
        map.set(s.ten_mon, s.ten_mon);
      }
    });
    return Array.from(map.values());
  }, [sessions]);

  // Helper map ca học
  const getShiftIndex = (caHocStr) => {
    if (!caHocStr || caHocStr === 0 || caHocStr === '0') return 0;
    const lower = String(caHocStr).toLowerCase();
    if (lower.includes('ca 1') || lower.includes('07:00') || lower.includes('07:30')) return 0;
    if (lower.includes('ca 2') || lower.includes('09:15') || lower.includes('09:30') || lower.includes('10:00')) return 1;
    if (lower.includes('ca 3') || lower.includes('13:00') || lower.includes('13:30')) return 2;
    if (lower.includes('ca 4') || lower.includes('15:00') || lower.includes('15:30')) return 3;
    if (lower.includes('ca 5') || lower.includes('18:00')) return 4;
    return 0;
  };

  const formatCaHoc = (caHoc) => {
    if (!caHoc || caHoc === 0 || caHoc === '0') return 'Ca 1 (07:00 - 09:15)';
    return String(caHoc);
  };

  // Học kỳ đang chọn & kiểm tra tuần hiển thị có nằm trong học kỳ không
  const selectedSemesterObj = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return null;
    return semesters.find((s) => String(s.id) === String(selectedSemesterId)) || null;
  }, [semesters, selectedSemesterId]);

  const activeSemesterObj = useMemo(() => findActiveSemester(semesters), [semesters]);

  const isWeekOutsideSelectedSemester = useMemo(() => {
    if (!selectedSemesterObj || !weekDays.length) return false;
    const semStart = toLocalYmd(selectedSemesterObj.ngay_bat_dau);
    const semEnd = toLocalYmd(selectedSemesterObj.ngay_ket_thuc);
    if (!semStart || !semEnd) return false;
    const weekStart = weekDays[0].dateStr;
    const weekEnd = weekDays[6].dateStr;
    return weekEnd < semStart || weekStart > semEnd;
  }, [selectedSemesterObj, weekDays]);

  const handleSemesterChange = (newSemesterId) => {
    setSelectedSemesterId(newSemesterId);
    setSubjectFilter('all');
    if (newSemesterId === 'all') {
      setWeekOffset(0);
      return;
    }
    const targetSem = semesters.find((s) => String(s.id) === String(newSemesterId));
    if (!targetSem) return;
    const meta = getSemesterTimeMeta(targetSem);
    if (meta.isCurrentByDate) {
      setWeekOffset(0);
    } else if (meta.start) {
      setWeekOffset(computeWeekOffsetForDate(meta.start));
    }
  };

  // Helper chuẩn hóa ngày YYYY-MM-DD an toàn múi giờ địa phương
  const formatLocalDateStr = (dateInput) => toLocalYmd(dateInput);

  // Tìm các buổi học cho 1 ngày và 1 ca
  const getSessionsForCell = (dateStr, shiftIdx) => {
    return sessions.filter((s) => {
      const sDate = formatLocalDateStr(s.ngay_hoc);
      if (sDate !== dateStr) return false;
      const sShift = getShiftIndex(s.ca_hoc);
      if (sShift !== shiftIdx) return false;
      if (subjectFilter !== 'all' && s.ten_mon !== subjectFilter) return false;
      return true;
    });
  };

  // Lấy toàn bộ các buổi học trong 1 ngày (dùng cho Mobile Day Agenda)
  const getSessionsForDay = (dateStr) => {
    return sessions
      .filter((s) => {
        const sDate = formatLocalDateStr(s.ngay_hoc);
        if (sDate !== dateStr) return false;
        if (subjectFilter !== 'all' && s.ten_mon !== subjectFilter) return false;
        return true;
      })
      .sort((a, b) => getShiftIndex(a.ca_hoc) - getShiftIndex(b.ca_hoc));
  };

  // Ngày hiện tại (theo giờ địa phương)
  const todayStr = getTodayLocalYmd();

  return (
    <div className="max-w-[1400px] mx-auto pb-14 space-y-5">
      {/* 1. Header Banner (Clean White) */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 text-slate-900 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#1B4498] text-xs font-bold mb-2">
            <CalendarDays size={15} /> THỜI KHÓA BIỂU &amp; LỊCH HỌC SINH VIÊN
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            Lịch Học &amp; Danh Sách Lớp Sinh Viên
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Theo dõi thời khóa biểu học phần, tra cứu lịch học theo Khoa &amp; Lớp, xem danh sách sinh viên cùng học và trạng thái điểm danh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => loadScheduleData(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            <span>Làm mới lịch</span>
          </button>

          <Link
            to="/student/checkin"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
          >
            <Camera size={15} />
            <span>Điểm danh FaceAI + GPS</span>
          </Link>
        </div>
      </div>

      {/* 2. Thanh Điều Khiển & Bộ Lọc Băm Nhỏ Theo Khoa -> Lớp */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col gap-4">
        {/* Hàng 1: Tabs chuyển chế độ xem */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          {/* Switch Chế độ tra cứu: Lịch cá nhân */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilterMode('my_schedule')}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors ${
                filterMode === 'my_schedule'
                  ? 'bg-[#1B4498] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <UserCheck size={16} />
              <span>Lịch học của tôi ({myInfo?.ten_lop || 'Lớp của bạn'})</span>
            </button>
          </div>

          {/* Switch Kiểu hiển thị: Lưới Tuần vs Thẻ Danh Sách */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Chế độ xem:</span>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg font-bold text-xs cursor-pointer transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid size={14} /> Lưới Tuần
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg font-bold text-xs cursor-pointer transition-all ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Calendar size={14} /> Thẻ Danh Sách
              </button>
            </div>
          </div>
        </div>

        {/* Hàng 2: Bộ chọn chi tiết Khoa -> Lớp (khi ở chế độ băm nhỏ) */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {filterMode === 'by_class' && (
            <>
              {/* Chọn Khoa */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Building2 size={16} className="text-slate-500 shrink-0" />
                <span className="text-xs font-bold text-slate-700 shrink-0">Khoa:</span>
                <select
                  value={selectedFacultyId}
                  onChange={(e) => handleFacultyChange(e.target.value)}
                  className="flex-1 sm:flex-initial px-3 py-2 min-h-[42px] rounded-xl border border-slate-300 text-base sm:text-sm font-semibold text-slate-900 outline-none bg-slate-50 focus:border-[#1B4498]"
                >
                  <option value="">-- Tất cả các Khoa --</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.ten_khoa} ({f.ma_khoa})
                    </option>
                  ))}
                </select>
              </div>

              {/* Chọn Lớp sinh hoạt */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <GraduationCap size={16} className="text-slate-500 shrink-0" />
                <span className="text-xs font-bold text-slate-700 shrink-0">Lớp sinh viên:</span>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="flex-1 sm:flex-initial sm:min-w-[180px] px-3 py-2 min-h-[42px] rounded-xl border border-slate-300 text-base sm:text-sm font-semibold text-slate-900 outline-none bg-slate-50 focus:border-[#1B4498]"
                >
                  <option value="">-- Tất cả các Lớp --</option>
                  {filteredClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ten_lop} ({c.total_students || 0} SV)
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Chọn Học kỳ */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
            <span className="text-xs font-bold text-slate-700 shrink-0">Học kỳ:</span>
            <select
              value={selectedSemesterId}
              onChange={(e) => handleSemesterChange(e.target.value)}
              className="w-full sm:w-auto sm:flex-initial min-w-0 px-3 py-2 min-h-[44px] sm:min-h-[42px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 outline-none bg-slate-50 focus:border-[#1B4498] truncate"
            >
              <option value="all">Tất cả học kỳ</option>
              {semesters.map((hk) => (
                <option key={hk.id} value={hk.id}>
                  {formatSemesterOptionLabel(hk)}
                </option>
              ))}
            </select>
          </div>

          {/* Lọc theo môn học */}
          {uniqueSubjects.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <BookOpen size={15} className="text-slate-500 shrink-0" />
                <span className="text-xs font-bold text-slate-700">Môn học:</span>
              </div>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full sm:w-auto sm:flex-initial min-w-0 px-3 py-2 min-h-[44px] sm:min-h-[42px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 outline-none bg-slate-50 focus:border-[#1B4498] truncate"
              >
                <option value="all">Tất cả môn học ({uniqueSubjects.length})</option>
                {uniqueSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Thông tin lớp hiện tại của sinh viên */}
          {myInfo && (
            <div className="sm:ml-auto text-xs text-slate-500">
              Lớp của bạn: <b className="text-[#1B4498]">{myInfo.ten_lop}</b> | Khoa:{' '}
              <b className="text-slate-900">{myInfo.ten_khoa}</b>
            </div>
          )}
        </div>
      </div>

      {/* 3. Chế độ Xem Lưới Tuần (Weekly Grid View) */}
      {viewMode === 'grid' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Thanh chuyển tuần */}
          <div className="p-4 sm:px-6 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-3 sm:flex sm:flex-nowrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <button
                onClick={() => setWeekOffset((prev) => prev - 1)}
                className="whitespace-nowrap inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-2 min-h-[44px] md:min-h-[40px] rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
              >
                <ChevronLeft size={15} className="shrink-0" />
                <span className="sm:hidden">Trước</span>
                <span className="hidden sm:inline">Tuần trước</span>
              </button>

              <button
                onClick={() => setWeekOffset(0)}
                className={`whitespace-nowrap px-2 sm:px-3.5 py-2 min-h-[44px] md:min-h-[40px] rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  weekOffset === 0
                    ? 'bg-[#1B4498] text-white'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="sm:hidden">Hiện tại</span>
                <span className="hidden sm:inline">Tuần hiện tại</span>
              </button>

              <button
                onClick={() => setWeekOffset((prev) => prev + 1)}
                className="whitespace-nowrap inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-2 min-h-[44px] md:min-h-[40px] rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
              >
                <span className="sm:hidden">Tuần sau</span>
                <span className="hidden sm:inline">Tuần tiếp theo</span>
                <ChevronRight size={15} className="shrink-0" />
              </button>
            </div>

            <div className="text-xs sm:text-sm font-bold text-slate-900">
              Từ {weekDays[0].dayNumber}/{weekDays[0].month}/{weekDays[0].year} đến {weekDays[6].dayNumber}/
              {weekDays[6].month}/{weekDays[6].year}
            </div>
          </div>

          {selectedSemesterObj && (isWeekOutsideSelectedSemester || sessions.length === 0) && (
            <div className="px-4 sm:px-6 py-3 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <AlertCircle size={15} className="text-[#1B4498] shrink-0" />
                <span>
                  <strong>
                    {selectedSemesterObj.ten_hoc_ky} ({selectedSemesterObj.nam_hoc})
                  </strong>{' '}
                  diễn ra từ <strong>{formatYmdVi(selectedSemesterObj.ngay_bat_dau)}</strong> đến{' '}
                  <strong>{formatYmdVi(selectedSemesterObj.ngay_ket_thuc)}</strong> (
                  {getSemesterTimeMeta(selectedSemesterObj).label}).
                  {isWeekOutsideSelectedSemester
                    ? ' Tuần đang xem nằm ngoài khung thời gian của học kỳ này.'
                    : sessions.length === 0
                      ? ' Học kỳ này chưa có lịch học được phân công cho bạn.'
                      : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isWeekOutsideSelectedSemester && selectedSemesterObj.ngay_bat_dau && (
                  <button
                    onClick={() => setWeekOffset(computeWeekOffsetForDate(selectedSemesterObj.ngay_bat_dau))}
                    className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[#1B4498] font-semibold hover:bg-blue-50 cursor-pointer"
                  >
                    Tới tuần đầu học kỳ
                  </button>
                )}
                {activeSemesterObj && String(activeSemesterObj.id) !== String(selectedSemesterId) && (
                  <button
                    onClick={() => handleSemesterChange(String(activeSemesterObj.id))}
                    className="px-2.5 py-1 rounded-lg bg-[#1B4498] text-white font-semibold hover:bg-blue-800 cursor-pointer"
                  >
                    Về học kỳ hiện tại
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mobile Day Agenda (< md) */}
          <div className="md:hidden divide-y divide-slate-100">
            {weekDays.map((day) => {
              const daySessions = getSessionsForDay(day.dateStr);
              return (
                <div
                  key={day.dateStr}
                  className={`p-4 space-y-2.5 ${day.isToday ? 'bg-blue-50/40' : 'bg-white'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-extrabold ${
                          day.isToday ? 'text-[#1B4498]' : 'text-slate-900'
                        }`}
                      >
                        {day.name}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {day.dayNumber}/{day.month}
                      </span>
                      {day.isToday && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1B4498] text-white">
                          Hôm nay
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {daySessions.length > 0 ? `${daySessions.length} ca` : 'Trống'}
                    </span>
                  </div>

                  {daySessions.length === 0 ? (
                    <div className="text-xs text-slate-400 italic py-1">
                      Không có lịch học trong ngày này.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {daySessions.map((s) => {
                        const shiftObj = STANDARD_SHIFTS[getShiftIndex(s.ca_hoc)] || STANDARD_SHIFTS[0];
                        return (
                          <div
                            key={s.buoi_hoc_id}
                            onClick={() => openSessionDetail(s.buoi_hoc_id)}
                            className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 shadow-sm space-y-1.5 cursor-pointer active:scale-[0.99] transition-transform"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-white text-[#1B4498] border border-blue-200">
                                <Clock size={11} /> {shiftObj.name} ({shiftObj.start} - {shiftObj.end})
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded text-white ${
                                  s.trang_thai_diem_danh === 'Present' || s.trang_thai_diem_danh === 'Có mặt'
                                    ? 'bg-emerald-600'
                                    : s.trang_thai_diem_danh === 'Late' || s.trang_thai_diem_danh === 'Đi muộn'
                                      ? 'bg-amber-500'
                                      : 'bg-slate-400'
                                }`}
                              >
                                {s.trang_thai_diem_danh || 'Chưa điểm danh'}
                              </span>
                            </div>

                            <div className="text-sm font-extrabold text-emerald-950 leading-snug">
                              {s.ten_mon}
                            </div>

                            <div className="text-xs text-emerald-800 font-semibold">
                              {s.ma_lhp} {s.ten_lop ? `• ${s.ten_lop}` : ''}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-emerald-900">
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={12} /> Phòng: <b>{s.phong_hoc || 'Chưa xếp'}</b>
                              </span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <Users size={12} /> {s.total_enrolled || 0} SV
                              </span>
                            </div>

                            {s.ten_giang_vien && (
                              <div className="text-[11px] text-emerald-800">
                                GV: <b>{s.ten_giang_vien}</b>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bảng Lưới Thời Khóa Biểu 7 Ngày x 5 Ca (md trở lên) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse min-w-[1050px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200">
                  <th
                    className="sticky left-0 z-10 bg-white w-[140px] py-3.5 px-4 text-center text-xs font-extrabold text-slate-600 border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]"
                  >
                    CA HỌC / THỜI GIAN
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.dateStr}
                      style={{
                        padding: '12px 14px',
                        textAlign: 'center',
                        borderRight: '1px solid #e2e8f0',
                        background: day.isToday ? 'rgba(14, 165, 233, 0.08)' : 'transparent'
                      }}
                    >
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: '800',
                          color: day.isToday ? '#0284c7' : '#1e293b'
                        }}
                      >
                        {day.name}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: day.isToday ? '#0284c7' : '#64748b',
                          fontWeight: day.isToday ? '700' : '500'
                        }}
                      >
                        {day.dayNumber}/{day.month}
                        {day.isToday && ' • Hôm nay'}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STANDARD_SHIFTS.map((shift, shiftIdx) => (
                  <tr key={shift.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    {/* Cột Tên Ca */}
                    <td
                      className="sticky left-0 z-10 bg-white py-3.5 px-4 border-r border-slate-200 text-center shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]"
                    >
                      <div className="text-[13px] font-extrabold text-slate-900">
                        {shift.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {shift.start} - {shift.end}
                      </div>
                    </td>

                    {/* 7 Cột Ngày */}
                    {weekDays.map((day) => {
                      const cellSessions = getSessionsForCell(day.dateStr, shiftIdx);
                      return (
                        <td
                          key={day.dateStr + shift.id}
                          style={{
                            padding: '10px',
                            borderRight: '1px solid #e2e8f0',
                            verticalAlign: 'top',
                            background: day.isToday ? 'rgba(14, 165, 233, 0.03)' : '#ffffff',
                            height: '110px'
                          }}
                        >
                          {cellSessions.length === 0 ? (
                            <div
                              style={{
                                height: '100%',
                                minHeight: '80px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#cbd5e1',
                                fontSize: '12px'
                              }}
                            >
                              -
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {cellSessions.map((s) => (
                                <div
                                  key={s.buoi_hoc_id}
                                  onClick={() => openSessionDetail(s.buoi_hoc_id)}
                                  style={{
                                    background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                                    border: '1px solid #86efac',
                                    borderRadius: '10px',
                                    padding: '10px 12px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                    e.currentTarget.style.boxShadow = '0 6px 12px rgba(0,0,0,0.08)';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.04)';
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: '13px',
                                      fontWeight: '800',
                                      color: '#14532d',
                                      lineHeight: '1.3'
                                    }}
                                  >
                                    {s.ten_mon}
                                  </div>

                                  <div style={{ fontSize: '11px', color: '#15803d', fontWeight: '600' }}>
                                    {s.ma_lhp} {s.ten_lop ? `• ${s.ten_lop}` : ''}
                                  </div>

                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontSize: '11px',
                                      color: '#166534'
                                    }}
                                  >
                                    <MapPin size={11} /> Phòng: <b>{s.phong_hoc || 'Chưa xếp'}</b>
                                  </div>

                                  {s.ten_giang_vien && (
                                    <div style={{ fontSize: '11px', color: '#166534' }}>
                                      GV: <b>{s.ten_giang_vien}</b>
                                    </div>
                                  )}

                                  {/* Badge Trạng thái điểm danh của sinh viên */}
                                  <div
                                    style={{
                                      marginTop: '4px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between'
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontSize: '10px',
                                        fontWeight: '700',
                                        padding: '2px 6px',
                                        borderRadius: '4px',
                                        background:
                                          s.trang_thai_diem_danh === 'Present' ||
                                            s.trang_thai_diem_danh === 'Có mặt'
                                            ? '#22c55e'
                                            : s.trang_thai_diem_danh === 'Late' ||
                                              s.trang_thai_diem_danh === 'Đi muộn'
                                              ? '#f59e0b'
                                              : '#94a3b8',
                                        color: '#ffffff'
                                      }}
                                    >
                                      {s.trang_thai_diem_danh || 'Chưa điểm danh'}
                                    </span>

                                    <span
                                      style={{
                                        fontSize: '10px',
                                        color: '#047857',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '2px'
                                      }}
                                    >
                                      <Users size={11} /> {s.total_enrolled || 0} SV
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Chế độ Xem Thẻ Danh Sách Buổi Học (Cards View) */}
      {viewMode === 'cards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {sessions.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1',
                padding: '48px 24px',
                textAlign: 'center',
                color: '#64748b'
              }}
            >
              <Calendar size={48} style={{ margin: '0 auto 12px auto', opacity: 0.4 }} />
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#1e293b' }}>
                Không tìm thấy buổi học nào
              </div>
              <p style={{ fontSize: '13px', margin: '6px 0 0 0' }}>
                Hãy thử chọn lại Khoa, Lớp hoặc Học kỳ khác để xem thời khóa biểu tương ứng.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {sessions.map((s) => {
                const sDate = formatLocalDateStr(s.ngay_hoc);
                const isToday = sDate === todayStr;

                return (
                  <div
                    key={s.buoi_hoc_id}
                    onClick={() => openSessionDetail(s.buoi_hoc_id)}
                    style={{
                      background: '#ffffff',
                      borderRadius: '14px',
                      border: isToday ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      padding: '18px 20px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.05)';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                      <div>
                        <div style={{ fontSize: '16px', fontWeight: '800', color: '#0f172a', marginBottom: '2px' }}>
                          {s.ten_mon}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          Mã LHP: <b>{s.ma_lhp}</b> | Lớp: <b>{s.ten_lop || 'Chung'}</b>
                        </div>
                      </div>

                      {isToday && (
                        <span
                          style={{
                            background: '#e0f2fe',
                            color: '#0369a1',
                            fontSize: '11px',
                            fontWeight: '800',
                            padding: '3px 8px',
                            borderRadius: '6px'
                          }}
                        >
                          HÔM NAY
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#475569' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={15} color="#0284c7" />
                        <span>
                          {formatCaHoc(s.ca_hoc)} • <b>{sDate}</b>
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={15} color="#16a34a" />
                        <span>
                          Phòng: <b>{s.phong_hoc || 'Chưa xếp'}</b>
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Users size={15} color="#8b5cf6" />
                        <span>
                          Sĩ số lớp: <b>{s.total_enrolled || 0} sinh viên</b>
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #f1f5f9',
                        paddingTop: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Điểm danh:{' '}
                        <b
                          style={{
                            color:
                              s.trang_thai_diem_danh === 'Present' || s.trang_thai_diem_danh === 'Có mặt'
                                ? '#16a34a'
                                : '#64748b'
                          }}
                        >
                          {s.trang_thai_diem_danh || 'Chưa điểm danh'}
                        </b>
                      </div>

                      <button
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#0284c7',
                          fontSize: '12px',
                          fontWeight: '700',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer'
                        }}
                      >
                        Xem sinh viên <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Modal Xem Chi Tiết Buổi Học & Danh Sách Sinh Viên Cùng Lớp */}
      {selectedSessionId && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <div
            className="bg-white rounded-2xl max-w-[850px] w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Modal Header */}
            <div
              className="p-4 sm:px-6 sm:py-5 bg-gradient-to-br from-[#0f172a] to-[#1B4498] text-white flex items-center justify-between gap-3 shrink-0"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-sky-300 font-bold uppercase tracking-wider">
                  CHI TIẾT BUỔI HỌC &amp; DANH SÁCH SINH VIÊN
                </div>
                <h3 className="text-base sm:text-lg font-extrabold mt-1 break-words">
                  {sessionDetail?.session?.ten_mon || 'Đang tải thông tin buổi học...'}
                </h3>
              </div>

              <button
                onClick={closeSessionDetail}
                aria-label="Đóng"
                className="bg-white/10 hover:bg-white/20 rounded-full w-9 h-9 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              {loadingDetail ? (
                <div className="text-center py-10 text-slate-500">
                  <RefreshCw size={32} className="animate-spin mx-auto mb-3 text-[#1B4498]" />
                  <div>Đang nạp danh sách sinh viên lớp học phần...</div>
                </div>
              ) : sessionDetail ? (
                <div className="flex flex-col gap-5">
                  {/* Cụm thông tin buổi học */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
                    <div>
                      <div className="text-slate-500 text-[11px] font-semibold">MÃ LỚP HỌC PHẦN</div>
                      <div className="font-bold text-slate-900 mt-0.5 break-words">
                        {sessionDetail.session.ma_lhp}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 text-[11px] font-semibold">GIẢNG VIÊN GIẢNG DẠY</div>
                      <div className="font-bold text-slate-900 mt-0.5 break-words">
                        {sessionDetail.session.ten_giang_vien || 'Chưa phân công'}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 text-[11px] font-semibold">PHÒNG HỌC &amp; CA HỌC</div>
                      <div className="font-bold text-slate-900 mt-0.5 break-words">
                        Phòng {sessionDetail.session.phong_hoc} ({formatCaHoc(sessionDetail.session.ca_hoc)})
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500 text-[11px] font-semibold">NGÀY HỌC</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {formatLocalDateStr(sessionDetail.session.ngay_hoc)}
                      </div>
                    </div>
                  </div>

                  {/* Thống kê sĩ số điểm danh */}
                  {sessionDetail.stats && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-slate-100 p-3 rounded-xl text-center">
                        <div className="text-[11px] text-slate-500 font-bold">TỔNG SỐ LỚP</div>
                        <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                          {sessionDetail.stats.total}
                        </div>
                      </div>

                      <div className="bg-emerald-100/80 p-3 rounded-xl text-center">
                        <div className="text-[11px] text-emerald-700 font-bold">CÓ MẶT</div>
                        <div className="text-xl font-extrabold text-emerald-700 mt-0.5">
                          {sessionDetail.stats.present}
                        </div>
                      </div>

                      <div className="bg-amber-100/80 p-3 rounded-xl text-center">
                        <div className="text-[11px] text-amber-700 font-bold">ĐI MUỘN</div>
                        <div className="text-xl font-extrabold text-amber-700 mt-0.5">
                          {sessionDetail.stats.late}
                        </div>
                      </div>

                      <div className="bg-rose-100/80 p-3 rounded-xl text-center">
                        <div className="text-[11px] text-rose-700 font-bold">VẮNG / CHƯA ĐD</div>
                        <div className="text-xl font-extrabold text-rose-600 mt-0.5">
                          {sessionDetail.stats.absent + sessionDetail.stats.pending}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Thanh tìm kiếm sinh viên */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-sm font-extrabold text-slate-900">
                      DANH SÁCH SINH VIÊN CÙNG LỚP ({filteredStudents.length}/{sessionDetail.students.length})
                    </div>

                    <div className="relative w-full sm:w-72">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Tìm theo tên, mã SV, lớp..."
                        value={studentSearchTerm}
                        onChange={(e) => setStudentSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 min-h-[42px] rounded-xl border border-slate-300 text-base sm:text-sm outline-none focus:border-[#1B4498]"
                      />
                    </div>
                  </div>

                  {/* Danh Sách Sinh Viên Mobile Cards (< md) */}
                  <div className="md:hidden space-y-3">
                    {filteredStudents.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-[13px] text-slate-400">
                        Không tìm thấy sinh viên phù hợp.
                      </div>
                    ) : (
                      filteredStudents.map((sv) => (
                        <div
                          key={sv.sinh_vien_id}
                          className={`rounded-xl border p-4 space-y-2 ${
                            sv.is_me ? 'bg-blue-50/50 border-blue-200' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-[15px] font-bold ${sv.is_me ? 'text-[#1B4498]' : 'text-slate-900'}`}>
                                  {sv.ho_ten}
                                </span>
                                {sv.is_me && (
                                  <span className="text-[10px] font-extrabold bg-[#1B4498] text-white px-1.5 py-0.5 rounded">
                                    TÔI
                                  </span>
                                )}
                              </div>
                              <div className="text-[13px] text-slate-500 font-mono mt-0.5">
                                {sv.ma_sv} • {sv.ten_lop}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                                sv.trang_thai === 'Present' || sv.trang_thai === 'Có mặt'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : sv.trang_thai === 'Late' || sv.trang_thai === 'Đi muộn'
                                    ? 'bg-amber-100 text-amber-700'
                                    : sv.trang_thai === 'Absent' || sv.trang_thai === 'Vắng'
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {sv.trang_thai || 'Chưa điểm danh'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-3 text-[13px] pt-2 border-t border-slate-100">
                            <span className="text-slate-500">Giờ check-in</span>
                            <span className="font-mono font-medium text-slate-800">
                              {sv.thoi_gian_checkin
                                ? new Date(sv.thoi_gian_checkin).toLocaleTimeString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                                : '-'}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Bảng Danh Sách Sinh Viên (Desktop md+) */}
                  <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-xs sm:text-[13px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                          <th className="py-2.5 px-3.5 w-12">STT</th>
                          <th className="py-2.5 px-3.5 whitespace-nowrap">Mã SV</th>
                          <th className="py-2.5 px-3.5 whitespace-nowrap">Họ và Tên</th>
                          <th className="py-2.5 px-3.5 whitespace-nowrap">Lớp Sinh Hoạt</th>
                          <th className="py-2.5 px-3.5 whitespace-nowrap">Trạng Thái</th>
                          <th className="py-2.5 px-3.5 whitespace-nowrap">Thời Gian</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStudents.map((sv, idx) => (
                          <tr
                            key={sv.sinh_vien_id}
                            className={`border-b border-slate-100 ${
                              sv.is_me ? 'bg-blue-50/70' : 'bg-white'
                            }`}
                          >
                            <td className="py-2.5 px-3.5 text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3.5 font-bold text-slate-900 whitespace-nowrap font-mono">
                              {sv.ma_sv}
                            </td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap">
                              <span className={`font-semibold ${sv.is_me ? 'text-[#1B4498]' : 'text-slate-800'}`}>
                                {sv.ho_ten}
                              </span>
                              {sv.is_me && (
                                <span className="ml-2 text-[10px] font-extrabold bg-[#1B4498] text-white px-1.5 py-0.5 rounded">
                                  TÔI
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-600 whitespace-nowrap">{sv.ten_lop}</td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap">
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                  sv.trang_thai === 'Present' || sv.trang_thai === 'Có mặt'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : sv.trang_thai === 'Late' || sv.trang_thai === 'Đi muộn'
                                      ? 'bg-amber-100 text-amber-700'
                                      : sv.trang_thai === 'Absent' || sv.trang_thai === 'Vắng'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {sv.trang_thai || 'Chưa điểm danh'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-500 text-xs whitespace-nowrap font-mono">
                              {sv.thoi_gian_checkin
                                ? new Date(sv.thoi_gian_checkin).toLocaleTimeString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                                : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                onClick={closeSessionDetail}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                Đóng
              </button>

              {sessionDetail && formatLocalDateStr(sessionDetail.session.ngay_hoc) === todayStr && (
                <button
                  onClick={() => {
                    navigate(`/student/checkin?sessionId=${sessionDetail.session.buoi_hoc_id}`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-bold text-xs sm:text-sm cursor-pointer shadow-sm transition-colors"
                >
                  <Camera size={15} /> Điểm danh buổi học này ngay
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
