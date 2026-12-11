import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Calendar, X } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

const NEWS_TABS = [
  { id: 'featured', label: 'Nổi bật' },
  { id: 'academics', label: 'Đào tạo' },
  { id: 'research', label: 'Khoa học công nghệ' },
  { id: 'activities', label: 'Hoạt động sinh viên' },
  { id: 'cooperation', label: 'Hợp tác' },
];

const NEWS_ARTICLES = [
  {
    id: 'tu-giang-duong-den-thuc-tien',
    category: 'academics',
    featured: true,
    categoryLabel: 'ĐÀO TẠO & SÁNG TẠO',
    date: '28/11/2026',
    title: 'Từ giảng đường đến những ý tưởng giải quyết bài toán thực tiễn',
    excerpt: 'Khám phá tinh thần học hỏi, tư duy liên ngành và hành trình biến kiến thức thành trải nghiệm ứng dụng của người học tại Đại học Nguyễn Trãi.',
    content: 'Với định hướng Đại học Ứng dụng (70% thực hành – 30% lý thuyết), sinh viên Đại học Nguyễn Trãi được tiếp cận trực tiếp các bài toán thực tế ngay từ năm thứ 2. Hệ thống quản lý đào tạo SmartEdu kết hợp công nghệ điểm danh Face AI và đánh giá năng lực liên tục giúp giảng viên đồng hành sát sao cùng từng đồ án.',
    image: '/images/landing/academics-lecture.jpg',
    alt: 'Giảng đường hiện đại tại Đại học Nguyễn Trãi',
  },
  {
    id: 'nghien-cuu-ai-thi-giac-may-tinh',
    category: 'research',
    featured: true,
    categoryLabel: 'KHOA HỌC CÔNG NGHỆ',
    date: '25/11/2026',
    title: 'Khi câu hỏi hôm nay trở thành hướng nghiên cứu ngày mai',
    excerpt: 'Tìm hiểu không gian phòng thí nghiệm AI, Thị giác máy tính và tinh thần nghiên cứu khoa học sinh viên tại NTU.',
    content: 'Phòng Lab Trí tuệ Nhân tạo & Chuyển đổi số là nơi giảng viên và sinh viên cùng phát triển các ứng dụng nhận diện khuôn mặt ArcFace, hệ thống phân tích dữ liệu học vụ và các giải pháp phần mềm phục vụ doanh nghiệp.',
    image: '/images/landing/research-lab.jpg',
    alt: 'Sinh viên nghiên cứu tại phòng thí nghiệm AI',
  },
  {
    id: 'mot-ngay-o-dai-hoc-nguyen-trai',
    category: 'activities',
    featured: true,
    categoryLabel: 'ĐỜI SỐNG SINH VIÊN',
    date: '21/11/2026',
    title: 'Một ngày ở Đại học Nguyễn Trãi: học hỏi, kết nối và trưởng thành',
    excerpt: 'Những góc nhìn gần gũi từ thư viện mở, câu lạc bộ học thuật và các hoạt động ngoại khóa sôi nổi trong khuôn viên trường.',
    content: 'Không chỉ tập trung vào chuyên môn, hơn 20 câu lạc bộ học thuật, công nghệ, khởi nghiệp và nghệ thuật tại Đại học Nguyễn Trãi tạo nên không gian gắn kết để sinh viên rèn luyện kỹ năng mềm và xây dựng mạng lưới bạn bè bền vững.',
    image: '/images/landing/campus-life.jpg',
    alt: 'Sinh viên Đại học Nguyễn Trãi trao đổi tại thư viện',
  },
  {
    id: 'hoi-thao-hop-tac-doanh-nghiep',
    category: 'cooperation',
    featured: true,
    categoryLabel: 'HỢP TÁC QUỐC TẾ',
    date: '18/11/2026',
    title: 'Mở rộng góc nhìn qua trao đổi học thuật và hợp tác doanh nghiệp',
    excerpt: 'Diễn đàn kết nối giữa nhà trường, chuyên gia công nghệ và hơn 100 doanh nghiệp đối tác trong nước và quốc tế.',
    content: 'Hội thảo thường niên giúp sinh viên tiếp cận tiêu chuẩn tuyển dụng mới nhất, ký kết chương trình thực tập hưởng lương và mở ra cơ hội việc làm ngay trước khi tốt nghiệp.',
    image: '/images/landing/news-conference.jpg',
    alt: 'Hội thảo học thuật và hợp tác doanh nghiệp tại NTU',
  },
  {
    id: 'ngay-hoi-tu-van-tuyen-sinh-2026',
    category: 'academics',
    featured: false,
    categoryLabel: 'TUYỂN SINH 2026',
    date: '15/11/2026',
    title: 'Công bố đề án tuyển sinh 2026 và học bổng tài năng SmartEdu',
    excerpt: 'Cập nhật các phương thức xét tuyển linh hoạt cùng nhiều suất học bổng khuyến khích học tập dành cho tân sinh viên.',
    content: 'Năm học 2026, Đại học Nguyễn Trãi áp dụng đa dạng phương thức xét tuyển gồm học bạ THPT, điểm thi tốt nghiệp THPT và xét tuyển kết hợp, đồng thời trao học bổng lên tới 100% học phí cho thí sinh có thành tích xuất sắc.',
    image: '/images/landing/news-admissions.jpg',
    alt: 'Ngày hội tư vấn tuyển sinh Đại học Nguyễn Trãi',
  },
  {
    id: 'ung-dung-face-ai-khao-thi',
    category: 'research',
    featured: false,
    categoryLabel: 'CÔNG NGHỆ GIÁO DỤC',
    date: '12/11/2026',
    title: 'Triển khai hệ thống điểm danh Face AI + GPS và giám sát khảo thí số',
    excerpt: 'Bước tiến chuyển đổi số giúp minh bạch hóa quy trình điểm danh lớp học, check-in phòng thi và đồng bộ điểm chuyên cần.',
    content: 'Nền tảng SmartEdu tích hợp kiểm chứng sinh trắc học khuôn mặt kết hợp hàng rào địa lý GPS Geofence, giúp giảng viên tiết kiệm thời gian quản lý lớp và đồng bộ tự động điểm chuyên cần vào bảng điểm học phần.',
    image: '/images/landing/academics-lecture.jpg',
    alt: 'Ứng dụng công nghệ Face AI trong giảng đường thông minh',
  },
  {
    id: 'clb-khoi-nghiep-cong-nghe',
    category: 'activities',
    featured: false,
    categoryLabel: 'HOẠT ĐỘNG SINH VIÊN',
    date: '08/11/2026',
    title: 'Sân chơi Hackathon & Khởi nghiệp sinh viên khối ngành CNTT – Kinh tế',
    excerpt: 'Hơn 30 đội thi tranh tài phát triển sản phẩm số ứng dụng AI giải quyết các bài toán quản trị và đời sống.',
    content: 'Cuộc thi Hackathon NTU thu hút đông đảo sinh viên liên ngành cùng cố vấn doanh nghiệp tham gia phản biện, nhiều dự án nổi bật được ươm tạo và hỗ trợ triển khai thực tế.',
    image: '/images/landing/campus-life.jpg',
    alt: 'Sinh viên tham gia hoạt động câu lạc bộ và Hackathon',
  },
  {
    id: 'ky-ket-thuc-tap-nhat-han',
    category: 'cooperation',
    featured: false,
    categoryLabel: 'HỢP TÁC QUỐC TẾ',
    date: '04/11/2026',
    title: 'Mở rộng chương trình thực tập hưởng lương tại doanh nghiệp Nhật Bản & Hàn Quốc',
    excerpt: 'Tăng cường hợp tác đào tạo song song ngoại ngữ và chuyên môn kỹ thuật cho sinh viên năm cuối.',
    content: 'Thỏa thuận hợp tác mới mang đến hơn 120 vị trí thực tập chuyên ngành CNTT, Thiết kế và Quản trị tại các tập đoàn đối tác Nhật Bản và Hàn Quốc.',
    image: '/images/landing/news-conference.jpg',
    alt: 'Lễ ký kết hợp tác doanh nghiệp quốc tế',
  },
];

