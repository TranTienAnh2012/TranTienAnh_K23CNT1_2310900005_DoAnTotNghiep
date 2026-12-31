import React, { useState, useEffect, useMemo, useRef } from 'react';
import { teacherService } from '../../services/teacherService';
import Notification from '../../components/common/Notification';
import toast from '../../utils/notify';
import { roundScore1, formatScore } from '../../utils/formatScore';
import * as XLSX from 'xlsx';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Upload,
  Save,
  Send,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Check,
  X,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  Lock,
  ChevronRight,
  TrendingUp,
  UserCheck,
  Zap,
  CheckSquare,
  Square,
  ClipboardList,
  Keyboard,
  Layers
} from 'lucide-react';

export default function TeacherGradeManagement() {
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [courseDetail, setCourseDetail] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterResult, setFilterResult] = useState('all'); // all, Dat, KhongDat, CamThi
  const [message, setMessage] = useState(null);
  const fileInputRef = useRef(null);

  // Quản lý trạng thái lưu CSDL & Auto-Save
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'unsaved'
  const [lastSavedTime, setLastSavedTime] = useState(null);
  const autoSaveTimeoutRef = useRef(null);
  const studentsRef = useRef(students);
  studentsRef.current = students;

  // Quản lý chọn sinh viên (Multi-select)
  const [selectedStudentIds, setSelectedStudentIds] = useState(new Set());

  // Modal Nhập điểm nhanh hàng loạt
  const [quickGradeModalOpen, setQuickGradeModalOpen] = useState(false);
  const [quickGradeTab, setQuickGradeTab] = useState('batch'); // 'batch' | 'paste'
  const [batchTargetColumn, setBatchTargetColumn] = useState('diem_giua_ky');
  const [batchScoreValue, setBatchScoreValue] = useState('');
  const [batchTargetScope, setBatchTargetScope] = useState('all'); // 'all' | 'selected'
  const [pasteTargetColumn, setPasteTargetColumn] = useState('diem_giua_ky');
  const [pasteRawText, setPasteRawText] = useState('');

  // 1. Tải danh sách Lớp học phần phân công cho Giảng viên
  const fetchCourses = async () => {
    try {
      setLoading(true);
      const res = await teacherService.getGradeCourses();
      const payload = res?.data || res;
      const list = Array.isArray(payload) ? payload : (payload?.courses || payload?.data || []);
      setCourses(list);
      if (list.length > 0 && !selectedCourseId) {
        setSelectedCourseId(list[0].id);
      }
    } catch (err) {
      console.error('[fetchCourses]', err);
      setMessage({ type: 'error', text: 'Không thể tải danh sách lớp học phần.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // 2. Tải chi tiết bảng điểm khi chọn Lớp học phần
  const fetchCourseDetail = async (courseId) => {
    if (!courseId) return;
    try {
      setDetailLoading(true);
      const res = await teacherService.getCourseGradeDetails(courseId);
      const payload = res?.data || res;
      const data = payload?.course ? payload : (payload?.lop_hoc_phan ? payload : (payload?.data || payload));
      const courseObj = data?.course || data?.lop_hoc_phan;
      const studentList = data?.students || data?.danh_sach_sinh_vien || [];
      if (courseObj) {
        setCourseDetail(courseObj);
        setStudents(
          studentList.map((sv) => ({
            ...sv,
            dang_ky_hoc_phan_id: sv.dang_ky_hoc_phan_id || sv.id,
            ma_sinh_vien: sv.ma_sinh_vien || sv.ma_sv,
            ten_lop_chuyen_nganh: sv.ten_lop_chuyen_nganh || sv.ten_lop || '',
            diem_chuyen_can: roundScore1(sv.diem_chuyen_can) ?? '',
            diem_giua_ky: roundScore1(sv.diem_giua_ky) ?? '',
            diem_cuoi_ky: roundScore1(sv.diem_cuoi_ky) ?? '',
            diem_tong_ket_he10: roundScore1(sv.diem_tong_ket_he10),
            diem_tong_ket_he4: roundScore1(sv.diem_tong_ket_he4),
            dieu_kien_du_thi: sv.dieu_kien_du_thi || 'DuDieuKien',
            ghi_chu_diem: sv.ghi_chu_diem || sv.ghi_chu || ''
          }))
        );
        setHasUnsavedChanges(false);
        setSaveStatus('saved');
      }
    } catch (err) {
      console.error('[fetchCourseDetail]', err);
      setMessage({ type: 'error', text: 'Không thể tải bảng điểm của lớp.' });
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCourseId) {
      fetchCourseDetail(selectedCourseId);
    }
  }, [selectedCourseId]);

  // Cảnh báo khi người dùng tắt tab hoặc tải lại trang nếu có điểm chưa lưu
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'Bạn có điểm học phần chưa lưu vào CSDL. Bạn có chắc chắn muốn tải lại hoặc rời đi?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
  }, [hasUnsavedChanges]);

  // Kiểm tra quyền sửa (Chỉ sửa được khi chưa nộp hoặc Khoa yêu cầu sửa)
  const isEditable = useMemo(() => {
    if (!courseDetail) return false;
    const st = courseDetail.trang_thai_nhap_diem;
    return st === 'ChuaNhap' || st === 'DangNhap';
  }, [courseDetail]);

  // Hàm tính toán điểm theo công thức chuẩn đại học
  const calculateStudentFinal = (row, weights) => {
    const w_cc = Number(weights?.ty_le_chuyen_can ?? 0.1);
    const w_gk = Number(weights?.ty_le_giua_ky ?? 0.3);
    const w_ck = Number(weights?.ty_le_cuoi_ky ?? 0.6);

    const cc = row.diem_chuyen_can !== '' && row.diem_chuyen_can !== null ? Number(row.diem_chuyen_can) : null;
    const gk = row.diem_giua_ky !== '' && row.diem_giua_ky !== null ? Number(row.diem_giua_ky) : null;
    const ck = row.diem_cuoi_ky !== '' && row.diem_cuoi_ky !== null ? Number(row.diem_cuoi_ky) : null;

    if (row.dieu_kien_du_thi === 'CamThi') {
      return {
        diem_tong_ket_he10: 0,
        diem_tong_ket_he4: 0,
        diem_chu: 'F',
        ket_qua: 'KhongDat'
      };
    }

    if (cc === null || gk === null || ck === null) {
      return {
        diem_tong_ket_he10: null,
        diem_tong_ket_he4: null,
        diem_chu: null,
        ket_qua: 'DangHoc'
      };
    }

    if (ck < 4.0) {
      const h10 = Number((cc * w_cc + gk * w_gk + ck * w_ck).toFixed(1));
      return {
        diem_tong_ket_he10: h10,
        diem_tong_ket_he4: 0,
        diem_chu: 'F',
        ket_qua: 'KhongDat'
      };
    }

    const h10 = Number((cc * w_cc + gk * w_gk + ck * w_ck).toFixed(1));
    let h4 = 0;
    let dc = 'F';
    let kq = 'KhongDat';

    if (h10 >= 8.5) { h4 = 4.0; dc = 'A'; kq = 'Dat'; }
    else if (h10 >= 8.0) { h4 = 3.5; dc = 'B+'; kq = 'Dat'; }
    else if (h10 >= 7.0) { h4 = 3.0; dc = 'B'; kq = 'Dat'; }
    else if (h10 >= 6.5) { h4 = 2.5; dc = 'C+'; kq = 'Dat'; }
    else if (h10 >= 5.5) { h4 = 2.0; dc = 'C'; kq = 'Dat'; }
    else if (h10 >= 5.0) { h4 = 1.5; dc = 'D+'; kq = 'Dat'; }
    else if (h10 >= 4.0) { h4 = 1.0; dc = 'D'; kq = 'Dat'; }
    else { h4 = 0; dc = 'F'; kq = 'KhongDat'; }

    return {
      diem_tong_ket_he10: h10,
      diem_tong_ket_he4: h4,
      diem_chu: dc,
      ket_qua: kq
    };
  };

  // Cập nhật ô điểm
  const handleScoreChange = (index, field, value) => {
    if (!isEditable) return;
    let cleanVal = value;
    if (cleanVal !== '') {
      let num = parseFloat(cleanVal);
      if (isNaN(num)) return;
      if (num < 0) num = 0;
      if (num > 10) num = 10;
      cleanVal = num;
    }

    setStudents((prev) => {
      const copy = [...prev];
      let updatedRow = { ...copy[index], [field]: cleanVal };
      // Nếu giảng viên nhập điểm cuối kỳ CK > 0 cho SV đang cấm thi, tự động mở Đủ ĐK thi
      if (field === 'diem_cuoi_ky' && cleanVal !== '' && cleanVal > 0 && updatedRow.dieu_kien_du_thi === 'CamThi') {
        updatedRow.dieu_kien_du_thi = 'DuDieuKien';
      }
      const calculated = calculateStudentFinal(updatedRow, courseDetail);
      copy[index] = { ...updatedRow, ...calculated };
      triggerDebouncedAutoSave(copy);
      return copy;
    });
  };

  // Đổi điều kiện dự thi (Nút toggle)
  const handleEligibilityToggle = (index) => {
    if (!isEditable) return;
    setStudents((prev) => {
      const copy = [...prev];
      const cur = copy[index].dieu_kien_du_thi;
      const next = cur === 'CamThi' ? 'DuDieuKien' : 'CamThi';
      const updatedRow = {
        ...copy[index],
        dieu_kien_du_thi: next,
        // Nếu chuyển sang Cấm thi thì tự động đặt điểm cuối kỳ về 0, nếu chuyển sang Đủ ĐK thì giữ nguyên hoặc để trống chờ nhập
        diem_cuoi_ky: next === 'CamThi' ? 0 : (copy[index].diem_cuoi_ky === 0 ? '' : copy[index].diem_cuoi_ky)
      };
      const calculated = calculateStudentFinal(updatedRow, courseDetail);
      copy[index] = { ...updatedRow, ...calculated };
      triggerDebouncedAutoSave(copy);
      return copy;
    });
  };

  // Đặt nhanh tất cả sinh viên đủ điều kiện dự thi
  const handleSetAllEligible = () => {
    if (!isEditable) return;
    setStudents((prev) => {
      const updated = prev.map((sv) => {
        const row = {
          ...sv,
          dieu_kien_du_thi: 'DuDieuKien',
          diem_cuoi_ky: sv.diem_cuoi_ky === 0 ? '' : sv.diem_cuoi_ky
        };
        const calculated = calculateStudentFinal(row, courseDetail);
        return { ...row, ...calculated };
      });
      triggerDebouncedAutoSave(updated);
      return updated;
    });
  };

  // Chọn / Bỏ chọn tất cả sinh viên
  const handleSelectAllStudents = (e) => {
    if (e.target.checked) {
      const allIds = new Set(filteredStudents.map((s) => s.sinh_vien_id || s.id));
      setSelectedStudentIds(allIds);
    } else {
      setSelectedStudentIds(new Set());
    }
  };

  // Chọn / Bỏ chọn 1 sinh viên
  const handleToggleSelectStudent = (id) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Áp dụng gán cùng mức điểm (Batch Fill) và Lưu CSDL
  const handleApplyBatchScore = async () => {
    if (batchScoreValue === '') {
      toast.warning('Vui lòng nhập số điểm hợp lệ từ 0 đến 10.');
      return;
    }
    const num = parseFloat(batchScoreValue);
    if (isNaN(num) || num < 0 || num > 10) {
      toast.warning('Điểm số phải nằm trong khoảng từ 0.0 đến 10.0');
      return;
    }

    const applyToAll = batchTargetScope === 'all' || selectedStudentIds.size === 0;
    let count = 0;

    const updated = students.map((sv) => {
      const isTarget = applyToAll || selectedStudentIds.has(sv.sinh_vien_id || sv.id);
      if (isTarget) {
        count++;
        let row = { ...sv, [batchTargetColumn]: num };
        if (batchTargetColumn === 'diem_cuoi_ky' && num > 0 && row.dieu_kien_du_thi === 'CamThi') {
          row.dieu_kien_du_thi = 'DuDieuKien';
        }
        const calculated = calculateStudentFinal(row, courseDetail);
        return { ...row, ...calculated };
      }
      return sv;
    });

    setStudents(updated);
    setQuickGradeModalOpen(false);

    const colName =
      batchTargetColumn === 'diem_chuyen_can'
        ? 'Chuyên cần'
        : batchTargetColumn === 'diem_giua_ky'
        ? 'Giữa kỳ'
        : 'Cuối kỳ';

    // Lưu thẳng vào CSDL
    await saveGradesToBackend(updated, false);
    setMessage({
      type: 'success',
      text: `Đã áp dụng mức điểm ${num} và LƯU VÀO CƠ SỞ DỮ LIỆU cho ${count} sinh viên vào cột ${colName} thành công!`
    });
  };

  // Áp dụng dán điểm từ Excel / Clipboard và Lưu CSDL
  const handleApplyPasteScores = async () => {
    if (!pasteRawText.trim()) {
      toast.warning('Vui lòng dán dữ liệu điểm vào khung trước khi áp dụng.');
      return;
    }
    const lines = pasteRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l !== '');

    if (lines.length === 0) {
      toast.warning('Không tìm thấy dữ liệu điểm hợp lệ.');
      return;
    }

    let updatedCount = 0;
    const updated = students.map((sv, idx) => {
      if (idx < lines.length) {
        const valStr = lines[idx].replace(',', '.');
        const num = parseFloat(valStr);
        if (!isNaN(num) && num >= 0 && num <= 10) {
          updatedCount++;
          let row = { ...sv, [pasteTargetColumn]: num };
          if (pasteTargetColumn === 'diem_cuoi_ky' && num > 0 && row.dieu_kien_du_thi === 'CamThi') {
            row.dieu_kien_du_thi = 'DuDieuKien';
          }
          const calculated = calculateStudentFinal(row, courseDetail);
          return { ...row, ...calculated };
        }
      }
      return sv;
    });

    setStudents(updated);
    setQuickGradeModalOpen(false);
    setPasteRawText('');

    const colName =
      pasteTargetColumn === 'diem_chuyen_can'
        ? 'Chuyên cần'
        : pasteTargetColumn === 'diem_giua_ky'
        ? 'Giữa kỳ'
        : 'Cuối kỳ';

    // Lưu thẳng vào CSDL
    await saveGradesToBackend(updated, false);
    setMessage({
      type: 'success',
      text: `Đã cập nhật và LƯU VÀO CƠ SỞ DỮ LIỆU cho ${updatedCount} sinh viên từ dữ liệu dán Excel vào cột ${colName}!`
    });
  };

  // Điều hướng bằng phím Enter / Mũi tên (Speed Numpad Navigation)
  const handleInputKeyDown = (e, idx, field) => {
    const fields = ['diem_chuyen_can', 'diem_giua_ky', 'diem_cuoi_ky'];
    const fieldIndex = fields.indexOf(field);

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextInput = document.getElementById(`grade-input-${field}-${idx + 1}`);
      if (nextInput) {
        nextInput.focus();
        nextInput.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevInput = document.getElementById(`grade-input-${field}-${idx - 1}`);
      if (prevInput) {
        prevInput.focus();
        prevInput.select();
      }
    } else if (e.key === 'ArrowRight' && fieldIndex < fields.length - 1 && e.target.selectionEnd === e.target.value.length) {
      e.preventDefault();
      const nextColInput = document.getElementById(`grade-input-${fields[fieldIndex + 1]}-${idx}`);
      if (nextColInput) {
        nextColInput.focus();
        nextColInput.select();
      }
    } else if (e.key === 'ArrowLeft' && fieldIndex > 0 && e.target.selectionStart === 0) {
      e.preventDefault();
      const prevColInput = document.getElementById(`grade-input-${fields[fieldIndex - 1]}-${idx}`);
      if (prevColInput) {
        prevColInput.focus();
        prevColInput.select();
      }
    }
  };

  // 3. Tự động tính Chuyên cần từ Face AI
  const handleAutoAttendance = async () => {
    if (!selectedCourseId || !isEditable) return;
    try {
      setActionLoading(true);
      const res = await teacherService.autoCalculateAttendance(selectedCourseId);
      const payload = res?.data || res;
      const data = payload?.updatedGrades ? payload : (payload?.data || payload);
      if (data?.updatedGrades) {
        const { updatedGrades, message: msg } = data;
        const map = new Map(updatedGrades.map((g) => [g.sinh_vien_id, g]));
        setStudents((prev) =>
          prev.map((sv) => {
            if (map.has(sv.sinh_vien_id)) {
              const u = map.get(sv.sinh_vien_id);
              const merged = {
                ...sv,
                diem_chuyen_can: u.diem_chuyen_can,
                dieu_kien_du_thi: u.dieu_kien_du_thi,
                ghi_chu_diem: u.ghi_chu_diem || sv.ghi_chu_diem
              };
              const calc = calculateStudentFinal(merged, courseDetail);
              return { ...merged, ...calc };
            }
            return sv;
          })
        );
        setMessage({ type: 'success', text: msg || 'Đã đồng bộ chuyên cần từ Face AI thành công!' });
      }
    } catch (err) {
      console.error('[handleAutoAttendance]', err);
      setMessage({ type: 'error', text: 'Lỗi khi đồng bộ chuyên cần Face AI.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Tự động lưu ngay khi rời ô nhập điểm (Blur Auto-Save)
  const handleInputBlur = () => {
    if (hasUnsavedChanges) {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
      saveGradesToBackend(studentsRef.current, true);
    }
  };

  // Lưu điểm vào CSDL (hỗ trợ lưu ngầm tự động hoặc lưu thủ công có loading)
  const saveGradesToBackend = async (studentsList, silent = false) => {
    if (!selectedCourseId || !isEditable) return false;
    const listToSave = studentsList || students;
    if (!listToSave || listToSave.length === 0) return false;

    try {
      if (!silent) setActionLoading(true);
      setSaveStatus('saving');
      const payload = listToSave.map((s) => ({
        dang_ky_hoc_phan_id: s.dang_ky_hoc_phan_id || s.id,
        sinh_vien_id: s.sinh_vien_id,
        diem_chuyen_can: s.diem_chuyen_can !== '' && s.diem_chuyen_can !== null && s.diem_chuyen_can !== undefined ? Number(s.diem_chuyen_can) : null,
        diem_giua_ky: s.diem_giua_ky !== '' && s.diem_giua_ky !== null && s.diem_giua_ky !== undefined ? Number(s.diem_giua_ky) : null,
        diem_cuoi_ky: s.diem_cuoi_ky !== '' && s.diem_cuoi_ky !== null && s.diem_cuoi_ky !== undefined ? Number(s.diem_cuoi_ky) : null,
        dieu_kien_du_thi: s.dieu_kien_du_thi,
        ghi_chu: s.ghi_chu_diem || s.ghi_chu,
        ghi_chu_diem: s.ghi_chu_diem || s.ghi_chu
      }));

      const res = await teacherService.saveGrades(selectedCourseId, payload);
      if (res?.success || res?.data?.success) {
        setHasUnsavedChanges(false);
        setSaveStatus('saved');
        const now = new Date();
        const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastSavedTime(timeStr);
        if (!silent) {
          setMessage({ type: 'success', text: `Đã lưu bảng điểm vào cơ sở dữ liệu lúc ${timeStr} thành công!` });
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error('[saveGradesToBackend]', err);
      setSaveStatus('unsaved');
      if (!silent) {
        setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi lưu bảng điểm vào CSDL.' });
      }
      return false;
    } finally {
      if (!silent) setActionLoading(false);
    }
  };

  // Kích hoạt tự động lưu ngầm vào CSDL sau 2s không gõ phím (Debounce Auto-Save)
  const triggerDebouncedAutoSave = (updatedStudentsList) => {
    setHasUnsavedChanges(true);
    setSaveStatus('unsaved');
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(async () => {
      await saveGradesToBackend(updatedStudentsList, true);
    }, 2000);
  };

  // 4. Lưu nháp điểm thủ công
  const handleSaveDraft = async () => {
    const success = await saveGradesToBackend(students, false);
    if (success) {
      fetchCourses();
      fetchCourseDetail(selectedCourseId);
    }
  };

  // 5. Nộp bảng điểm lên Khoa kiểm duyệt
  const handleSubmitToFaculty = async () => {
    if (!selectedCourseId || !isEditable) return;

    // Kiểm tra xem còn SV nào chưa nhập đủ điểm không
    const incomplete = students.filter(
      (s) => s.dieu_kien_du_thi !== 'CamThi' && (s.diem_chuyen_can === '' || s.diem_giua_ky === '' || s.diem_cuoi_ky === '')
    );

    if (incomplete.length > 0) {
      const confirmIncomplete = window.confirm(
        `Cảnh báo: Hiện còn ${incomplete.length} sinh viên chưa có đầy đủ điểm (CC, GK hoặc CK).\n\nBạn có chắc chắn muốn nộp bảng điểm lên Khoa ngay lúc này?`
      );
      if (!confirmIncomplete) return;
    } else {
      const confirmSubmit = window.confirm(
        'Bạn có chắc chắn muốn nộp bảng điểm học phần này lên Khoa duyệt?\n\nSau khi nộp, bạn sẽ không thể chỉnh sửa điểm trừ khi Khoa trả về yêu cầu chỉnh sửa.'
      );
      if (!confirmSubmit) return;
    }

    try {
      setActionLoading(true);
      const payload = students.map((s) => ({
        dang_ky_hoc_phan_id: s.dang_ky_hoc_phan_id || s.id,
        sinh_vien_id: s.sinh_vien_id,
        diem_chuyen_can: s.diem_chuyen_can !== '' && s.diem_chuyen_can !== null ? Number(s.diem_chuyen_can) : null,
        diem_giua_ky: s.diem_giua_ky !== '' && s.diem_giua_ky !== null ? Number(s.diem_giua_ky) : null,
        diem_cuoi_ky: s.diem_cuoi_ky !== '' && s.diem_cuoi_ky !== null ? Number(s.diem_cuoi_ky) : null,
        dieu_kien_du_thi: s.dieu_kien_du_thi,
        ghi_chu: s.ghi_chu_diem || s.ghi_chu,
        ghi_chu_diem: s.ghi_chu_diem || s.ghi_chu
      }));

      const res = await teacherService.submitGrades(selectedCourseId, payload);
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: 'Đã nộp bảng điểm lên Khoa thành công! Vui lòng chờ Khoa kiểm duyệt.' });
        fetchCourses();
        fetchCourseDetail(selectedCourseId);
      }
    } catch (err) {
      console.error('[handleSubmitToFaculty]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || 'Lỗi khi nộp bảng điểm lên Khoa.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 6. Xuất bảng điểm ra file Excel
  const handleExportExcel = () => {
    if (!courseDetail || students.length === 0) return;
    const excelRows = students.map((s, idx) => ({
      'STT': idx + 1,
      'Mã SV': s.ma_sinh_vien,
      'Họ và Tên': s.ho_ten,
      'Lớp Niên Chế': s.ten_lop_chuyen_nganh || '',
      'Số buổi có mặt': `${s.so_buoi_co_mat || 0}/${s.tong_so_buoi_da_hoc || 0}`,
      'Điều Kiện Dự Thi': s.dieu_kien_du_thi === 'CamThi' ? 'Cấm thi' : 'Đủ điều kiện',
      'Điểm Chuyên Cần': s.diem_chuyen_can !== '' ? s.diem_chuyen_can : '',
      'Điểm Giữa Kỳ': s.diem_giua_ky !== '' ? s.diem_giua_ky : '',
      'Điểm Cuối Kỳ': s.diem_cuoi_ky !== '' ? s.diem_cuoi_ky : '',
      'Hệ 10': s.diem_tong_ket_he10 ?? '',
      'Hệ 4': s.diem_tong_ket_he4 ?? '',
      'Điểm Chữ': s.diem_chu ?? '',
      'Kết Quả': s.ket_qua === 'Dat' ? 'Đạt' : s.ket_qua === 'KhongDat' ? 'Không đạt' : '',
      'Ghi Chú': s.ghi_chu_diem || ''
    }));

    const ws = XLSX.utils.json_to_sheet(excelRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BangDiem');
    const fileName = `BangDiem_${courseDetail.ma_lhp || 'LHP'}_${Date.now()}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // 7. Nhập điểm từ file Excel
  const handleImportExcel = (e) => {
    const file = e.target.files?.[0];
    if (!file || !isEditable) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        let matchCount = 0;
        setStudents((prev) => {
          const map = new Map();
          data.forEach((row) => {
            const msv = row['Mã SV'] || row['ma_sinh_vien'] || row['MSV'];
            if (msv) {
              map.set(String(msv).trim(), row);
            }
          });

          return prev.map((s) => {
            const row = map.get(String(s.ma_sinh_vien).trim());
            if (row) {
              matchCount++;
              const cc = row['Điểm Chuyên Cần'] ?? row['diem_chuyen_can'] ?? s.diem_chuyen_can;
              const gk = row['Điểm Giữa Kỳ'] ?? row['diem_giua_ky'] ?? s.diem_giua_ky;
              const ck = row['Điểm Cuối Kỳ'] ?? row['diem_cuoi_ky'] ?? s.diem_cuoi_ky;
              const dk = row['Điều Kiện Dự Thi'] === 'Cấm thi' ? 'CamThi' : s.dieu_kien_du_thi;

              const updatedRow = {
                ...s,
                diem_chuyen_can: cc !== undefined && cc !== '' ? Number(cc) : s.diem_chuyen_can,
                diem_giua_ky: gk !== undefined && gk !== '' ? Number(gk) : s.diem_giua_ky,
                diem_cuoi_ky: ck !== undefined && ck !== '' ? Number(ck) : s.diem_cuoi_ky,
                dieu_kien_du_thi: dk
              };
              const calculated = calculateStudentFinal(updatedRow, courseDetail);
              return { ...updatedRow, ...calculated };
            }
            return s;
          });
        });

        setMessage({ type: 'success', text: `Đã nhập dữ liệu cho ${matchCount} sinh viên từ file Excel!` });
      } catch (err) {
        console.error('[handleImportExcel]', err);
        setMessage({ type: 'error', text: 'Định dạng file Excel không hợp lệ.' });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  // Trạng thái hiển thị badge
  const renderStatusBadge = (st) => {
    switch (st) {
      case 'ChuaNhap':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700   border border-slate-200 ">Chưa nhập</span>;
      case 'DangNhap':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700   border border-amber-200 ">Đang nhập (Nháp)</span>;
      case 'ChoKhoaDuyet':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700   border border-blue-200 ">Chờ Khoa duyệt</span>;
      case 'KhoaDaDuyet':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700   border border-emerald-200 ">Khoa đã duyệt</span>;
      case 'DaCongBo':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700   border border-teal-200 ">Đã công bố</span>;
      case 'DaKhoa':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700   border border-purple-200 ">Đã khóa sổ</span>;
      default:
        return null;
    }
  };

  // Lọc sinh viên theo tìm kiếm & kết quả
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchSearch =
        s.ho_ten?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.ma_sinh_vien?.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      if (filterResult === 'Dat') return s.ket_qua === 'Dat';
      if (filterResult === 'KhongDat') return s.ket_qua === 'KhongDat';
      if (filterResult === 'CamThi') return s.dieu_kien_du_thi === 'CamThi';
      return true;
    });
  }, [students, searchQuery, filterResult]);

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = students.length;
    const completed = students.filter(
      (s) => s.dieu_kien_du_thi === 'CamThi' || (s.diem_chuyen_can !== '' && s.diem_giua_ky !== '' && s.diem_cuoi_ky !== '')
    ).length;
    const dat = students.filter((s) => s.ket_qua === 'Dat').length;
    const khongDat = students.filter((s) => s.ket_qua === 'KhongDat').length;
    const camThi = students.filter((s) => s.dieu_kien_du_thi === 'CamThi').length;
    return { total, completed, dat, khongDat, camThi };
  }, [students]);

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Header Banner: Đồng bộ Tone Trắng Tinh Tế */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-7 shadow-sm border border-slate-200/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B4498]/10 text-[#1B4498] text-xs font-bold uppercase tracking-wider mb-2 border border-[#1B4498]/20">
              <Award size={14} className="text-[#1B4498] shrink-0" />
              <span>Phân hệ Giảng viên • Khảo thí & Điểm số</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Nhập & Quản Lý Điểm Học Phần</h1>
            <p className="text-slate-500 text-sm mt-1 max-w-2xl">
              Hệ thống nhập điểm linh hoạt, tự động liên thông Chuyên cần từ Face AI, tính toán phổ điểm chuẩn và gửi phê duyệt lên Khoa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                fetchCourses();
                if (selectedCourseId) fetchCourseDetail(selectedCourseId);
              }}
              disabled={loading || detailLoading}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-700 hover:text-white active:scale-95 text-slate-700 text-sm font-semibold transition cursor-pointer border border-slate-200 shadow-sm"
            >
              <RefreshCw size={15} className={loading || detailLoading ? 'animate-spin text-[#1B4498]' : ''} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Thông báo White Pill góc trên phải */}
      {message && (
        <Notification
          type={message.type}
          message={message.text}
          onClose={() => setMessage(null)}
        />
      )}

      {/* Thông báo nếu Khoa trả về yêu cầu sửa */}
      {courseDetail?.ghi_chu_duyet && courseDetail.trang_thai_nhap_diem === 'DangNhap' && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-start gap-3 shadow-sm">
          <AlertCircle size={20} className="text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-amber-950">Khoa đã trả lại yêu cầu chỉnh sửa bảng điểm:</div>
            <div className="mt-0.5 text-amber-800">{courseDetail.ghi_chu_duyet}</div>
            <div className="text-xs text-amber-600 mt-1">
              * Giảng viên vui lòng kiểm tra, cập nhật lại điểm và bấm "Nộp bảng điểm lên Khoa" sau khi hoàn tất.
            </div>
          </div>
        </div>
      )}

      {/* Danh sách Thẻ Lớp Học Phần */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Lớp học phần phân công ({courses.length})
          </h2>
          <span className="text-xs text-slate-500">Chọn lớp để nhập điểm</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {courses.map((c) => {
            const isSelected = c.id === selectedCourseId;
            return (
              <div
                key={c.id}
                onClick={() => setSelectedCourseId(c.id)}
                className={`p-4 rounded-xl border transition-all cursor-pointer relative ${
                  isSelected
                    ? 'bg-[#1B4498]/5 border-[#1B4498] shadow-sm ring-2 ring-[#1B4498]/20'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 shrink-0">
                    {c.ma_mon || c.ma_lhp}
                  </span>
                  {renderStatusBadge(c.trang_thai_nhap_diem)}
                </div>

                <h3 className="font-semibold text-slate-900 text-sm mt-2 line-clamp-1">
                  {c.ten_mon}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  Lớp: <span className="font-medium text-slate-700">{c.ma_lhp}</span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck size={13} className="text-[#1B4498]" />
                    <span>{c.si_so ?? c.so_luong_sinh_vien ?? 0} SV</span>
                  </span>
                  <span>
                    Đã nhập:{' '}
                    <strong className="text-slate-700">
                      {c.so_sv_da_co_diem || 0}/{c.si_so ?? c.so_luong_sinh_vien ?? 0}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chi tiết Bảng Điểm Lớp Học Phần Đã Chọn */}
      {courseDetail && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {/* Header Bảng Điểm */}
          <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/50">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    {courseDetail.ten_mon} - {courseDetail.ma_lhp}
                  </h2>
                  {renderStatusBadge(courseDetail.trang_thai_nhap_diem)}
                </div>

                <div className="flex items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 mt-2 flex-wrap">
                  <span>
                    <strong className="text-slate-700">{courseDetail.ten_hoc_ky || `Học kỳ ${courseDetail.hoc_ky || ''}`} ({courseDetail.nam_hoc})</strong>
                  </span>
                  <span className="hidden sm:inline">•</span>
                  <span>Số tín chỉ: <strong className="text-slate-700">{courseDetail.so_tin_chi}</strong></span>
                  <span className="hidden sm:inline">•</span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#1B4498]/10 text-[#1B4498] font-medium">
                    Tỷ lệ điểm: CC {Math.round(courseDetail.ty_le_chuyen_can * 100)}% + GK {Math.round(courseDetail.ty_le_giua_ky * 100)}% + CK {Math.round(courseDetail.ty_le_cuoi_ky * 100)}%
                  </span>
                </div>
              </div>

              {/* Nhóm nút tác vụ nghiệp vụ */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* 1. Nút Face AI chuyên cần */}
                {isEditable && (
                  <button
                    onClick={handleAutoAttendance}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-xs font-semibold transition active:scale-95 cursor-pointer shadow-sm"
                    title="Hệ thống quét lịch sử điểm danh Face AI của sinh viên trong LHP để tự động tính điểm Chuyên cần"
                  >
                    <Sparkles size={14} className="text-amber-600 shrink-0" />
                    <span>⚡ Đồng bộ Face AI</span>
                  </button>
                )}

                {/* 2. Nút Nhập điểm nhanh hàng loạt */}
                {isEditable && (
                  <button
                    onClick={() => {
                      setBatchTargetScope(selectedStudentIds.size > 0 ? 'selected' : 'all');
                      setQuickGradeModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4498]/10 text-[#1B4498] hover:bg-[#1B4498]/20 border border-[#1B4498]/20 text-xs font-bold transition active:scale-95 cursor-pointer shadow-sm"
                    title="Nhập điểm nhanh: Dán cột điểm từ Excel hoặc áp dụng cùng mức điểm cho nhiều sinh viên"
                  >
                    <Zap size={14} className="text-[#1B4498] shrink-0" />
                    <span>⚡ Nhập điểm nhanh</span>
                  </button>
                )}

                {/* 2. Import Excel */}
                {isEditable && (
                  <>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImportExcel}
                      accept=".xlsx, .xls"
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-700 hover:text-white text-slate-700 text-xs font-semibold transition active:scale-95 cursor-pointer"
                    >
                      <Upload size={14} className="shrink-0" />
                      <span>Nhập Excel</span>
                    </button>
                  </>
                )}

                {/* 3. Export Excel */}
                <button
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-700 hover:text-white text-slate-700 text-xs font-semibold transition active:scale-95 cursor-pointer"
                >
                  <Download size={14} className="shrink-0" />
                  <span>Xuất Excel</span>
                </button>

                {/* 4. Trạng thái lưu CSDL trực quan (hiển thị cả trên mobile) & Nút Lưu */}
                {isEditable && (
                  <div className="flex flex-wrap items-center gap-2">
                    {saveStatus === 'saving' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold text-[11px] border border-blue-200 shadow-sm">
                        <RefreshCw size={12} className="animate-spin text-blue-600 shrink-0" />
                        Đang lưu CSDL...
                      </span>
                    ) : hasUnsavedChanges ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 font-bold text-[11px] border border-amber-300 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                        Chưa lưu vào CSDL
                      </span>
                    ) : lastSavedTime ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-medium text-[11px] border border-emerald-200 shadow-sm">
                        <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                        Đã lưu CSDL ({lastSavedTime})
                      </span>
                    ) : null}

                    <button
                      onClick={handleSaveDraft}
                      disabled={actionLoading}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer shadow-sm ${
                        hasUnsavedChanges
                          ? 'bg-amber-600 hover:bg-amber-700 text-white ring-2 ring-amber-400/50 shadow-md shadow-amber-500/25'
                          : 'bg-slate-800 hover:bg-slate-900 text-white'
                      }`}
                      title="Lưu bảng điểm hiện tại vào cơ sở dữ liệu hệ thống"
                    >
                      <Save size={14} className={hasUnsavedChanges ? 'animate-bounce shrink-0' : 'shrink-0'} />
                      <span>{hasUnsavedChanges ? 'Lưu vào CSDL' : 'Lưu nháp'}</span>
                    </button>
                  </div>
                )}

                {/* 5. Nút Nộp Khoa */}
                {isEditable && (
                  <button
                    onClick={handleSubmitToFaculty}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] active:scale-95 text-white text-xs font-bold transition cursor-pointer shadow-sm shadow-[#1B4498]/20"
                  >
                    <Send size={14} className="shrink-0" />
                    <span>Nộp lên Khoa</span>
                  </button>
                )}
              </div>
            </div>

            {/* Thông báo nếu chỉ xem (Read-only) */}
            {!isEditable && (
              <div className="mt-4 p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center gap-2.5 text-xs text-blue-900">
                <Lock size={15} className="text-[#1B4498] shrink-0" />
                <span>
                  Bảng điểm đang ở trạng thái <strong>{courseDetail.trang_thai_nhap_diem}</strong>. Chế độ chỉ xem (Read-only) đã được kích hoạt nhằm đảm bảo tính toàn vẹn dữ liệu.
                </span>
              </div>
            )}

            {/* Thống kê tiến độ mini */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                <div className="text-xs text-slate-500">Sĩ số lớp</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{stats.total} SV</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                <div className="text-xs text-slate-500">Đã đủ điểm</div>
                <div className="text-lg font-bold text-[#1B4498] mt-0.5">
                  {stats.completed}/{stats.total}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                <div className="text-xs text-slate-500">Số lượng Đạt</div>
                <div className="text-lg font-bold text-emerald-600 mt-0.5">{stats.dat} SV</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                <div className="text-xs text-slate-500">Không đạt</div>
                <div className="text-lg font-bold text-rose-600 mt-0.5">{stats.khongDat} SV</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200/80 col-span-2 sm:col-span-1">
                <div className="text-xs text-slate-500">Cấm thi (Vắng {'>'} 20%)</div>
                <div className="text-lg font-bold text-amber-600 mt-0.5">{stats.camThi} SV</div>
              </div>
            </div>
          </div>

          {/* Bộ lọc & Tìm kiếm sinh viên */}
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm theo Mã SV hoặc Họ tên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4498]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-slate-500 shrink-0">Bộ lọc:</span>
              <button
                onClick={() => setFilterResult('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filterResult === 'all'
                    ? 'bg-[#1B4498] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tất cả ({students.length})
              </button>
              <button
                onClick={() => setFilterResult('Dat')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filterResult === 'Dat'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Đạt ({stats.dat})
              </button>
              <button
                onClick={() => setFilterResult('KhongDat')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filterResult === 'KhongDat'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Không đạt ({stats.khongDat})
              </button>
              <button
                onClick={() => setFilterResult('CamThi')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filterResult === 'CamThi'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Cấm thi ({stats.camThi})
              </button>

              {isEditable && stats.camThi > 0 && (
                <button
                  onClick={handleSetAllEligible}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold transition cursor-pointer shadow-sm active:scale-95"
                  title="Cho phép tất cả sinh viên trong lớp được đủ điều kiện dự thi"
                >
                  <UserCheck size={13} className="shrink-0" />
                  <span>Cho tất cả Đủ ĐK thi</span>
                </button>
              )}
            </div>
          </div>

          {/* Thanh tác vụ hàng loạt khi có SV được chọn */}
          {isEditable && selectedStudentIds.size > 0 && (
            <div className="bg-blue-50/90 border-b border-blue-200 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                <CheckSquare size={16} className="text-[#1B4498] shrink-0" />
                <span>Đang chọn {selectedStudentIds.size} sinh viên</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-slate-600 font-medium">Gán nhanh vào:</span>
                <select
                  value={batchTargetColumn}
                  onChange={(e) => setBatchTargetColumn(e.target.value)}
                  className="min-h-[44px] md:min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-slate-800 shadow-sm focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                >
                  <option value="diem_giua_ky">Giữa kỳ (GK 30%)</option>
                  <option value="diem_cuoi_ky">Cuối kỳ (CK 60%)</option>
                  <option value="diem_chuyen_can">Chuyên cần (CC 10%)</option>
                </select>

                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  placeholder="Nhập điểm..."
                  value={batchScoreValue}
                  onChange={(e) => setBatchScoreValue(e.target.value)}
                  className="w-24 min-h-[44px] md:min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-base sm:text-xs text-center font-bold text-slate-900 shadow-sm focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                />

                <button
                  onClick={handleApplyBatchScore}
                  className="min-h-[44px] md:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1B4498] hover:bg-[#153578] active:scale-95 text-white font-bold transition cursor-pointer shadow-sm"
                >
                  Áp dụng
                </button>

                <button
                  onClick={() => setSelectedStudentIds(new Set())}
                  className="min-h-[44px] md:min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 transition cursor-pointer font-medium"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>
          )}

          {/* MOBILE GRADE CARDS (< md) */}
          <div className="md:hidden p-3 sm:p-4 flex flex-col gap-3 bg-slate-50/40">
            {isEditable && filteredStudents.length > 0 && (
              <label className="flex items-center gap-3 px-4 min-h-[44px] bg-white rounded-xl border border-slate-200 text-[13px] font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filteredStudents.length > 0 && selectedStudentIds.size === filteredStudents.length}
                  onChange={handleSelectAllStudents}
                  className="w-5 h-5 rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] shrink-0"
                />
                <span>Chọn tất cả ({filteredStudents.length} SV) để gán điểm hàng loạt</span>
              </label>
            )}

            {filteredStudents.length === 0 ? (
              <div className="py-10 text-center text-slate-500 text-sm bg-white rounded-xl border border-dashed border-slate-200">
                Không tìm thấy sinh viên phù hợp
              </div>
            ) : (
              filteredStudents.map((sv, idx) => {
                const isBanned = sv.dieu_kien_du_thi === 'CamThi';
                const isSelected = selectedStudentIds.has(sv.sinh_vien_id || sv.id);

                return (
                  <div
                    key={sv.sinh_vien_id || idx}
                    className={`m-card rounded-xl border p-4 space-y-3 transition-colors ${
                      isSelected
                        ? 'bg-blue-50/50 border-[#1B4498]'
                        : isBanned
                          ? 'bg-rose-50/40 border-rose-200'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    {/* Header Card: Checkbox + Tên + MSSV + ĐK Dự Thi */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1 min-w-0">
                        {isEditable && (
                          <label className="-ml-3 -mt-3 w-11 h-11 flex items-center justify-center shrink-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectStudent(sv.sinh_vien_id || sv.id)}
                              aria-label={`Chọn ${sv.ho_ten}`}
                              className="w-5 h-5 rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498]"
                            />
                          </label>
                        )}
                        <div className="min-w-0 space-y-1">
                          <p className="text-[15px] font-bold text-slate-900 leading-snug break-words">{sv.ho_ten}</p>
                          <p className="text-[13px] text-slate-500 break-words">
                            <span className="font-mono">{sv.ma_sinh_vien}</span> · #{idx + 1} · {sv.ten_lop_chuyen_nganh || 'Chưa xếp lớp'}
                          </p>
                          <p className="text-[13px] text-slate-500">
                            Face AI: <strong className="text-slate-800">{sv.so_buoi_co_mat || 0}/{sv.tong_so_buoi_da_hoc || 0} buổi</strong>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isEditable ? (
                          <button
                            type="button"
                            onClick={() => handleEligibilityToggle(idx)}
                            className={`h-11 inline-flex items-center gap-1 px-3 rounded-xl text-[13px] font-semibold cursor-pointer transition active:scale-95 ${
                              isBanned
                                ? 'bg-rose-100 text-rose-700 border border-rose-300'
                                : 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                            }`}
                          >
                            {isBanned ? <X size={15} className="shrink-0" /> : <Check size={15} className="shrink-0" />}
                            {isBanned ? 'Cấm thi' : 'Đủ ĐK'}
                          </button>
                        ) : (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isBanned ? 'text-rose-600 bg-rose-50' : 'text-emerald-600 bg-emerald-50'
                            }`}
                          >
                            {isBanned ? 'Cấm thi' : 'Đủ ĐK'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 3 Ô Nhập Điểm Chạm Ngón Tay (min-h-[44px] text-base) */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-blue-50/40 rounded-xl p-2 border border-blue-100">
                        <label className="block text-[12px] font-semibold text-[#1B4498] text-center mb-1">
                          CC ({Math.round(courseDetail.ty_le_chuyen_can * 100)}%)
                        </label>
                        {isEditable ? (
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            max="10"
                            value={sv.diem_chuyen_can}
                            onChange={(e) => handleScoreChange(idx, 'diem_chuyen_can', e.target.value)}
                            onBlur={handleInputBlur}
                            placeholder="-"
                            className="w-full min-h-[44px] px-2 text-center font-bold text-base text-slate-900 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                          />
                        ) : (
                          <div className="min-h-[44px] flex items-center justify-center font-bold text-base text-slate-800">
                            {sv.diem_chuyen_can !== '' ? sv.diem_chuyen_can : '-'}
                          </div>
                        )}
                      </div>

                      <div className="bg-indigo-50/40 rounded-xl p-2 border border-indigo-100">
                        <label className="block text-[12px] font-semibold text-indigo-700 text-center mb-1">
                          GK ({Math.round(courseDetail.ty_le_giua_ky * 100)}%)
                        </label>
                        {isEditable ? (
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            max="10"
                            value={sv.diem_giua_ky}
                            onChange={(e) => handleScoreChange(idx, 'diem_giua_ky', e.target.value)}
                            onBlur={handleInputBlur}
                            placeholder="-"
                            className="w-full min-h-[44px] px-2 text-center font-bold text-base text-slate-900 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          />
                        ) : (
                          <div className="min-h-[44px] flex items-center justify-center font-bold text-base text-slate-800">
                            {sv.diem_giua_ky !== '' ? sv.diem_giua_ky : '-'}
                          </div>
                        )}
                      </div>

                      <div className="bg-emerald-50/40 rounded-xl p-2 border border-emerald-100">
                        <label className="block text-[12px] font-semibold text-emerald-700 text-center mb-1">
                          CK ({Math.round(courseDetail.ty_le_cuoi_ky * 100)}%)
                        </label>
                        {isEditable ? (
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            max="10"
                            value={isBanned ? (sv.diem_cuoi_ky !== '' ? sv.diem_cuoi_ky : '0') : sv.diem_cuoi_ky}
                            onChange={(e) => handleScoreChange(idx, 'diem_cuoi_ky', e.target.value)}
                            onBlur={handleInputBlur}
                            placeholder="-"
                            className={`w-full min-h-[44px] px-2 text-center font-bold text-base rounded-lg border focus:outline-none ${
                              isBanned
                                ? 'bg-rose-50 text-rose-700 border-rose-300 focus:ring-2 focus:ring-rose-500'
                                : 'bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-emerald-500'
                            }`}
                          />
                        ) : (
                          <div className="min-h-[44px] flex items-center justify-center font-bold text-base text-slate-800">
                            {isBanned ? '0' : sv.diem_cuoi_ky !== '' ? sv.diem_cuoi_ky : '-'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Kết quả tính tự động */}
                    <div className="grid grid-cols-4 gap-1.5 text-center bg-slate-50 rounded-xl p-2 border border-slate-100 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Hệ 10</span>
                        <span className="font-black text-slate-900">
                          {formatScore(sv.diem_tong_ket_he10)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Hệ 4</span>
                        <span className="font-bold text-[#1B4498]">
                          {formatScore(sv.diem_tong_ket_he4)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Chữ</span>
                        <span className="font-black text-slate-900">{sv.diem_chu || '-'}</span>
                      </div>
                      <div className="flex flex-col items-center justify-center">
                        <span className="text-[10px] text-slate-400 block">Kết quả</span>
                        {sv.ket_qua === 'Dat' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Đạt</span>
                        ) : sv.ket_qua === 'KhongDat' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">K.Đạt</span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Nhập</span>
                        )}
                      </div>
                    </div>

                    {/* Ghi chú */}
                    {isEditable ? (
                      <input
                        type="text"
                        value={sv.ghi_chu_diem || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStudents((prev) => {
                            const copy = [...prev];
                            copy[idx] = { ...copy[idx], ghi_chu_diem: val };
                            return copy;
                          });
                        }}
                        placeholder="Ghi chú sinh viên..."
                        aria-label="Ghi chú sinh viên"
                        className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-base sm:text-xs focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                      />
                    ) : sv.ghi_chu_diem ? (
                      <p className="text-[13px] text-slate-500">Ghi chú: {sv.ghi_chu_diem}</p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {/* Bảng nhập điểm chi tiết 14 cột (md+) với sticky left-0 cho Mã SV & Họ tên */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-3 px-2 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={filteredStudents.length > 0 && selectedStudentIds.size === filteredStudents.length}
                      onChange={handleSelectAllStudents}
                      title="Chọn / Bỏ chọn tất cả"
                      className="rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 w-10 text-center">STT</th>
                  <th className="py-3 px-3 w-[108px] min-w-[108px] sticky left-0 z-10 bg-slate-100 whitespace-nowrap">Mã SV</th>
                  <th className="py-3 px-3 min-w-[170px] sticky left-[108px] z-10 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]">Họ và Tên</th>
                  <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Face AI</th>
                  <th className="py-3 px-3 w-28 text-center whitespace-nowrap">ĐK Dự Thi</th>
                  <th className="py-3 px-3 w-24 text-center bg-blue-50/50 whitespace-nowrap">
                    CC ({Math.round(courseDetail.ty_le_chuyen_can * 100)}%)
                  </th>
                  <th className="py-3 px-3 w-24 text-center bg-indigo-50/50 whitespace-nowrap">
                    GK ({Math.round(courseDetail.ty_le_giua_ky * 100)}%)
                  </th>
                  <th className="py-3 px-3 w-24 text-center bg-emerald-50/50 whitespace-nowrap">
                    CK ({Math.round(courseDetail.ty_le_cuoi_ky * 100)}%)
                  </th>
                  <th className="py-3 px-3 w-16 text-center font-extrabold text-slate-900 whitespace-nowrap">Hệ 10</th>
                  <th className="py-3 px-3 w-16 text-center font-extrabold text-slate-900 whitespace-nowrap">Hệ 4</th>
                  <th className="py-3 px-3 w-16 text-center font-extrabold text-slate-900">Chữ</th>
                  <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Kết quả</th>
                  <th className="py-3 px-3 min-w-[120px]">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-8 text-center text-slate-400">
                      Không tìm thấy sinh viên phù hợp
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((sv, idx) => {
                    const isBanned = sv.dieu_kien_du_thi === 'CamThi';
                    const isSelected = selectedStudentIds.has(sv.sinh_vien_id || sv.id);
                    const stickyBg = isSelected ? 'bg-blue-50' : isBanned ? 'bg-rose-50' : 'bg-white group-hover:bg-slate-50';
                    return (
                      <tr
                        key={sv.sinh_vien_id || idx}
                        className={`hover:bg-slate-50/80 transition-colors group ${
                          isSelected ? 'bg-blue-50/40' : isBanned ? 'bg-rose-50/30' : ''
                        }`}
                      >
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectStudent(sv.sinh_vien_id || sv.id)}
                            className="rounded border-slate-300 text-[#1B4498] focus:ring-[#1B4498] cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-400 font-medium">{idx + 1}</td>
                        <td className={`py-2.5 px-3 font-semibold text-slate-900 sticky left-0 z-10 whitespace-nowrap ${stickyBg}`}>
                          {sv.ma_sinh_vien}
                        </td>
                        <td className={`py-2.5 px-3 sticky left-[108px] z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] ${stickyBg}`}>
                          <div className="font-semibold text-slate-900">{sv.ho_ten}</div>
                          <div className="text-[11px] text-slate-400">{sv.ten_lop_chuyen_nganh || 'Chưa xếp lớp'}</div>
                        </td>

                        {/* Số buổi có mặt từ Face AI */}
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className="inline-flex items-center gap-1 font-medium text-slate-600"
                            title={`Đã có mặt ${sv.so_buoi_co_mat || 0} trên tổng số ${sv.tong_so_buoi_da_hoc || 0} buổi học thực tế`}
                          >
                            {sv.so_buoi_co_mat || 0}/{sv.tong_so_buoi_da_hoc || 0}
                          </span>
                        </td>

                        {/* Điều kiện dự thi (Nút toggle) */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {isEditable ? (
                            <button
                              onClick={() => handleEligibilityToggle(idx)}
                              title="Click để đổi trạng thái giữa Đủ điều kiện và Cấm thi"
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition active:scale-95 shadow-sm ${
                                isBanned
                                  ? 'bg-rose-100 text-rose-700 border border-rose-300 hover:bg-rose-200'
                                  : 'bg-emerald-100 text-emerald-700 border border-emerald-300 hover:bg-emerald-200'
                              }`}
                            >
                              {isBanned ? '✕ Cấm thi' : '✓ Đủ ĐK'}
                            </button>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                isBanned ? 'text-rose-600' : 'text-emerald-600'
                              }`}
                            >
                              {isBanned ? 'Cấm thi' : 'Đủ ĐK'}
                            </span>
                          )}
                        </td>

                        {/* Điểm Chuyên Cần */}
                        <td className="py-2.5 px-2 text-center bg-blue-50/20">
                          {isEditable ? (
                            <input
                              id={`grade-input-diem_chuyen_can-${idx}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              value={sv.diem_chuyen_can}
                              onChange={(e) => handleScoreChange(idx, 'diem_chuyen_can', e.target.value)}
                              onBlur={handleInputBlur}
                              onKeyDown={(e) => handleInputKeyDown(e, idx, 'diem_chuyen_can')}
                              placeholder="-"
                              className="w-16 px-1.5 py-1 text-center font-bold text-slate-900 rounded-lg border border-slate-300 bg-white hover:border-blue-400 focus:ring-2 focus:ring-[#1B4498] focus:outline-none transition shadow-sm"
                            />
                          ) : (
                            <span className="font-semibold text-slate-800">
                              {sv.diem_chuyen_can !== '' ? sv.diem_chuyen_can : '-'}
                            </span>
                          )}
                        </td>

                        {/* Điểm Giữa Kỳ */}
                        <td className="py-2.5 px-2 text-center bg-indigo-50/20">
                          {isEditable ? (
                            <input
                              id={`grade-input-diem_giua_ky-${idx}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              value={sv.diem_giua_ky}
                              onChange={(e) => handleScoreChange(idx, 'diem_giua_ky', e.target.value)}
                              onBlur={handleInputBlur}
                              onKeyDown={(e) => handleInputKeyDown(e, idx, 'diem_giua_ky')}
                              placeholder="-"
                              className="w-16 px-1.5 py-1 text-center font-bold text-slate-900 rounded-lg border border-slate-300 bg-white hover:border-indigo-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition shadow-sm"
                            />
                          ) : (
                            <span className="font-semibold text-slate-800">
                              {sv.diem_giua_ky !== '' ? sv.diem_giua_ky : '-'}
                            </span>
                          )}
                        </td>

                        {/* Điểm Cuối Kỳ */}
                        <td className="py-2.5 px-2 text-center bg-emerald-50/20">
                          {isEditable ? (
                            <input
                              id={`grade-input-diem_cuoi_ky-${idx}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              value={isBanned ? (sv.diem_cuoi_ky !== '' ? sv.diem_cuoi_ky : '0') : sv.diem_cuoi_ky}
                              onChange={(e) => handleScoreChange(idx, 'diem_cuoi_ky', e.target.value)}
                              onBlur={handleInputBlur}
                              onKeyDown={(e) => handleInputKeyDown(e, idx, 'diem_cuoi_ky')}
                              placeholder="-"
                              title={isBanned ? 'Đang bị Cấm thi. Bạn có thể nhập điểm > 0 để mở Đủ ĐK thi hoặc click nút ĐK Dự Thi.' : 'Nhập điểm cuối kỳ (0 - 10)'}
                              className={`w-16 px-1.5 py-1 text-center font-bold rounded-lg border focus:outline-none transition shadow-sm ${
                                isBanned
                                  ? 'bg-rose-50/60 text-rose-700 border-rose-300 hover:border-rose-400 focus:ring-2 focus:ring-rose-500'
                                  : 'bg-white text-slate-900 border-slate-300 hover:border-emerald-400 focus:ring-2 focus:ring-emerald-500'
                              }`}
                            />
                          ) : (
                            <span className="font-semibold text-slate-800">
                              {isBanned ? '0' : sv.diem_cuoi_ky !== '' ? sv.diem_cuoi_ky : '-'}
                            </span>
                          )}
                        </td>

                        {/* Tổng Kết Hệ 10 */}
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                          {formatScore(sv.diem_tong_ket_he10)}
                        </td>

                        {/* Tổng Kết Hệ 4 */}
                        <td className="py-2.5 px-3 text-center font-bold text-[#1B4498]">
                          {formatScore(sv.diem_tong_ket_he4)}
                        </td>

                        {/* Điểm Chữ */}
                        <td className="py-2.5 px-3 text-center font-black text-slate-900">
                          {sv.diem_chu || '-'}
                        </td>

                        {/* Kết quả */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {sv.ket_qua === 'Dat' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Đạt
                            </span>
                          ) : sv.ket_qua === 'KhongDat' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                              Không đạt
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Đang nhập</span>
                          )}
                        </td>

                        {/* Ghi chú */}
                        <td className="py-2.5 px-3">
                          {isEditable ? (
                            <input
                              type="text"
                              value={sv.ghi_chu_diem || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setStudents((prev) => {
                                  const copy = [...prev];
                                  copy[idx] = { ...copy[idx], ghi_chu_diem: val };
                                  return copy;
                                });
                              }}
                              placeholder="Nhập ghi chú..."
                              className="w-full px-2 py-0.5 rounded border border-slate-200 bg-white text-[11px] focus:ring-1 focus:ring-[#1B4498] focus:outline-none"
                            />
                          ) : (
                            <span className="text-slate-500 text-[11px]">{sv.ghi_chu_diem || '-'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Nhập điểm nhanh hàng loạt */}
      {quickGradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-sm shrink-0">
                  <Zap className="w-5 h-5 fill-amber-500 text-amber-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-800">Nhập điểm nhanh hàng loạt</h3>
                  <p className="text-xs text-slate-500">
                    Gán điểm đồng loạt hoặc dán danh sách điểm trực tiếp từ Excel
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickGradeModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab switch */}
            <div className="flex flex-wrap border-b border-slate-100 px-4 sm:px-6 pt-3 bg-white gap-4 sm:gap-6 shrink-0">
              <button
                type="button"
                onClick={() => setQuickGradeTab('batch')}
                className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 cursor-pointer ${
                  quickGradeTab === 'batch'
                    ? 'text-[#1B4498]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                Gán cùng mức điểm
                {quickGradeTab === 'batch' && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#1B4498] rounded-full" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setQuickGradeTab('paste')}
                className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 cursor-pointer ${
                  quickGradeTab === 'paste'
                    ? 'text-[#1B4498]'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                Dán từ Excel / Clipboard
                {quickGradeTab === 'paste' && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#1B4498] rounded-full" />
                )}
              </button>
            </div>

            {/* Tab Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs text-slate-700 flex-1">
              {quickGradeTab === 'batch' ? (
                <div className="space-y-4">
                  {/* Phạm vi áp dụng */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      1. Chọn đối tượng áp dụng:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                          batchTargetScope === 'all'
                            ? 'border-[#1B4498] bg-[#1B4498]/5 text-slate-900 font-medium'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="batchScope"
                          value="all"
                          checked={batchTargetScope === 'all'}
                          onChange={() => setBatchTargetScope('all')}
                          className="mt-0.5 text-[#1B4498] focus:ring-[#1B4498]"
                        />
                        <div>
                          <div className="font-semibold text-xs">Toàn bộ sinh viên</div>
                          <div className="text-[11px] text-slate-500">
                            Áp dụng cho tất cả {students.length} sinh viên trong lớp
                          </div>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                          batchTargetScope === 'selected'
                            ? 'border-[#1B4498] bg-[#1B4498]/5 text-slate-900 font-medium'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="batchScope"
                          value="selected"
                          checked={batchTargetScope === 'selected'}
                          onChange={() => setBatchTargetScope('selected')}
                          className="mt-0.5 text-[#1B4498] focus:ring-[#1B4498]"
                        />
                        <div>
                          <div className="font-semibold text-xs">Chỉ sinh viên đã chọn</div>
                          <div className="text-[11px] text-slate-500">
                            {selectedStudentIds.size > 0
                              ? `Đang chọn ${selectedStudentIds.size} sinh viên`
                              : 'Chưa chọn sinh viên nào trên bảng'}
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Chọn cột điểm & Nhập số điểm */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        2. Cột điểm áp dụng:
                      </label>
                      <select
                        value={batchTargetColumn}
                        onChange={(e) => setBatchTargetColumn(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                      >
                        <option value="diem_giua_ky">Điểm Giữa kỳ (GK - {Math.round((courseDetail?.ty_le_giua_ky || 0.3) * 100)}%)</option>
                        <option value="diem_cuoi_ky">Điểm Cuối kỳ (CK - {Math.round((courseDetail?.ty_le_cuoi_ky || 0.6) * 100)}%)</option>
                        <option value="diem_chuyen_can">Điểm Chuyên cần (CC - {Math.round((courseDetail?.ty_le_chuyen_can || 0.1) * 100)}%)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        3. Mức điểm cần gán (Thang 10):
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        step="0.1"
                        placeholder="VD: 8.5"
                        value={batchScoreValue}
                        onChange={(e) => setBatchScoreValue(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-bold text-slate-800 focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Phím bấm điểm nhanh gợi ý */}
                  <div>
                    <span className="text-[11px] text-slate-500 font-medium block mb-1.5">
                      Gợi ý chọn nhanh mức điểm phổ biến:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[5.0, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0, 10.0].map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setBatchScoreValue(String(sc))}
                          className={`px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer ${
                            batchScoreValue === String(sc)
                              ? 'bg-[#1B4498] text-white border-[#1B4498]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {sc.toFixed(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/60 flex items-start gap-2.5 text-[11px] text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Khi gán điểm hàng loạt, hệ thống sẽ tự động tính lại điểm tổng kết Hệ 10, Hệ 4, Điểm chữ và Kết quả Đạt/Không đạt cho toàn bộ sinh viên được chọn.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Chọn cột cần dán */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      1. Chọn cột điểm nhận dữ liệu:
                    </label>
                    <select
                      value={pasteTargetColumn}
                      onChange={(e) => setPasteTargetColumn(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-lg text-base sm:text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#1B4498] focus:outline-none"
                    >
                      <option value="diem_giua_ky">Điểm Giữa kỳ (GK)</option>
                      <option value="diem_cuoi_ky">Điểm Cuối kỳ (CK)</option>
                      <option value="diem_chuyen_can">Điểm Chuyên cần (CC)</option>
                    </select>
                  </div>

                  {/* Vùng textarea dán */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="text-xs font-bold text-slate-700">
                        2. Dán cột điểm từ Excel / Google Sheets vào đây:
                      </label>
                      <span className="text-[11px] text-slate-400">
                        Mỗi dòng tương ứng với 1 sinh viên theo thứ tự STT
                      </span>
                    </div>
                    <textarea
                      rows="6"
                      value={pasteRawText}
                      onChange={(e) => setPasteRawText(e.target.value)}
                      placeholder={`Ví dụ sao chép một cột điểm từ Excel rồi Ctrl+V vào đây:\n8.5\n9\n7.5\n8\n...`}
                      className="w-full p-3 font-mono text-base sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#1B4498] focus:outline-none leading-relaxed"
                    />
                  </div>

                  {/* Live preview */}
                  {pasteRawText.trim() && (
                    <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200/60">
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
                        <span className="font-bold text-blue-900 text-xs flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1B4498] shrink-0" />
                          Xem trước dữ liệu khớp ({pasteRawText.split(/\r?\n/).filter((l) => l.trim() !== '').length} dòng):
                        </span>
                        <span className="text-[11px] text-[#1B4498]">
                          Tổng số sinh viên: {students.length}
                        </span>
                      </div>
                      <div className="max-h-32 overflow-y-auto divide-y divide-blue-100 text-[11px]">
                        {pasteRawText
                          .split(/\r?\n/)
                          .map((line) => line.trim())
                          .filter((line) => line !== '')
                          .slice(0, 5)
                          .map((val, i) => {
                            const sv = students[i];
                            return (
                              <div key={i} className="py-1 flex items-center justify-between gap-2">
                                <span className="text-slate-600 font-mono truncate">
                                  STT {i + 1}: {sv ? `${sv.ma_sinh_vien} - ${sv.ho_ten}` : '(Ngoài danh sách)'}
                                </span>
                                <span className="font-bold text-[#1B4498] bg-white px-2 py-0.5 rounded border border-blue-200 shrink-0">
                                  {val} điểm
                                </span>
                              </div>
                            );
                          })}
                        {pasteRawText.split(/\r?\n/).filter((l) => l.trim() !== '').length > 5 && (
                          <div className="text-center py-1 text-[10px] text-blue-500 italic">
                            ...và còn {pasteRawText.split(/\r?\n/).filter((l) => l.trim() !== '').length - 5} dòng điểm nữa
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                <span>Mẹo: Bấm Enter hoặc Mũi tên để di chuyển nhanh giữa các ô trên bảng</span>
              </span>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setQuickGradeModalOpen(false)}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                {quickGradeTab === 'batch' ? (
                  <button
                    type="button"
                    onClick={handleApplyBatchScore}
                    className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1B4498] hover:bg-[#153578] shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    Áp dụng mức điểm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApplyPasteScores}
                    className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1B4498] hover:bg-[#153578] shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    Cập nhật vào bảng điểm
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

