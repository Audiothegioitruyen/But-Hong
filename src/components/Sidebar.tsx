import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  FileText,
  Cloud,
  Download,
  Sparkles,
  LogOut,
  LogIn,
  Rocket,
  Save,
  Palette,
  Search,
  Clock,
  Library,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  HelpCircle,
  X
} from 'lucide-react';
import { Story, Chapter } from '../types/story';
import { User } from 'firebase/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  stories: Story[];
  chaptersMap: Record<string, Chapter[]>;
  activeStoryId: string;
  chapters: Chapter[];
  activeChapterId: string;
  user: User | null;
  isSaving: boolean;
  onSaveStory: () => void;
  onSelectStory: (storyId: string) => void;
  onCreateStory: () => void;
  onRequestDeleteStory: (storyId: string, title: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onCreateChapter: () => void;
  onRequestDeleteChapter: (chapterId: string, title: string) => void;
  onOpenFirebaseModal: () => void;
  onOpenThemeModal: () => void;
  onOpenUserGuide: () => void;
  onOpenDeployGuide: () => void;
  onOpenExportModal: () => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  stories,
  chaptersMap,
  activeStoryId,
  chapters,
  activeChapterId,
  user,
  isSaving,
  onSaveStory,
  onSelectStory,
  onCreateStory,
  onRequestDeleteStory,
  onSelectChapter,
  onCreateChapter,
  onRequestDeleteChapter,
  onOpenFirebaseModal,
  onOpenThemeModal,
  onOpenUserGuide,
  onOpenDeployGuide,
  onOpenExportModal,
  onLogout,
  onCloseMobile
}) => {
  const [isLibraryExpanded, setIsLibraryExpanded] = useState(true);
  const [storySearch, setStorySearch] = useState('');

  const currentStory = stories.find((s) => s.id === activeStoryId) || stories[0];
  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
  const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);

  // Sắp xếp tủ truyện theo thời gian cập nhật mới nhất để dễ tìm lại truyện hôm qua
  const sortedStories = [...stories]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .filter((s) => {
      if (!storySearch.trim()) return true;
      const q = storySearch.toLowerCase();
      return s.title.toLowerCase().includes(q) || (s.genre || '').toLowerCase().includes(q);
    });

  const formatShortDate = (ts?: number) => {
    if (!ts) return '';
    const d = new Date(ts);
    const today = new Date();
    if (d.toDateString() === today.toDateString()) {
      return `Hôm nay ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
    }
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  return (
    <aside className="w-full h-full bg-white border-r border-accent-100 flex flex-col select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50/70 to-accent-100/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-accent-600 text-white flex items-center justify-center shadow-md shadow-accent-500/20 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-stone-900 tracking-tight truncate">
                Bút Sáng Tác AI
              </h1>
              <p className="text-[11px] text-accent-700 font-medium truncate">Trợ Lý Viết Tiểu Thuyết</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenUserGuide}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-accent-700 bg-white hover:bg-accent-100/80 border border-accent-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Hướng dẫn chi tiết sử dụng phần mềm"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hướng dẫn</span>
            </button>

            <button
              type="button"
              onClick={onOpenThemeModal}
              className="p-1.5 text-accent-700 bg-white hover:bg-accent-100/80 border border-accent-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Đổi màu giao diện theo sở thích"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenDeployGuide}
              className="p-1.5 text-accent-600 hover:text-accent-800 hover:bg-accent-100/80 rounded-lg transition-colors cursor-pointer"
              title="Hướng dẫn chia sẻ & Deploy"
            >
              <Rocket className="w-4 h-4" />
            </button>

            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden p-1.5 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                title="Đóng menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Trạng thái tài khoản Google riêng của người dùng */}
        <div className="mt-3 flex items-center justify-between p-2 rounded-xl bg-white border border-accent-100 text-xs shadow-xs">
          <div className="flex items-center gap-2 truncate min-w-0">
            {user ? (
              <>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Avatar'}
                    className="w-6 h-6 rounded-full border border-accent-200 object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-accent-600 text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="truncate">
                  <p className="font-semibold text-stone-800 truncate">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                    <Cloud className="w-3 h-3 shrink-0" />
                    <span className="truncate">Đã đồng bộ Google</span>
                  </p>
                </div>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="truncate">
                  <p className="font-semibold text-stone-800">Chưa đăng nhập</p>
                  <p className="text-[10px] text-amber-700">Đăng nhập Google để lưu</p>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenFirebaseModal}
            className="text-[11px] font-semibold text-accent-600 hover:text-accent-800 hover:underline px-1.5 py-0.5 rounded cursor-pointer shrink-0"
          >
            {user ? 'Tài khoản' : 'Đăng nhập'}
          </button>
        </div>
      </div>

      {/* Khu vực Lưu truyện & Tủ truyện của bạn */}
      <div className="p-3 border-b border-accent-100 bg-accent-50/30 space-y-2.5">
        {/* Hai nút chính: Lưu truyện này + Truyện mới */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isSaving || !currentStory}
            onClick={onSaveStory}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-xs shadow-accent-500/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Lưu toàn bộ nội dung và bối cảnh truyện đang mở"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Đang lưu...' : 'Lưu truyện này'}</span>
          </button>

          <button
            type="button"
            onClick={onCreateStory}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-bold text-accent-700 bg-white hover:bg-accent-50 border border-accent-300 active:scale-95 rounded-xl transition-all cursor-pointer shadow-2xs"
            title="Lưu truyện hiện tại và tạo một bộ truyện mới khác"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Truyện mới</span>
          </button>
        </div>

        {/* Tiêu đề Tủ truyện đã lưu */}
        <div>
          <button
            type="button"
            onClick={() => setIsLibraryExpanded(!isLibraryExpanded)}
            className="w-full flex items-center justify-between py-1 px-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 hover:text-accent-700 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Library className="w-3.5 h-3.5 text-accent-600" />
              <span>Tủ truyện đã lưu ({stories.length})</span>
            </span>
            {isLibraryExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {!isLibraryExpanded && currentStory && (
            <div
              onClick={() => setIsLibraryExpanded(true)}
              className="mt-1 p-2 bg-white border border-accent-200 rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-accent-600 shrink-0" />
              <span className="text-xs font-bold text-stone-900 truncate">{currentStory.title}</span>
            </div>
          )}

          {isLibraryExpanded && (
            <div className="mt-1.5 space-y-1.5">
              {stories.length > 3 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storySearch}
                    onChange={(e) => setStorySearch(e.target.value)}
                    placeholder="Tìm tên truyện đã lưu..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                  />
                </div>
              )}

              <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                {sortedStories.map((s) => {
                  const isCurrent = s.id === activeStoryId;
                  const chapCount = (chaptersMap[s.id] || []).length;
                  return (
                    <div
                      key={s.id}
                      onClick={() => onSelectStory(s.id)}
                      className={`group flex items-center justify-between p-2 rounded-xl text-xs transition-all cursor-pointer border ${
                        isCurrent
                          ? 'bg-white border-accent-400 text-accent-950 shadow-xs ring-1 ring-accent-200'
                          : 'bg-white/70 hover:bg-white border-stone-200/80 hover:border-accent-200 text-stone-700'
                      }`}
                    >
                      <div className="flex items-start gap-2 truncate flex-1 min-w-0 mr-1">
                        {isCurrent ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-accent-600 shrink-0 mt-0.5" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-stone-400 group-hover:text-accent-500 shrink-0 mt-0.5" />
                        )}
                        <div className="truncate flex-1">
                          <p className={`truncate leading-snug ${isCurrent ? 'font-bold text-stone-900' : 'font-semibold'}`}>
                            {s.title || 'Truyện chưa đặt tên'}
                          </p>
                          <p className="text-[10px] text-stone-500 flex items-center gap-1.5 mt-0.5 truncate">
                            <span>{chapCount} chương</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 truncate">
                              <Clock className="w-2.5 h-2.5" />
                              {formatShortDate(s.updatedAt)}
                            </span>
                          </p>
                        </div>
                      </div>

                      {stories.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestDeleteStory(s.id, s.title);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-stone-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-all cursor-pointer shrink-0"
                          title="Xóa truyện này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {sortedStories.length === 0 && (
                  <p className="text-[11px] text-stone-400 text-center py-2">
                    {stories.length === 0
                      ? 'Chưa có truyện nào. Bấm "Truyện mới" để bắt đầu!'
                      : 'Không tìm thấy truyện phù hợp.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Danh sách các Chương (Chapters List) */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="p-3 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-stone-800 uppercase tracking-wide">
              Các Chương
            </span>
            <span className="text-[10px] px-1.5 py-0.5 bg-accent-100 text-accent-700 font-semibold rounded-full">
              {sortedChapters.length}
            </span>
          </div>

          <button
            type="button"
            disabled={!currentStory}
            onClick={onCreateChapter}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-lg shadow-xs shadow-accent-500/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm chương</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5">
          {sortedChapters.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-stone-500">
              <FileText className="w-8 h-8 text-accent-300 mx-auto mb-2" />
              Chưa có chương nào. Hãy bấm "Thêm chương" để bắt đầu sáng tác!
            </div>
          ) : (
            sortedChapters.map((chap, idx) => {
              const isActive = chap.id === activeChapterId;
              return (
                <div
                  key={chap.id}
                  onClick={() => onSelectChapter(chap.id)}
                  className={`group flex items-center justify-between p-2.5 rounded-xl text-xs transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-accent-50/90 border-accent-300 text-accent-950 font-medium shadow-xs'
                      : 'bg-white hover:bg-stone-50 border-stone-100 text-stone-700 hover:border-accent-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate flex-1 min-w-0 mr-2">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        isActive
                          ? 'bg-accent-600 text-white'
                          : 'bg-stone-100 text-stone-600 group-hover:bg-accent-100 group-hover:text-accent-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="truncate flex-1">
                      <p className="truncate font-semibold text-stone-900 leading-snug">
                        {chap.title || `Chương ${idx + 1}`}
                      </p>
                      <p className="text-[10px] text-stone-400 mt-0.5">
                        {chap.wordCount || 0} từ
                      </p>
                    </div>
                  </div>

                  {sortedChapters.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestDeleteChapter(chap.id, chap.title);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-stone-400 hover:text-amber-600 hover:bg-amber-100/60 rounded-md transition-all cursor-pointer"
                      title="Xóa chương này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-3 border-t border-accent-100 bg-stone-50/50 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-stone-500 px-1">
          <span>Tổng số từ tác phẩm:</span>
          <span className="font-bold text-accent-900">{totalWords.toLocaleString()} từ</span>
        </div>

        <PWAInstallButton variant="banner" />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!currentStory}
            onClick={onOpenExportModal}
            className="flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-accent-700 bg-accent-100/70 hover:bg-accent-200/70 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất file</span>
          </button>

          <button
            type="button"
            onClick={onOpenThemeModal}
            className="flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-accent-600" />
            <span>Đổi màu</span>
          </button>
        </div>

        {user && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất ({user.email})</span>
          </button>
        )}
      </div>
    </aside>
  );
};
