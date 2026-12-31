import React, { useState, useEffect } from 'react';
import { X, Users, CheckCircle2, AlertCircle, Mail, Phone, Calendar } from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

const FaceStatusBadge = ({ registered }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
      registered
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-amber-50 text-amber-700 border-amber-200'
    }`}
  >
    {registered ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
    {registered ? 'Đã kích hoạt' : 'Chưa đăng ký'}
  </span>
);

// Cấu hình thẻ hiển thị trên điện thoại (< 768px)
const mobileStudentColumns = [
  { header: 'Họ và Tên', accessor: 'ho_ten', mobile: 'title' },
  { header: 'Mã SV', accessor: 'ma_sv', mobile: 'subtitle', mobileRender: (sv) => <span className="font-mono">{sv.ma_sv}</span> },
  {
    header: 'FaceAI',
    accessor: 'has_face_registered',
    mobile: 'badge',
    render: (sv) => <FaceStatusBadge registered={sv.has_face_registered} />
  },
  {
    header: 'Giới tính',
    accessor: 'gioi_tinh',
    mobile: 'meta',
    render: (sv) => (sv.gioi_tinh === 'Nu' ? 'Nữ' : 'Nam')
  },
  {
    header: 'Ngày sinh',
    accessor: 'ngay_sinh',
    mobile: 'meta',
    render: (sv) => (sv.ngay_sinh ? new Date(sv.ngay_sinh).toLocaleDateString('vi-VN') : '---')
  },
  { header: 'Email', accessor: 'email', mobile: 'meta', render: (sv) => <span className="break-all">{sv.email || '—'}</span> }
];

export default function ClassStudentsModal({ isOpen, onClose, targetClass }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && targetClass?.id) {
      loadStudents();
    } else {
      setStudents([]);
      setError('');
    }
  }, [isOpen, targetClass]);

  const loadStudents = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getClassStudents(targetClass.id);
      if (res.success) {
        setStudents(res.data);
      }
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách sinh viên.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !targetClass) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 transition-opacity animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center shadow-sm border border-blue-100/50 shrink-0">
              <Users size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-800 truncate">
                Danh sách sinh viên lớp {targetClass.ten_lop}
              </h3>
              <p className="text-xs text-slate-500 font-mono truncate">
                Mã lớp: {targetClass.ma_lop} • Khóa: {targetClass.khoa_hoc} • Sĩ số: {students.length} SV
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-sm font-medium text-slate-500">
              Đang tải danh sách sinh viên...
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
              {error}
            </div>
          ) : students.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Lớp này hiện chưa có sinh viên nào trực thuộc.
            </div>
          ) : (
            <>
            <div className="md:hidden">
              <MobileCardList columns={mobileStudentColumns} data={students} keyField="id" />
            </div>
            <div className="hidden md:block border border-slate-200/80 rounded-xl overflow-x-auto shadow-sm">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4 whitespace-nowrap">Mã SV</th>
                    <th className="py-3 px-4 whitespace-nowrap">Họ và Tên</th>
                    <th className="py-3 px-4 whitespace-nowrap">Giới tính / Ngày sinh</th>
                    <th className="py-3 px-4 whitespace-nowrap">Email</th>
                    <th className="py-3 px-4 whitespace-nowrap">Khuôn mặt (FaceAI)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {students.map((sv) => (
                    <tr key={sv.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {sv.ma_sv}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                        {sv.ho_ten}
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {sv.gioi_tinh === 'Nu' ? 'Nữ' : 'Nam'} • {sv.ngay_sinh ? new Date(sv.ngay_sinh).toLocaleDateString('vi-VN') : '---'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {sv.email}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            sv.has_face_registered
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {sv.has_face_registered ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                          {sv.has_face_registered ? 'Đã kích hoạt' : 'Chưa đăng ký'}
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

        {/* Footer */}
        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-end gap-2 shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm hover:bg-slate-100 hover:text-slate-800 transition-colors shadow-sm"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
