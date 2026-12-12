import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  Sparkles,
  RefreshCw,
  Sliders,
  Check,
  X,
  FileText,
  Clock,
  BookOpen,
  PanelRightClose,
  PanelRightOpen,
  Wand2,
  Lightbulb,
  Maximize2,
  Minimize2,
  Copy,
  ChevronDown,
  Menu
} from 'lucide-react';
import { Story, Chapter, AIActionOptions } from '../types/story';
import { requestAIGeneration } from '../services/aiService';
import { PWAInstallButton } from './PWAInstallButton';

interface EditorProps {
  story: Story;
  chapter: Chapter;
  isContextPanelOpen: boolean;
  onToggleContextPanel: () => void;
  onOpenMobileSidebar?: () => void;
  onUpdateChapter: (updatedChapter: Chapter) => void;
  onSaveManual: () => void;
  isSaving: boolean;
  lastSavedAt: number | null;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
  surfaceMode?: 'light' | 'warm' | 'dark';
}

export const Editor: React.FC<EditorProps> = ({
  story,
  chapter,
  isContextPanelOpen,
  onToggleContextPanel,
  onOpenMobileSidebar,
  onUpdateChapter,
  onSaveManual,
  isSaving,
  lastSavedAt,
  onNotify,
  surfaceMode = 'light'
}) => {
  const [content, setContent] = useState(chapter.content);
  const [title, setTitle] = useState(chapter.title);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [customInstruction, setCustomInstruction] = useState('');
  const [generationLength, setGenerationLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [aiPreview, setAiPreview] = useState<{ action: string; text: string; originalSelected?: string } | null>(null);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [showAdvancedAi, setShowAdvancedAi] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Đồng bộ khi đổi chapter hoặc đổi truyện
  useEffect(() => {
    setContent(chapter.content);
    setTitle(chapter.title);
    setAiPreview(null);
    setSelectedText('');
  }, [chapter.id, story.id]);

  // Đếm số từ và thời gian đọc ước lượng
  const countWords = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  };

  const wordCount = countWords(content);
  const charCount = content.length;
  const estimatedReadingMinutes = Math.max(1, Math.ceil(wordCount / 220));

  // Cập nhật nội dung lên cha
  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    onUpdateChapter({
      ...chapter,
      content: newContent,
      wordCount: countWords(newContent),
      updatedAt: Date.now()
    });
  };

  // Cập nhật tiêu đề chương
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    onUpdateChapter({
      ...chapter,
      title: newTitle,
      updatedAt: Date.now()
    });
  };

  // Bắt vùng chọn văn bản để kích hoạt "Viết lại đoạn này"
  const handleSelectText = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end) {
        const text = textareaRef.current.value.substring(start, end);
        setSelectedText(text.trim());
      } else {
        setSelectedText('');
      }
    }
  };

  // Gọi AI sinh văn bản
  const handleTriggerAI = async (action: AIActionOptions['action']) => {
    if (!title.trim()) {
      onNotify('Vui lòng đặt tên chương trước khi gọi AI!', 'warning');
      return;
    }

    if (action === 'rewrite' && !selectedText && !content.trim()) {
      onNotify('Vui lòng bôi đen đoạn văn cần viết lại hoặc nhập nội dung trước!', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      const generated = await requestAIGeneration(
        story,
        content,
        {
          action,
          selectedText: selectedText || undefined,
          customInstruction: customInstruction.trim() || undefined,
          length: generationLength
        }
      );

      setAiPreview({
        action,
        text: generated,
        originalSelected: selectedText || undefined
      });
      onNotify('AI đã sáng tác xong! Bạn có thể xem trước và chèn vào truyện.', 'success');
    } catch (err: any) {
      // Theo yêu cầu: Lỗi hiển thị màu vàng (amber), không dùng đỏ
      onNotify(err.message || 'Không thể kết nối dịch vụ AI. Vui lòng kiểm tra lại!', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Chấp nhận văn bản AI sinh ra
  const handleAcceptAI = () => {
    if (!aiPreview) return;

    if (aiPreview.action === 'rewrite' && aiPreview.originalSelected && textareaRef.current) {
      // Thay thế đoạn bôi đen
      const newContent = content.replace(aiPreview.originalSelected, aiPreview.text);
      handleContentChange(newContent);
    } else if (aiPreview.action === 'brainstorm') {
      // Chèn ghi chú ý tưởng xuống cuối
      const newContent = content + '\n\n/* --- Ý TƯỞNG CỐT TRUYỆN MỚI TỪ AI --- */\n' + aiPreview.text;
      handleContentChange(newContent);
    } else {
      // Nối tiếp liền mạch
      const separator = content.endsWith('\n\n') ? '' : content.endsWith('\n') ? '\n' : '\n\n';
      const newContent = content ? content + separator + aiPreview.text : aiPreview.text;
      handleContentChange(newContent);
    }

    setAiPreview(null);
    setSelectedText('');
    setCustomInstruction('');
    onNotify('Đã áp dụng văn bản AI vào chương!', 'success');
  };

  // Từ chối văn bản AI
  const handleDiscardAI = () => {
    setAiPreview(null);
    onNotify('Đã hủy bỏ đoạn nháp của AI.', 'warning');
  };

  // Phím tắt bàn phím Ctrl+S / Cmd+S để lưu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        onSaveManual();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSaveManual]);

  return (
    <div className={`flex-1 flex flex-col h-full min-w-0 bg-stone-50/60 relative ${isFocusMode ? 'z-40' : ''}`}>
      {/* Top Header Bar */}
      <header className="px-3 sm:px-6 py-3 sm:py-3.5 bg-white border-b border-accent-100 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              className="lg:hidden p-2 -ml-1 text-stone-600 hover:text-accent-700 hover:bg-accent-50 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Mở tủ truyện & danh sách chương"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Tiêu đề chương & Tên truyện */}
          <div className="flex-1 min-w-0 max-w-2xl">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-accent-700 uppercase tracking-wider mb-0.5 truncate">
              <span className="truncate">{story.title || 'Tác phẩm chưa đặt tên'}</span>
              <span className="shrink-0">•</span>
              <span className="shrink-0">Hồi {chapter.order}</span>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Nhập tiêu đề chương..."
              className="w-full text-sm sm:text-base font-bold text-stone-900 border-b border-transparent hover:border-accent-200 focus:border-accent-500 focus:outline-hidden py-0.5 bg-transparent transition-all"
            />
          </div>
        </div>

        {/* Thanh công cụ trạng thái & Nút Lưu */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Thống kê số từ */}
          <div className="hidden sm:flex items-center gap-3 text-xs text-stone-500 border-r border-stone-200 pr-3">
            <span className="flex items-center gap-1 font-medium">
              <FileText className="w-3.5 h-3.5 text-accent-500" />
              <strong>{wordCount.toLocaleString()}</strong> từ
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              ~{estimatedReadingMinutes} phút đọc
            </span>
          </div>

          {/* Trạng thái Auto-save */}
          <div className="text-[11px] text-stone-500 hidden md:block">
            {isSaving ? (
              <span className="inline-flex items-center gap-1 text-accent-600 font-semibold animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin" /> Đang lưu...
              </span>
            ) : lastSavedAt ? (
              <span className="text-stone-400">
                Đã lưu {new Date(lastSavedAt).toLocaleTimeString('vi-VN')}
              </span>
            ) : (
              <span className="text-stone-400">Tự động lưu mỗi 30s</span>
            )}
          </div>

          {/* Nút Lưu thủ công */}
          <button
            type="button"
            onClick={onSaveManual}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-xs shadow-accent-500/20 transition-all cursor-pointer disabled:opacity-50"
            title="Lưu truyện vào Firestore / Bộ nhớ (Ctrl + S)"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="sm:hidden">Lưu</span>
            <span className="hidden sm:inline">Lưu truyện</span>
          </button>

          {/* Nút Cài đặt app lên điện thoại (ẩn khi đã cài) */}
          <PWAInstallButton variant="compact" />

          {/* Nút Focus mode */}
          <button
            type="button"
            onClick={() => setIsFocusMode(!isFocusMode)}
            className="hidden sm:inline-flex p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            title={isFocusMode ? 'Thoát toàn màn hình' : 'Chế độ tập trung (Focus)'}
          >
            {isFocusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Nút Bật/Tắt Story Context Bible bên phải */}
          <button
            type="button"
            onClick={onToggleContextPanel}
            className={`p-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold ${
              isContextPanelOpen
                ? 'bg-accent-100 text-accent-800'
                : 'bg-stone-100 text-stone-600 hover:bg-accent-50 hover:text-accent-600'
            }`}
            title="Đóng / Mở Bách khoa toàn thư bối cảnh"
          >
            {isContextPanelOpen ? (
              <PanelRightClose className="w-4 h-4 text-accent-600" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
            <span className="hidden lg:inline">Story Bible</span>
          </button>
        </div>
      </header>

      {/* AI Action Control Toolbar */}
      <div className="bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-2.5 border-b border-accent-100 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center flex-wrap gap-2">
          {/* Nút VIẾT TIẾP (Primary Action) */}
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => handleTriggerAI('continue')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-md shadow-accent-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            <span>Viết tiếp cốt truyện</span>
          </button>

          {/* Nút VIẾT LẠI ĐOẠN NÀY */}
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => handleTriggerAI('rewrite')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer disabled:opacity-50 ${
              selectedText
                ? 'bg-accent-50 border-accent-300 text-accent-800 shadow-xs'
                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50 hover:border-accent-200'
            }`}
            title={selectedText ? 'Viết lại đoạn đang bôi đen' : 'Bôi đen đoạn văn để viết lại'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : 'text-accent-600'}`} />
            <span>Viết lại đoạn này {selectedText ? `(${selectedText.split(' ').length} từ)` : ''}</span>
          </button>

          {/* Nút MỞ RỘNG CẢM XÚC / CHI TIẾT */}
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => handleTriggerAI('expand')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 hover:border-accent-200 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent-500" />
            <span>Thêm chi tiết & cảm xúc</span>
          </button>

          {/* Nút GỢI Ý CỐT TRUYỆN */}
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => handleTriggerAI('brainstorm')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 hover:border-accent-200 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Gợi ý hướng đi tiếp</span>
          </button>
        </div>

        {/* Thiết lập độ dài & hướng dẫn nâng cao */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-stone-100 p-0.5 rounded-lg text-[11px] font-medium text-stone-600">
            <button
              type="button"
              onClick={() => setGenerationLength('short')}
              className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                generationLength === 'short' ? 'bg-white text-accent-700 font-bold shadow-xs' : ''
              }`}
            >
              Ngắn
            </button>
            <button
              type="button"
              onClick={() => setGenerationLength('medium')}
              className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                generationLength === 'medium' ? 'bg-white text-accent-700 font-bold shadow-xs' : ''
              }`}
            >
              Vừa
            </button>
            <button
              type="button"
              onClick={() => setGenerationLength('long')}
              className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                generationLength === 'long' ? 'bg-white text-accent-700 font-bold shadow-xs' : ''
              }`}
            >
              Dài
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedAi(!showAdvancedAi)}
            className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-colors cursor-pointer ${
              showAdvancedAi || customInstruction
                ? 'bg-accent-100 border-accent-300 text-accent-800'
                : 'bg-white border-stone-200 text-stone-500 hover:text-stone-700'
            }`}
            title="Thêm lời nhắc định hướng riêng cho AI"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Ý đồ phân đoạn</span>
          </button>
        </div>
      </div>

      {/* Ô nhập chỉ đạo riêng cho phân đoạn tiếp theo */}
      {showAdvancedAi && (
        <div className="px-6 py-2 bg-accent-50/70 border-b border-accent-200 flex items-center gap-3 animate-in fade-in duration-150">
          <span className="text-xs font-semibold text-accent-900 shrink-0">
            Định hướng phân đoạn:
          </span>
          <input
            type="text"
            value={customInstruction}
            onChange={(e) => setCustomInstruction(e.target.value)}
            placeholder="VD: Nhân vật chính phát hiện manh mối quan trọng; tăng nhịp độ kịch tính..."
            className="flex-1 text-xs px-3 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
          />
          {customInstruction && (
            <button
              type="button"
              onClick={() => setCustomInstruction('')}
              className="text-xs text-stone-400 hover:text-stone-600"
            >
              Xóa
            </button>
          )}
        </div>
      )}

      {/* Banner AI Đang Sáng Tác */}
      {isGenerating && (
        <div className="px-6 py-2.5 bg-accent-600 text-white text-xs font-medium flex items-center justify-between shadow-sm animate-pulse">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>AI đang đọc Story Bible, đối chiếu ma trận xưng hô và sáng tạo đoạn văn...</span>
          </div>
          <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">
            Kỷ luật chống lặp từ & xưng hô
          </span>
        </div>
      )}

      {/* Khung Soạn Thảo Chính (Main Writing Canvas) */}
      <div
        className={`flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 flex justify-center transition-colors ${
          surfaceMode === 'dark'
            ? 'bg-stone-900'
            : surfaceMode === 'warm'
            ? 'bg-amber-50/40'
            : 'bg-stone-50/60'
        }`}
      >
        <div
          className={`w-full max-w-4xl rounded-2xl shadow-sm border p-4 sm:p-10 min-h-full flex flex-col focus-within:border-accent-300 focus-within:ring-4 focus-within:ring-accent-100 transition-all ${
            surfaceMode === 'dark'
              ? 'bg-stone-800 border-stone-700'
              : surfaceMode === 'warm'
              ? 'bg-[#fbf7ee] border-amber-200/70'
              : 'bg-white border-stone-200/80'
          }`}
        >
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            onSelect={handleSelectText}
            placeholder="Bắt đầu viết chương này hoặc bấm 'Viết tiếp cốt truyện' để AI gợi ý đoạn mở đầu..."
            className={`w-full flex-1 min-h-[500px] resize-none border-none outline-hidden font-novel text-base sm:text-lg leading-[1.8] bg-transparent focus:outline-hidden ${
              surfaceMode === 'dark'
                ? 'text-stone-100 placeholder:text-stone-500'
                : 'text-stone-800 placeholder:text-stone-300'
            }`}
            spellCheck={false}
          />
        </div>
      </div>

      {/* AI Preview Modal / Floating Drawer (Xem trước và Duyệt đoạn AI viết) */}
      {aiPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-900">
                    Bản thảo do AI sinh ra ({aiPreview.action.toUpperCase()})
                  </h3>
                  <p className="text-[11px] text-accent-700">
                    Đã kiểm tra đối chiếu Story Bible: Xưng hô chuẩn & Chống lặp từ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDiscardAI}
                className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Preview */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {aiPreview.originalSelected && (
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-600">
                  <span className="font-bold text-stone-700 block mb-1">Đoạn văn gốc:</span>
                  <p className="italic line-through opacity-80">{aiPreview.originalSelected}</p>
                </div>
              )}

              <div className="p-4 bg-accent-50/40 border border-accent-200 rounded-xl">
                <span className="text-xs font-bold text-accent-900 block mb-2">
                  Đoạn văn hoàn thiện:
                </span>
                <div className="font-novel text-base leading-relaxed text-stone-900 whitespace-pre-wrap">
                  {aiPreview.text}
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="p-4 border-t border-accent-100 bg-stone-50 flex items-center justify-between">
              <div className="text-xs text-stone-500">
                Độ dài: <strong>{countWords(aiPreview.text)}</strong> từ
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDiscardAI}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 bg-stone-200 hover:bg-stone-300 rounded-xl transition-colors cursor-pointer"
                >
                  Bỏ qua
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAI}
                  className="px-5 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-md shadow-accent-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Chèn vào truyện</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
