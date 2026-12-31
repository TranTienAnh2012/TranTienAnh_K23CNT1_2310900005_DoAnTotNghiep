import React, { useState, useEffect } from 'react';
import Notification from '../../../components/common/Notification';
import {
  MessageSquareQuote,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  X,
  RefreshCw,
  Upload,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

const BACKEND_ORIGIN = 'http://localhost:5000';

const PRESET_AVATARS = [
  { label: 'Chân dung Nữ (GV)', url: '/images/landing/avatar-huong.jpg' },
  { label: 'Chân dung Nữ (CB)', url: '/images/landing/avatar-thuy.jpg' },
  { label: 'Chân dung Cựu SV', url: '/images/landing/avatar-thu.jpg' },
  { label: 'Chân dung Nam (GV)', url: '/images/landing/avatar-tuan.jpg' }
];

function resolveAvatarUrl(url) {
  if (!url) return '';
  if (url.startsWith('/uploads/')) return `${BACKEND_ORIGIN}${url}`;
  return url;
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TestimonialsManagement() {
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState({});

  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [formData, setFormData] = useState({
    author_name: '',
    author_title: '',
    author_department: '',
    avatar_url: '/images/landing/avatar-huong.jpg',
    quote_content: '',
    display_order: 1,
    is_active: 1
  });

  const fetchTestimonials = async () => {
    setLoading(true);
    try {
      const res = await adminService.getTestimonials();
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setTestimonials(Array.isArray(payload.data) ? payload.data : []);
      } else {
        setNotice({ type: 'error', text: payload?.message || 'Không thể tải danh sách Góc nhìn NTU.' });
      }
    } catch (err) {
      console.error('Lỗi khi tải danh sách đánh giá:', err);
      setNotice({ type: 'error', text: err?.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTestimonials();
  }, []);

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setAvatarFile(null);
    setAvatarPreview('');
    setFormData({
      author_name: '',
      author_title: '',
      author_department: '',
      avatar_url: '/images/landing/avatar-huong.jpg',
      quote_content: '',
      display_order: testimonials.length + 1,
      is_active: 1
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    setAvatarFile(null);
    setAvatarPreview('');
    setFormData({
      author_name: item.author_name || '',
      author_title: item.author_title || '',
      author_department: item.author_department || '',
      avatar_url: item.avatar_url || '/images/landing/avatar-huong.jpg',
      quote_content: item.quote_content || '',
      display_order: item.display_order ?? 0,
      is_active: item.is_active ? 1 : 0
    });
    setIsModalOpen(true);
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.author_name.trim() || !formData.author_title.trim() || !formData.quote_content.trim()) {
      setNotice({ type: 'error', text: 'Vui lòng nhập đầy đủ họ tên, chức danh và nội dung cảm nhận.' });
      return;
    }

    setSubmitting(true);
    try {
      let body;
      if (avatarFile) {
        body = new FormData();
        body.append('author_name', formData.author_name.trim());
        body.append('author_title', formData.author_title.trim());
        body.append('author_department', formData.author_department.trim());
        body.append('quote_content', formData.quote_content.trim());
        body.append('display_order', String(formData.display_order));
        body.append('is_active', String(formData.is_active ? 1 : 0));
        body.append('avatar', avatarFile);
      } else {
        body = { ...formData };
      }

      if (editingItem) {
        await adminService.updateTestimonial(editingItem.id, body);
        setNotice({ type: 'success', text: 'Cập nhật bài cảm nhận thành công! Dữ liệu đã đồng bộ ra trang chủ.' });
      } else {
        await adminService.createTestimonial(body);
        setNotice({ type: 'success', text: 'Thêm bài cảm nhận mới thành công và đã lưu vào CSDL!' });
      }
      setIsModalOpen(false);
      fetchTestimonials();
    } catch (err) {
      console.error('Lỗi khi lưu đánh giá:', err);
      setNotice({ type: 'error', text: err?.message || 'Đã xảy ra lỗi khi lưu thông tin.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      await adminService.toggleTestimonial(id);
      fetchTestimonials();
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Không thể đổi trạng thái hiển thị.' });
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa đánh giá của "${name}" không?`)) {
      return;
    }
    try {
      await adminService.deleteTestimonial(id);
      setNotice({ type: 'success', text: `Đã xóa bài cảm nhận của "${name}".` });
      fetchTestimonials();
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Không thể xóa đánh giá.' });
    }
  };

  const activePreviewUrl = avatarPreview || resolveAvatarUrl(formData.avatar_url);

  // Cấu hình thẻ hiển thị trên điện thoại (< 768px)
  const mobileTestimonialColumns = [
    {
      header: 'Tác giả',
      mobile: 'title',
      render: (item) => {
        const imgSrc = resolveAvatarUrl(item.avatar_url);
        const isBroken = !imgSrc || failedAvatars[item.id];
        return (
          <span className="flex items-center gap-2.5">
            {isBroken ? (
              <span className="w-9 h-9 rounded-full bg-blue-50 text-[#1B4498] font-bold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                {getInitials(item.author_name)}
              </span>
            ) : (
              <img
                src={imgSrc}
                alt={item.author_name}
                className="w-9 h-9 rounded-full object-cover border border-blue-200 shrink-0"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  setFailedAvatars((prev) => ({ ...prev, [item.id]: true }));
                }}
              />
            )}
            <span className="min-w-0">{item.author_name}</span>
          </span>
        );
      }
    },
    {
      header: 'Chức danh',
      mobile: 'subtitle',
      render: (item) => (
        <>
          {item.author_title}
          {item.author_department ? ` • ${item.author_department}` : ''}
        </>
      )
    },
    {
      header: 'Trạng thái',
      mobile: 'badge',
      render: (item) => (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
            item.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {item.is_active ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
          {item.is_active ? 'Đang hiển thị' : 'Đang ẩn'}
        </span>
      )
    },
    { header: 'Thứ tự', mobile: 'meta', render: (item) => <span className="font-semibold">#{item.display_order}</span> },
    {
      header: 'Trích dẫn',
      mobile: 'meta',
      render: (item) => <span className="line-clamp-4 leading-relaxed">&quot;{item.quote_content}&quot;</span>
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (item) => [
        { label: 'Chỉnh sửa', icon: Pencil, onClick: () => handleOpenEditModal(item), primary: true },
        {
          label: item.is_active ? 'Ẩn khỏi trang chủ' : 'Hiển thị trên trang chủ',
          icon: item.is_active ? EyeOff : Eye,
          onClick: () => handleToggle(item.id)
        },
        { label: 'Xóa bài cảm nhận', icon: Trash2, onClick: () => handleDelete(item.id, item.author_name), tone: 'danger' }
      ]
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80">
        <div>
          <div className="flex items-center gap-2 text-[#1B4498] font-semibold text-sm mb-1">
            <MessageSquareQuote className="w-4 h-4" />
            <span>Marketing &amp; Cảm Nhận Cộng Đồng</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Quản Lý &quot;Góc Nhìn NTU&quot;</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Quản trị các chia sẻ từ Giảng viên, Chuyên viên và Cựu sinh viên hiển thị trực tiếp ra trang chủ Landing Page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchTestimonials}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] md:min-h-0 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-medium transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#1B4498]' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] md:min-h-0 bg-[#1B4498] hover:bg-blue-800 text-white rounded-xl text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm Cảm Nhận Mới
          </button>
        </div>
      </div>

      {notice && (
        <Notification
          type={notice.type}
          message={notice.text}
          onClose={() => setNotice(null)}
        />
      )}

      {/* Danh sách thẻ trên điện thoại */}
      <div className="md:hidden">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#1B4498]" />
            Đang tải dữ liệu đánh giá...
          </div>
        ) : testimonials.length > 0 ? (
          <MobileCardList columns={mobileTestimonialColumns} data={testimonials} keyField="id" />
        ) : (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            Chưa có bài cảm nhận nào. Bấm &quot;Thêm Cảm Nhận Mới&quot; để tạo!
          </div>
        )}
      </div>

      {/* Table */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase font-semibold">
                <th className="py-3.5 px-4 w-16 text-center">Thứ tự</th>
                <th className="py-3.5 px-4">Nhân sự / Tác giả</th>
                <th className="py-3.5 px-4">Chức danh &amp; Đơn vị</th>
                <th className="py-3.5 px-4 max-w-md">Trích dẫn chia sẻ</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#1B4498]" />
                    Đang tải dữ liệu đánh giá...
                  </td>
                </tr>
              ) : testimonials.length > 0 ? (
                testimonials.map((item) => {
                  const imgSrc = resolveAvatarUrl(item.avatar_url);
                  const isBroken = !imgSrc || failedAvatars[item.id];

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 text-center font-bold text-slate-500">
                        <span className="inline-block w-7 h-7 rounded-lg bg-slate-100 leading-7 text-xs">
                          #{item.display_order}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {isBroken ? (
                            <div className="w-11 h-11 rounded-full bg-blue-50 text-[#1B4498] font-bold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                              {getInitials(item.author_name)}
                            </div>
                          ) : (
                            <img
                              src={imgSrc}
                              alt={item.author_name}
                              className="w-11 h-11 rounded-full object-cover border-2 border-blue-200 shadow-sm shrink-0"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                setFailedAvatars((prev) => ({ ...prev, [item.id]: true }));
                              }}
                            />
                          )}
                          <div>
                            <div className="font-bold text-slate-800 text-sm">{item.author_name}</div>
                            <span className="text-xs text-slate-400">ID: #{item.id}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 font-medium">{item.author_title}</div>
                        {item.author_department && (
                          <div className="text-xs text-slate-500">{item.author_department}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-md">
                        <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                          &quot;{item.quote_content}&quot;
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggle(item.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                            item.is_active
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          title="Bấm để bật / tắt hiển thị trên trang chủ"
                        >
                          {item.is_active ? (
                            <>
                              <Eye className="w-3.5 h-3.5 text-emerald-600" />
                              Đang hiển thị
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                              Đang ẩn
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id, item.author_name)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    Chưa có bài cảm nhận nào. Bấm &quot;Thêm Cảm Nhận Mới&quot; để tạo!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm / Chỉnh Sửa */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50 shrink-0">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2 min-w-0">
                <MessageSquareQuote className="w-5 h-5 text-[#1B4498] shrink-0" />
                <span className="truncate">{editingItem ? 'Chỉnh Sửa Cảm Nhận' : 'Thêm Cảm Nhận Mới Cho Góc Nhìn NTU'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Họ và tên tác giả *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.author_name}
                    onChange={(e) => setFormData({ ...formData, author_name: e.target.value })}
                    placeholder="VD: TS. Nguyễn Viết Hương"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Chức danh / Danh vị *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.author_title}
                    onChange={(e) => setFormData({ ...formData, author_title: e.target.value })}
                    placeholder="VD: Phó trưởng Khoa, Cựu SV..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Khoa / Viện / Đơn vị công tác
                  </label>
                  <input
                    type="text"
                    value={formData.author_department}
                    onChange={(e) => setFormData({ ...formData, author_department: e.target.value })}
                    placeholder="VD: Khoa Công nghệ Thông tin & AI"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Thứ tự hiển thị
                  </label>
                  <input
                    type="number"
                    value={formData.display_order}
                    onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-sm"
                  />
                </div>
              </div>

              {/* Ảnh đại diện */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase">
                  Ảnh đại diện (Tải lên từ máy hoặc nhập URL / chọn ảnh mẫu)
                </label>
                <div className="flex gap-3 items-center flex-wrap">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1B4498] border border-blue-200 text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{avatarFile ? avatarFile.name : 'Tải ảnh từ máy'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={formData.avatar_url}
                    onChange={(e) => {
                      setAvatarFile(null);
                      setAvatarPreview('');
                      setFormData({ ...formData, avatar_url: e.target.value });
                    }}
                    placeholder="/images/landing/avatar-huong.jpg hoặc https://..."
                    className="flex-1 min-w-0 w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-xs"
                  />
                  {activePreviewUrl && (
                    <img
                      src={activePreviewUrl}
                      alt="Avatar preview"
                      className="w-10 h-10 rounded-full object-cover border-2 border-blue-300 shrink-0"
                    />
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] text-slate-400">Chọn nhanh:</span>
                  {PRESET_AVATARS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => {
                        setAvatarFile(null);
                        setAvatarPreview('');
                        setFormData({ ...formData, avatar_url: p.url });
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        formData.avatar_url === p.url && !avatarFile
                          ? 'bg-blue-50 border-blue-300 text-[#1B4498]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Nội dung chia sẻ / Cảm nhận *
                </label>
                <textarea
                  rows="6"
                  required
                  value={formData.quote_content}
                  onChange={(e) => setFormData({ ...formData, quote_content: e.target.value })}
                  placeholder="Nhập cảm nhận của giảng viên/sinh viên về Đại học Nguyễn Trãi (nhấn Enter để tách đoạn văn)..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base sm:text-sm leading-relaxed"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Mẹo: Nhấn Enter để chia đoạn rõ ràng. Trên trang chủ hệ thống sẽ tự động căn đều hai bên, thụt đầu dòng và bật thanh cuộn + chế độ &quot;Đọc toàn văn&quot; cho bài dài.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="is_active_toggle"
                  checked={Boolean(formData.is_active)}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                  className="w-4 h-4 text-[#1B4498] rounded border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="is_active_toggle" className="text-sm font-medium text-slate-700 cursor-pointer">
                  Kích hoạt hiển thị công khai trên mục Góc nhìn NTU ở trang chủ
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#1B4498] hover:bg-blue-800 text-white rounded-xl text-sm font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : editingItem ? 'Lưu Thay Đổi' : 'Thêm Mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
