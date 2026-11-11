import React, { useState, useEffect } from 'react';
import { facultyService } from '../../services/facultyService';
import {
  Users,
  GraduationCap,
  BookOpenCheck,
  AlertTriangle,
  Building2,
  MessageSquare,
  Award,
  ChevronRight,
  TrendingUp,
  Layers,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  CreditCard,
  FileCheck2,
  Clock,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function FacultyDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const res = await facultyService.getDashboardStats();
        if (res?.success) {
          setData(res.data);
        } else if (res.data?.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error('Lỗi tải Dashboard Khoa:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium text-xs">Đang tải Dashboard Khoa...</p>
        </div>
      </div>
    );
  }

  const { khoa, stats = {} } = data || {};

  const statCards = [
    {
      title: 'Sinh viên trong Khoa',
      value: stats.totalStudents || 0,
      sub: 'Chính quy toàn khóa',
      icon: GraduationCap,
      color: 'from-blue-500 to-indigo-600',
      textColor: 'text-blue-600',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-100',
      link: '/faculty/students'
    },
    {
      title: 'Giảng viên cơ hữu',
      value: stats.totalTeachers || 0,
      sub: 'Bộ môn trực thuộc',
      icon: Users,
      color: 'from-emerald-500 to-teal-600',
      textColor: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-100',
      link: null
    },
    {
      title: 'Lớp sinh hoạt',
      value: stats.totalClasses || 0,
      sub: 'Chi đoàn & Lớp niên khóa',
      icon: Building2,
      color: 'from-amber-500 to-orange-600',
      textColor: 'text-amber-600',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-100',
      link: null
    },
    {
      title: 'Khung CTĐT ban hành',
      value: stats.totalCurriculums || 0,
      sub: 'Khóa K21 đến K24',
      icon: BookOpenCheck,
      color: 'from-purple-500 to-pink-600',
      textColor: 'text-purple-600',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-100',
      link: '/faculty/curriculums'
    },
    {
      title: 'Cảnh báo học vụ',
      value: stats.pendingWarnings || 0,
      sub: 'Cần theo dõi sát',
      icon: AlertTriangle,
      color: 'from-rose-500 to-red-600',
      textColor: 'text-rose-600',
      bgColor: 'bg-rose-50',
      borderColor: 'border-rose-100',
      link: '/faculty/warnings'
    },
    {
      title: 'Học phí sinh viên Khoa',
      value: 'Đối soát',
      sub: 'Quản lý thu nộp',
      icon: CreditCard,
      color: 'from-cyan-500 to-blue-600',
      textColor: 'text-cyan-600',
      bgColor: 'bg-cyan-50',
      borderColor: 'border-cyan-100',
      link: '/faculty/tuition'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
      {/* 1. TOP HERO BANNER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 md:p-8 text-white shadow-xl border border-slate-800">
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-indigo-300 backdrop-blur-md border border-white/10">
                <Building2 size={13} className="text-indigo-400" />
                Phân hệ Ban Chủ Nhiệm Khoa
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Học kỳ 1 · 2024 - 2025
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              {khoa?.ten_khoa || 'Khoa Công nghệ Thông tin'}
            </h1>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
              Quản lý chuyên sâu hồ sơ sơ yếu lý lịch sinh viên, chuẩn hóa khung chương trình đào tạo theo khóa, giám sát công nợ học phí và xử lý cảnh báo học vụ kịp thời.
            </p>
          </div>

          {/* Quick Shortcuts */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/faculty/students"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md transition"
            >
              <Users size={13} />
              <span>Tra cứu SV</span>
            </Link>
            <Link
              to="/faculty/warnings"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 transition"
            >
              <AlertTriangle size={13} />
              <span>Lập QĐ Cảnh báo</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex items-center justify-between group"
            >
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  {card.title}
                </span>
                <p className="text-2xl font-black text-slate-900 tracking-tight">{card.value}</p>
                <span className="text-[11px] text-slate-400 font-medium block">
                  {card.sub}
                </span>
                {card.link && (
                  <Link
                    to={card.link}
                    className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700 pt-1 transition-colors"
                  >
                    <span>Truy cập</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                )}
              </div>
              <div className={`w-12 h-12 rounded-2xl ${card.bgColor} ${card.textColor} flex items-center justify-center shrink-0 border ${card.borderColor} group-hover:scale-105 transition-transform`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. ROW 2: TÌNH TRẠNG HỌC VỤ & PHÂN BỔ KHÓA HỌC */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Tình trạng học tập & Cảnh báo (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Giám Sát Rủi Ro Học Vụ Khoa</h3>
                <p className="text-[11px] text-slate-400">Tỷ lệ chuyên cần và điểm tổng kết GPA</p>
              </div>
            </div>
            <Link to="/faculty/warnings" className="text-xs font-semibold text-rose-600 hover:text-rose-700">
              Chi tiết →
            </Link>
          </div>

          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Sinh viên đạt chuẩn học vụ bình thường</span>
                <span className="font-bold text-emerald-600">92%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '92%' }}></div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Cảnh báo học vụ Mức 1 (GPA &lt; 2.0 hoặc vắng &gt; 20%)</span>
                <span className="font-bold text-amber-600">5%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: '5%' }}></div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-700">Cảnh báo học vụ Mức 2 (Nguy cơ buộc thôi học)</span>
                <span className="font-bold text-rose-600">3%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-rose-500 rounded-full" style={{ width: '3%' }}></div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 flex items-center justify-between text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-amber-600 shrink-0" />
              <span>Hệ thống tự động phát hiện sinh viên vắng quá số buổi quy định từ CSDL Face AI.</span>
            </div>
            <Link to="/faculty/warnings" className="font-bold text-amber-800 hover:underline shrink-0">
              Rà soát
            </Link>
          </div>
        </div>

        {/* Right: Phân bổ sinh viên các khóa (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Layers size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Phân Bổ Theo Khóa Đào Tạo</h3>
                  <p className="text-[11px] text-slate-400">Cơ cấu sinh viên chính quy</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="font-bold text-slate-900 block">Khóa K23 (Năm 2)</span>
                  <span className="text-[11px] text-slate-500">Giai đoạn kiến thức Cơ sở ngành</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-800">
                  {stats.totalStudents || 47} SV
                </span>
              </div>

              <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="font-bold text-slate-900 block">Khóa K22 (Năm 3)</span>
                  <span className="text-[11px] text-slate-500">Giai đoạn Chuyên ngành & Đồ án</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-200 text-slate-700">
                  Chuẩn bị mở
                </span>
              </div>

              <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="font-bold text-slate-900 block">Khóa K24 (Năm 1)</span>
                  <span className="text-[11px] text-slate-500">Giai đoạn Khối Đại cương</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-200 text-slate-700">
                  Tuyển sinh
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-right">
            <Link to="/faculty/curriculums" className="text-xs font-bold text-sky-600 hover:text-sky-700">
              Xem chi tiết CTĐT theo khóa →
            </Link>
          </div>
        </div>
      </div>

      {/* 4. CHỨC NĂNG NGHIỆP VỤ TRỌNG TÂM KHOA */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
          <BookOpenCheck size={15} className="text-indigo-600" />
          <span>Nghiệp Vụ Quản Trị Trọng Tâm Khoa</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/faculty/curriculums"
            className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-indigo-400 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                <BookOpenCheck className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Khung Chương trình đào tạo
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                Thiết lập danh mục môn học, phân bổ kỳ 1-8, cấu hình môn tiên quyết và song hành.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 mt-3">
              <span>Cấu hình CTĐT</span>
              <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>

          <Link
            to="/faculty/students"
            className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-sky-400 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 group-hover:text-sky-600 transition-colors">
                Hồ sơ Sơ yếu lý lịch SV Khoa
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                Kiểm duyệt hồ sơ cá nhân, CCCD, thông tin cư trú, thân nhân gia đình của sinh viên.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 mt-3">
              <span>Xem danh sách SV</span>
              <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>

          <Link
            to="/faculty/warnings"
            className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-rose-400 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 group-hover:text-rose-600 transition-colors">
                Cảnh báo Học vụ & Rèn luyện
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                Phát hiện sinh viên có nguy cơ thôi học (GPA &lt; 2.0 hoặc vắng Face AI quá 20%).
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 mt-3">
              <span>Ban hành quyết định</span>
              <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>

          <Link
            to="/faculty/tuition"
            className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-cyan-400 hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center mb-3">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
                Học phí Sinh viên Khoa
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                Theo dõi tiến độ hoàn thành học phí theo từng lớp sinh hoạt, tổng nợ và miễn giảm.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-600 mt-3">
              <span>Đối soát học phí</span>
              <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
