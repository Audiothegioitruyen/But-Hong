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
  Menu,
  Square,
  Loader2
} from 'lucide-react';
import { Story, Chapter, AIActionOptions } from '../types/story';
import {
  requestAIGeneration,
  requestChapterTitleSuggestion,
  isDefaultChapterTitle,
  extractAutoChapterTitleAndBody,
  AIProgressEvent
} from '../services/aiService';
import { PWAInstallButton } from './PWAInstallButton';

interface EditorProps {
  story: Story;
  chapter: Chapter;
  chapters: Chapter[];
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
  chapters,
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
  const [streamStatus, setStreamStatus] = useState('');
  const [streamWordCount, setStreamWordCount] = useState(0);
  const [selectedText, setSelectedText] = useState('');
  const [customInstruction, setCustomInstruction] = useState('');
  const [generationLength, setGenerationLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [aiPreview, setAiPreview] = useState<{
    action: string;
    text: string;
    originalSelected?: string;
    suggestedTitle?: string | null;
  } | null>(null);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [showAdvancedAi, setShowAdvancedAi] = useState(false);
  const [isAutoNamingTitle, setIsAutoNamingTitle] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewBodyRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const titleAbortRef = useRef<AbortController | null>(null);
  const autoNamedChaptersRef = useRef<Set<string>>(new Set());

  // Đồng bộ khi đổi chapter hoặc đổi truyện
  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    titleAbortRef.current?.abort();
    titleAbortRef.current = null;
    setIsGenerating(false);
    setIsAutoNamingTitle(false);
    setStreamStatus('');
    setStreamWordCount(0);
    setContent(chapter.content);
    setTitle(chapter.title);
    setAiPreview(null);
    setSelectedText('');
  }, [chapter.id, story.id]);

  // Tự cuộn khung xem trước khi AI đang viết trực tiếp
  useEffect(() => {
    if (isGenerating && previewBodyRef.current) {
      previewBodyRef.current.scrollTop = previewBodyRef.current.scrollHeight;
    }
  }, [aiPreview?.text, isGenerating]);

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
    titleAbortRef.current?.abort();
    titleAbortRef.current = null;
    setIsAutoNamingTitle(false);
    setTitle(newTitle);
    onUpdateChapter({
      ...chapter,
      title: newTitle,
      content,
      wordCount: countWords(content),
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

  // Dừng quá trình AI đang viết
  const handleStopAI = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStreamStatus('Đã dừng theo yêu cầu.');
    onNotify('Đã dừng quá trình tạo văn bản.', 'warning');
  };

  // Tự động đặt tiêu đề chương khi tác giả tự gõ (>= 40 từ) mà chương vẫn chưa có tên riêng
  useEffect(() => {
    if (isGenerating || isAutoNamingTitle || aiPreview) return;
    if (!isDefaultChapterTitle(title, chapter.order)) return;
    if (autoNamedChaptersRef.current.has(chapter.id)) return;
    if (countWords(content) < 40) return;

    const timer = setTimeout(() => {
      if (isGenerating || isAutoNamingTitle) return;
      if (!isDefaultChapterTitle(title, chapter.order)) return;
      autoNamedChaptersRef.current.add(chapter.id);
      void handleAutoNameChapter(
        {
          ...chapter,
          title,
          content,
          wordCount: countWords(content),
          updatedAt: Date.now()
        },
        true
      );
    }, 2500);

    return () => clearTimeout(timer);
  }, [content, title, chapter.id, chapter.order, isGenerating, isAutoNamingTitle, aiPreview]);

  // AI tự đặt tên chương dựa theo nội dung & mạch truyện từ Chương 1
  const handleAutoNameChapter = async (targetChapter?: Chapter, silent = false) => {
    titleAbortRef.current?.abort();
    const controller = new AbortController();
    titleAbortRef.current = controller;

    const chapSnapshot: Chapter = targetChapter || {
      ...chapter,
      title,
      content,
      wordCount: countWords(content),
      updatedAt: Date.now()
    };

    setIsAutoNamingTitle(true);
    try {
      const mergedChapters = chapters.map((c) =>
        c.id === chapSnapshot.id ? chapSnapshot : c
      );
      const suggestedTitle = await requestChapterTitleSuggestion(
        story,
        chapSnapshot,
        mergedChapters,
        undefined,
        controller.signal
      );
      autoNamedChaptersRef.current.add(chapSnapshot.id);
      setTitle(suggestedTitle);
      onUpdateChapter({
        ...chapSnapshot,
        title: suggestedTitle,
        updatedAt: Date.now()
      });
      onNotify(`Đã tự đặt tên: "${suggestedTitle}"`, 'success');
    } catch (err: unknown) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : 'Chưa thể tự đặt tên chương.';
        if (!msg.includes('Đã dừng')) {
          onNotify(msg, 'warning');
        }
      }
    } finally {
      if (titleAbortRef.current === controller) {
        titleAbortRef.current = null;
      }
      setIsAutoNamingTitle(false);
    }
  };

  // Gọi AI sinh văn bản theo luồng trực tiếp (streaming)
  const handleTriggerAI = async (action: AIActionOptions['action']) => {
    if (action === 'rewrite' && !selectedText && !content.trim()) {
      onNotify('Vui lòng bôi đen đoạn văn cần viết lại hoặc nhập nội dung trước!', 'warning');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const needsAutoTitle =
      action === 'continue' && isDefaultChapterTitle(title, chapter.order);
    const existingChapterTitles = chapters
      .filter((c) => c.id !== chapter.id && c.title?.trim())
      .sort((a, b) => a.order - b.order)
      .map((c) => c.title);

    setIsGenerating(true);
    setStreamStatus('Đang kết nối tới trợ lý AI...');
    setStreamWordCount(0);
    setAiPreview({
      action,
      text: '',
      originalSelected: selectedText || undefined,
      suggestedTitle: null
    });

    let latestPartial = '';
    const chapForPrompt: Chapter = {
      ...chapter,
      title: title.trim() || `Chương ${chapter.order}`,
      content,
      wordCount: countWords(content)
    };
    const chaptersWithCurrent = chapters.map((c) =>
      c.id === chapForPrompt.id ? chapForPrompt : c
    );

    try {
      const rawGenerated = await requestAIGeneration(
        story,
        content,
        {
          action,
          selectedText: selectedText || undefined,
          customInstruction: customInstruction.trim() || undefined,
          length: generationLength,
          needsAutoTitle,
          existingChapterTitles
        },
        (progress: AIProgressEvent) => {
          setStreamStatus(progress.status);
          if (progress.partialText) {
            if (needsAutoTitle) {
              const parsed = extractAutoChapterTitleAndBody(progress.partialText, chapter.order);
              setStreamWordCount(countWords(parsed.body));
              if (!parsed.isPendingHeader || parsed.suggestedTitle) {
                latestPartial = parsed.body;
                setAiPreview({
                  action,
                  text: parsed.body,
                  originalSelected: selectedText || undefined,
                  suggestedTitle: parsed.suggestedTitle
                });
              }
            } else {
              latestPartial = progress.partialText;
              setStreamWordCount(progress.wordCount);
              setAiPreview({
                action,
                text: progress.partialText,
                originalSelected: selectedText || undefined
              });
            }
          }
        },
        controller.signal,
        chaptersWithCurrent,
        chapForPrompt
      );

      const finalParsed = needsAutoTitle
        ? extractAutoChapterTitleAndBody(rawGenerated, chapter.order)
        : { suggestedTitle: null, body: rawGenerated, isPendingHeader: false };

      const finalBody = finalParsed.body || rawGenerated;

      setAiPreview({
        action,
        text: finalBody,
        originalSelected: selectedText || undefined,
        suggestedTitle: finalParsed.suggestedTitle
      });
      setStreamStatus('Hoàn tất sáng tác!');
      setStreamWordCount(countWords(finalBody));
      onNotify('AI đã sáng tác xong! Bạn có thể xem trước và chèn vào truyện.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối dịch vụ AI. Vui lòng kiểm tra lại!';
      if (msg.includes('Đã dừng')) {
        if (!latestPartial.trim()) {
          setAiPreview(null);
        }
      } else {
        if (!latestPartial.trim()) {
          setAiPreview(null);
        }
        onNotify(msg, 'warning');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
    }
  };

  // Chấp nhận văn bản AI sinh ra (đồng thời áp dụng tiêu đề tự đặt nếu có)
  const handleAcceptAI = () => {
    if (!aiPreview) return;

    let newContent = content;
    if (aiPreview.action === 'rewrite' && aiPreview.originalSelected && textareaRef.current) {
      // Thay thế đoạn bôi đen
      newContent = content.replace(aiPreview.originalSelected, aiPreview.text);
    } else if (aiPreview.action === 'brainstorm') {
      // Chèn ghi chú ý tưởng xuống cuối
      newContent = content + '\n\n/* --- Ý TƯỞNG CỐT TRUYỆN MỚI TỪ AI --- */\n' + aiPreview.text;
    } else {
      // Nối tiếp liền mạch
      const separator = content.endsWith('\n\n') ? '' : content.endsWith('\n') ? '\n' : '\n\n';
      newContent = content ? content + separator + aiPreview.text : aiPreview.text;
    }

    const inlineTitle = aiPreview.suggestedTitle?.trim();
    const shouldApplyInlineTitle =
      Boolean(inlineTitle) && isDefaultChapterTitle(title, chapter.order);
    const nextTitle = shouldApplyInlineTitle && inlineTitle ? inlineTitle : title;
    const shouldFallbackAutoName =
      !shouldApplyInlineTitle &&
      aiPreview.action !== 'brainstorm' &&
      isDefaultChapterTitle(nextTitle, chapter.order);

    setContent(newContent);
    if (shouldApplyInlineTitle && inlineTitle) {
      setTitle(inlineTitle);
      autoNamedChaptersRef.current.add(chapter.id);
    }
    onUpdateChapter({
      ...chapter,
      title: nextTitle,
      content: newContent,
      wordCount: countWords(newContent),
      updatedAt: Date.now()
    });

    setAiPreview(null);
    setSelectedText('');
    setCustomInstruction('');
    onNotify(
      shouldApplyInlineTitle && inlineTitle
        ? `Đã chèn văn bản và tự đặt tên "${inlineTitle}"!`
        : 'Đã áp dụng văn bản AI vào chương!',
      'success'
    );

    if (shouldFallbackAutoName) {
      const updatedChap: Chapter = {
        ...chapter,
        title: nextTitle,
        content: newContent,
        wordCount: countWords(newContent),
        updatedAt: Date.now()
      };
      void handleAutoNameChapter(updatedChap, true);
    }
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

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Tiêu đề chương (tự động đặt khi viết)..."
                className="flex-1 min-w-0 text-sm sm:text-base font-bold text-stone-900 border-b border-transparent hover:border-accent-200 focus:border-accent-500 focus:outline-hidden py-0.5 bg-transparent transition-all"
              />
              <button
                type="button"
                disabled={isAutoNamingTitle}
                onClick={() => handleAutoNameChapter()}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                title="AI tự đặt tên chương hay theo nội dung và không trùng các chương trước"
              >
                {isAutoNamingTitle ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Wand2 className="w-3 h-3" />
                )}
                <span className="hidden sm:inline">
                  {isAutoNamingTitle ? 'Đang đặt...' : 'AI đặt tên'}
                </span>
              </button>
            </div>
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

      {/* AI Preview Modal / Floating Drawer (Hiện tiến trình & kết quả trực tiếp theo thời gian thực) */}
      {aiPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center shrink-0">
                  {isGenerating ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-stone-900 truncate">
                    {isGenerating
                      ? 'AI đang viết trực tiếp...'
                      : `Bản thảo do AI sinh ra (${aiPreview.action.toUpperCase()})`}
                  </h3>
                  <p className="text-[11px] text-accent-700 truncate">
                    {isGenerating
                      ? streamStatus || 'Đang kết nối và xử lý...'
                      : 'Đã kiểm tra đối chiếu Story Bible: Xưng hô chuẩn & Chống lặp từ'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={isGenerating ? handleStopAI : handleDiscardAI}
                className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 cursor-pointer shrink-0"
                title={isGenerating ? 'Dừng tạo' : 'Đóng'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thanh tiến trình trực tiếp khi AI đang viết */}
            {isGenerating && (
              <div className="px-4 py-2 bg-accent-50/80 border-b border-accent-100 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-accent-900">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-accent-600 animate-ping" />
                    <span>{streamStatus || 'Đang xử lý...'}</span>
                  </span>
                  <span>
                    {streamWordCount > 0 ? `Đã viết ${streamWordCount} từ...` : 'Đang đợi chữ đầu tiên...'}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-accent-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent-600 rounded-full transition-all duration-300 animate-pulse"
                    style={{
                      width: streamWordCount > 0 ? `${Math.min(95, 20 + streamWordCount / 4)}%` : '22%'
                    }}
                  />
                </div>
              </div>
            )}

            {/* Content Preview */}
            <div ref={previewBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {aiPreview.suggestedTitle && (
                <div className="px-3.5 py-2 bg-accent-50 border border-accent-200 rounded-xl text-xs flex items-center justify-between gap-2">
                  <span className="text-accent-800 font-medium">Tiêu đề chương tự đặt:</span>
                  <span className="font-bold text-accent-950 truncate">{aiPreview.suggestedTitle}</span>
                </div>
              )}

              {aiPreview.originalSelected && (
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-600">
                  <span className="font-bold text-stone-700 block mb-1">Đoạn văn gốc:</span>
                  <p className="italic line-through opacity-80">{aiPreview.originalSelected}</p>
                </div>
              )}

              <div className="p-4 bg-accent-50/40 border border-accent-200 rounded-xl min-h-[140px]">
                <span className="text-xs font-bold text-accent-900 block mb-2">
                  {isGenerating ? 'Nội dung đang hiện ra trực tiếp:' : 'Đoạn văn hoàn thiện:'}
                </span>
                {aiPreview.text ? (
                  <div className="font-novel text-base leading-relaxed text-stone-900 whitespace-pre-wrap">
                    {aiPreview.text}
                    {isGenerating && (
                      <span className="inline-block w-2 h-4 ml-1 align-middle bg-accent-600 animate-pulse rounded-xs" />
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-stone-500 py-6">
                    <RefreshCw className="w-4 h-4 text-accent-600 animate-spin" />
                    <span>{streamStatus || 'Đang kết nối AI và đọc bối cảnh truyện...'}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="p-4 border-t border-accent-100 bg-stone-50 flex items-center justify-between gap-2">
              <div className="text-xs text-stone-500">
                Độ dài: <strong>{countWords(aiPreview.text)}</strong> từ
              </div>

              <div className="flex items-center gap-2">
                {isGenerating ? (
                  <button
                    type="button"
                    onClick={handleStopAI}
                    className="px-4 py-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Dừng lại</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDiscardAI}
                    className="px-4 py-2 text-xs font-semibold text-stone-600 bg-stone-200 hover:bg-stone-300 rounded-xl transition-colors cursor-pointer"
                  >
                    Bỏ qua
                  </button>
                )}

                <button
                  type="button"
                  disabled={isGenerating || !aiPreview.text.trim()}
                  onClick={handleAcceptAI}
                  className="px-5 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-md shadow-accent-500/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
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