export default function NewsSection() {
  const [activeNewsTab, setActiveNewsTab] = useState('featured');
  const [selectedArticle, setSelectedArticle] = useState(null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') setSelectedArticle(null);
    };
    if (selectedArticle) {
      document.addEventListener('keydown', handleEsc);
    }
    return () => document.removeEventListener('keydown', handleEsc);
  }, [selectedArticle]);

  const displayedArticles = useMemo(() => {
    if (activeNewsTab === 'featured') {
      return NEWS_ARTICLES.filter((a) => a.featured);
    }
    const matched = NEWS_ARTICLES.filter((a) => a.category === activeNewsTab);
    if (matched.length >= 4) return matched.slice(0, 4);
    const others = NEWS_ARTICLES.filter((a) => a.category !== activeNewsTab).slice(0, 4 - matched.length);
    return [...matched, ...others];
  }, [activeNewsTab]);

  const featuredArticle = displayedArticles[0];
  const secondaryArticles = displayedArticles.slice(1, 4);

  return (
    <section id="news" className="py-12 md:py-20 bg-white overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header with Category Tabs (Mobile trượt ngang 1 dòng gọn gàng) */}
        <ScrollReveal animation="fade-up" delay={50}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between border-b border-slate-200 pb-4 sm:pb-5 mb-6 md:mb-10 gap-3.5 sm:gap-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#1B4498] mb-1.5">
                  <span className="w-2.5 h-0.5 bg-[#1B4498]" aria-hidden="true"></span>
                  <span>NHỊP SỐNG NGUYỄN TRÃI</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Những câu chuyện đang mở ra
                </h2>
              </div>
              <Link
                className="sm:hidden inline-flex items-center min-h-[36px] text-xs font-bold text-[#1B4498] whitespace-nowrap shrink-0"
                to="/tin-tuc"
              >
                Tất cả ↗
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Chuyên mục tin tức"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap text-xs sm:text-sm"
              >
                {NEWS_TABS.map((tab) => {
                  const isActive = activeNewsTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveNewsTab(tab.id)}
                      className={`shrink-0 min-h-[38px] sm:min-h-[40px] px-3.5 py-2 rounded-full sm:rounded-lg transition-all duration-200 cursor-pointer font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-[#1B4498] text-white shadow-sm'
                          : 'bg-slate-100/90 text-slate-600 hover:text-[#1B4498] hover:bg-blue-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <Link
                className="hidden sm:inline-flex items-center min-h-[40px] text-xs font-semibold text-[#1B4498] hover:text-[#15367A] whitespace-nowrap transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
                to="/tin-tuc"
              >
                Tất cả tin tức ↗
              </Link>
            </div>
          </div>
        </ScrollReveal>

        {/* Content Grid: 1 Featured Card (Left) + 3 List Cards (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Main Featured Article */}
          {featuredArticle && (
            <div className="lg:col-span-6">
              <article className="group human-card p-3.5 rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(featuredArticle)}
                  className="block text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                >
                  <div className="overflow-hidden rounded-xl mb-4 bg-slate-100 aspect-video sm:aspect-[16/10]">
                    <img
                      alt={featuredArticle.alt}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      src={featuredArticle.image}
                    />
                  </div>
                  <div className="space-y-2.5 px-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1B4498] text-[11px] font-bold uppercase tracking-wider border border-blue-100">
                        {featuredArticle.categoryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-medium">
                        <Calendar className="w-3.5 h-3.5" />
                        {featuredArticle.date}
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors leading-snug">
                      {featuredArticle.title}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {featuredArticle.excerpt}
                    </p>
                    <span className="inline-flex items-center text-sm font-semibold text-blue-600 pt-1 group-hover:translate-x-1 transition-transform">
                      Đọc bài viết
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </span>
                  </div>
                </button>
              </article>
            </div>
          )}

          {/* Secondary Right List Articles: Mobile kéo trượt ngang snap-x, Tablet/Desktop dạng lưới/danh sách */}
          <div className="lg:col-span-6">
            <div className="flex md:hidden items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tin tức khác
              </span>
              <span className="text-[11px] font-semibold text-[#1B4498]">
                Lướt ngang →
              </span>
            </div>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-1 md:gap-4">
              {secondaryArticles.map((article, idx) => (
                <article
                  key={article.id}
                  className={`w-[78vw] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none rounded-2xl md:rounded-xl border border-slate-200/80 md:border-slate-100 hover:border-blue-200 hover:bg-blue-50/30 transition-all duration-200 bg-white shadow-sm md:shadow-none ${
                    idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(article)}
                    className="w-full h-full text-left flex flex-col md:flex-row gap-3 md:gap-4 p-3 md:p-3.5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                  >
                    <div className="w-full md:w-36 lg:w-44 h-36 md:h-32 rounded-xl md:rounded-lg overflow-hidden shrink-0 bg-slate-100">
                      <img
                        alt={article.alt}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        src={article.image}
                      />
                    </div>
                    <div className="flex flex-col justify-center min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-blue-700">
                          {article.categoryLabel}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-slate-400">• {article.date}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors leading-snug mt-1 line-clamp-2">
                        {article.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                        {article.excerpt}
                      </p>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Article Detail Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={selectedArticle.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedArticle(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col animate-dropdown-in">
            <div className="relative h-44 sm:h-64 bg-slate-100 shrink-0">
              <img
                src={selectedArticle.image}
                alt={selectedArticle.alt}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Đóng bài viết"
                className="absolute top-3 right-3 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/95 hover:bg-white text-slate-700 inline-flex items-center justify-center shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto space-y-3">
              <div className="flex items-center gap-3 text-xs flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1B4498] font-bold uppercase tracking-wider border border-blue-100">
                  {selectedArticle.categoryLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  {selectedArticle.date}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                {selectedArticle.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                {selectedArticle.excerpt}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                {selectedArticle.content}
              </p>
            </div>
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
              <Link
                to="/tin-tuc"
                onClick={() => setSelectedArticle(null)}
                className="inline-flex items-center min-h-[44px] text-xs font-bold text-[#1B4498] hover:underline"
              >
                Xem trang Tin tức &amp; Sự kiện ↗
              </Link>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="min-w-[44px] min-h-[44px] px-4 py-2 rounded-lg bg-[#1B4498] hover:bg-[#15367A] text-white text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
