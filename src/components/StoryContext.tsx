import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Users,
  Scroll,
  Plus,
  Trash2,
  Edit2,
  Sparkles,
  Check,
  ShieldAlert,
  FileCode,
  HeartHandshake,
  X,
  Wand2,
  Loader2,
  RefreshCw,
  Square
} from 'lucide-react';
import { Story, Character, Chapter, PlotLore } from '../types/story';
import { buildSystemPrompt } from '../services/geminiPrompt';
import {
  requestCharacterSuggestions,
  requestPlotSuggestions,
  requestAntiRepetitionFilter,
  SuggestedCharacterItem,
  SuggestedPlotIdea,
  AIProgressEvent
} from '../services/aiService';
import {
  MultiGenreSelector,
  parseGenresString,
  toggleGenreInString
} from './MultiGenreSelector';

interface StoryContextProps {
  story: Story;
  chapters: Chapter[];
  onUpdateStory: (updated: Story) => void;
  onRequestDeleteCharacter: (characterId: string, charName: string) => void;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
  onClosePanel?: () => void;
}

function toggleGenreInArray(list: string[], genre: string): string[] {
  const exists = list.some((g) => g.toLowerCase() === genre.toLowerCase());
  return exists ? list.filter((g) => g.toLowerCase() !== genre.toLowerCase()) : [...list, genre];
}

export const StoryContext: React.FC<StoryContextProps> = ({
  story,
  chapters,
  onUpdateStory,
  onRequestDeleteCharacter,
  onNotify,
  onClosePanel
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'characters' | 'lore' | 'preview'>('characters');

  // Trạng thái AI gợi ý nhân vật & cốt truyện (có tiến trình trực tiếp + chọn nhiều thể loại)
  const [isCharSuggestOpen, setIsCharSuggestOpen] = useState(false);
  const [selectedCharGenres, setSelectedCharGenres] = useState<string[]>(() =>
    parseGenresString(story.genre || '')
  );
  const [charIdeaHint, setCharIdeaHint] = useState('');
  const [isSuggestingChars, setIsSuggestingChars] = useState(false);
  const [charProgress, setCharProgress] = useState<AIProgressEvent | null>(null);
  const [suggestedChars, setSuggestedChars] = useState<SuggestedCharacterItem[]>([]);

  const [isPlotSuggestOpen, setIsPlotSuggestOpen] = useState(false);
  const [selectedPlotGenres, setSelectedPlotGenres] = useState<string[]>(() =>
    parseGenresString(story.genre || '')
  );
  const [plotIdeaHint, setPlotIdeaHint] = useState('');
  const [isSuggestingPlot, setIsSuggestingPlot] = useState(false);
  const [plotProgress, setPlotProgress] = useState<AIProgressEvent | null>(null);
  const [suggestedPlot, setSuggestedPlot] = useState<SuggestedPlotIdea | null>(null);

  const [isFilteringAntiRepeat, setIsFilteringAntiRepeat] = useState(false);
  const [filterProgress, setFilterProgress] = useState<AIProgressEvent | null>(null);

  const charAbortRef = useRef<AbortController | null>(null);
  const plotAbortRef = useRef<AbortController | null>(null);
  const filterAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    charAbortRef.current?.abort();
    plotAbortRef.current?.abort();
    filterAbortRef.current?.abort();
    setSuggestedChars([]);
    setSuggestedPlot(null);
    setCharProgress(null);
    setPlotProgress(null);
    setFilterProgress(null);
    setIsSuggestingChars(false);
    setIsSuggestingPlot(false);
    setIsFilteringAntiRepeat(false);
    setIsCharSuggestOpen(false);
    setIsPlotSuggestOpen(false);
    const parsed = parseGenresString(story.genre || '');
    setSelectedCharGenres(parsed);
    setSelectedPlotGenres(parsed);
  }, [story.id]);

  // Trạng thái form thêm/sửa nhân vật
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [charForm, setCharForm] = useState<Omit<Character, 'id'>>({
    name: '',
    pronouns: '',
    traits: '',
    role: 'Nhân vật phụ',
    relationship: '',
    notes: ''
  });
  const [isCharFormOpen, setIsCharFormOpen] = useState(false);

  // Xử lý lưu thiết lập truyện cơ bản
  const handleStoryInfoChange = (field: keyof Story, value: string) => {
    onUpdateStory({
      ...story,
      [field]: value,
      updatedAt: Date.now()
    });
  };

  // Xử lý lưu Plot Lore
  const handlePlotLoreChange = (field: keyof PlotLore, value: string) => {
    onUpdateStory({
      ...story,
      plotLore: {
        ...story.plotLore,
        [field]: value
      },
      updatedAt: Date.now()
    });
  };

  // Mở form thêm nhân vật mới
  const handleOpenAddChar = () => {
    setEditingCharId(null);
    setCharForm({
      name: '',
      pronouns: 'Hắn - Nàng',
      traits: '',
      role: 'Nhân vật chính',
      relationship: '',
      notes: ''
    });
    setIsCharFormOpen(true);
  };

  // Mở form chỉnh sửa nhân vật
  const handleOpenEditChar = (char: Character) => {
    setEditingCharId(char.id);
    setCharForm({
      name: char.name,
      pronouns: char.pronouns,
      traits: char.traits,
      role: char.role,
      relationship: char.relationship,
      notes: char.notes || ''
    });
    setIsCharFormOpen(true);
  };

  // Lưu nhân vật
  const handleSaveCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!charForm.name.trim()) {
      onNotify('Vui lòng nhập tên nhân vật!', 'warning');
      return;
    }
    if (!charForm.pronouns.trim()) {
      onNotify('Vui lòng nhập đại từ xưng hô để tránh AI nhầm lẫn!', 'warning');
      return;
    }

    let updatedCharacters: Character[];

    if (editingCharId) {
      updatedCharacters = story.characters.map((c) =>
        c.id === editingCharId ? { ...charForm, id: editingCharId } : c
      );
      onNotify(`Đã cập nhật nhân vật "${charForm.name}"`, 'success');
    } else {
      const newChar: Character = {
        ...charForm,
        id: `char-${Date.now()}`
      };
      updatedCharacters = [...story.characters, newChar];
      onNotify(`Đã thêm nhân vật mới "${charForm.name}" vào Bách khoa toàn thư!`, 'success');
    }

    onUpdateStory({
      ...story,
      characters: updatedCharacters,
      updatedAt: Date.now()
    });

    setIsCharFormOpen(false);
    setEditingCharId(null);
  };

  // Gọi AI gợi ý tên nhân vật, xưng hô và tính cách (kèm tiến trình trực tiếp)
  const handleSuggestCharacters = async () => {
    charAbortRef.current?.abort();
    const controller = new AbortController();
    charAbortRef.current = controller;

    setIsSuggestingChars(true);
    setSuggestedChars([]);
    setCharProgress({
      status: 'Đang kết nối AI và đọc bối cảnh truyện...',
      partialText: '',
      wordCount: 0,
      charCount: 0
    });

    try {
      const items = await requestCharacterSuggestions(
        story,
        charIdeaHint,
        selectedCharGenres,
        (evt) => setCharProgress(evt),
        controller.signal
      );
      setSuggestedChars(items);
      setCharProgress(null);
      onNotify(`AI đã gợi ý ${items.length} nhân vật mới! Bấm "+ Thêm" để đưa vào truyện.`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tạo gợi ý nhân vật.';
      setCharProgress(null);
      onNotify(msg, 'warning');
    } finally {
      if (charAbortRef.current === controller) {
        charAbortRef.current = null;
      }
      setIsSuggestingChars(false);
    }
  };

  const handleAcceptSuggestedChar = (item: SuggestedCharacterItem, index: number) => {
    const newChar: Character = {
      id: `char-${Date.now()}-${index}`,
      name: item.name || 'Nhân vật mới',
      role: item.role || 'Nhân vật phụ',
      pronouns: item.pronouns || 'Tôi - Bạn',
      traits: item.traits || '',
      relationship: item.relationship || '',
      notes: item.notes || ''
    };
    onUpdateStory({
      ...story,
      characters: [...story.characters, newChar],
      updatedAt: Date.now()
    });
    setSuggestedChars((prev) => prev.filter((_, idx) => idx !== index));
    onNotify(`Đã thêm nhân vật "${newChar.name}" vào Bách khoa toàn thư!`, 'success');
  };

  const handleAcceptAllSuggestedChars = () => {
    if (suggestedChars.length === 0) return;
    const now = Date.now();
    const added: Character[] = suggestedChars.map((item, idx) => ({
      id: `char-${now}-${idx}`,
      name: item.name || `Nhân vật ${idx + 1}`,
      role: item.role || 'Nhân vật phụ',
      pronouns: item.pronouns || 'Tôi - Bạn',
      traits: item.traits || '',
      relationship: item.relationship || '',
      notes: item.notes || ''
    }));
    onUpdateStory({
      ...story,
      characters: [...story.characters, ...added],
      updatedAt: now
    });
    setSuggestedChars([]);
    onNotify(`Đã thêm tất cả ${added.length} nhân vật gợi ý vào truyện!`, 'success');
  };

  // Gọi AI gợi ý cốt truyện, tên truyện và bối cảnh thế giới (kèm tiến trình trực tiếp)
  const handleSuggestPlot = async () => {
    plotAbortRef.current?.abort();
    const controller = new AbortController();
    plotAbortRef.current = controller;

    setIsSuggestingPlot(true);
    setSuggestedPlot(null);
    setPlotProgress({
      status: 'Đang kết nối AI và phân tích các thể loại đã chọn...',
      partialText: '',
      wordCount: 0,
      charCount: 0
    });

    try {
      const idea = await requestPlotSuggestions(
        story,
        plotIdeaHint,
        selectedPlotGenres,
        (evt) => setPlotProgress(evt),
        controller.signal,
        chapters
      );
      setSuggestedPlot(idea);
      setPlotProgress(null);
      onNotify('AI đã phác thảo xong cốt truyện & bối cảnh gợi ý!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tạo gợi ý cốt truyện.';
      setPlotProgress(null);
      onNotify(msg, 'warning');
    } finally {
      if (plotAbortRef.current === controller) {
        plotAbortRef.current = null;
      }
      setIsSuggestingPlot(false);
    }
  };

  // Quét & tự lọc các tình huống từ Chương 1 đến nay để tránh lặp cốt truyện
  const handleAutoFilterFromChapterOne = async () => {
    filterAbortRef.current?.abort();
    const controller = new AbortController();
    filterAbortRef.current = controller;

    setIsFilteringAntiRepeat(true);
    setFilterProgress({
      status: 'Đang đọc từ Chương 1 đến chương mới nhất để lọc trùng...',
      partialText: '',
      wordCount: 0,
      charCount: 0
    });

    try {
      const filtered = await requestAntiRepetitionFilter(
        story,
        chapters,
        (evt) => setFilterProgress(evt),
        controller.signal
      );
      onUpdateStory({
        ...story,
        plotLore: {
          ...story.plotLore,
          pastEventsSummary: filtered.pastEventsSummary,
          resolvedEvents: filtered.resolvedEvents
        },
        updatedAt: Date.now()
      });
      setFilterProgress(null);
      onNotify('Đã tự lọc xong tình tiết chống lặp từ Chương 1 về sau!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Chưa thể lọc cốt truyện từ Chương 1.';
      setFilterProgress(null);
      onNotify(msg, 'warning');
    } finally {
      if (filterAbortRef.current === controller) {
        filterAbortRef.current = null;
      }
      setIsFilteringAntiRepeat(false);
    }
  };

  const handleApplySuggestedPlot = (includeTitleAndMeta: boolean) => {
    if (!suggestedPlot) return;
    onUpdateStory({
      ...story,
      ...(includeTitleAndMeta
        ? {
            title: suggestedPlot.title || story.title,
            genre: suggestedPlot.genre || story.genre,
            tone: suggestedPlot.tone || story.tone,
            synopsis: suggestedPlot.synopsis || story.synopsis
          }
        : {}),
      plotLore: {
        ...story.plotLore,
        pastEventsSummary: suggestedPlot.pastEventsSummary || story.plotLore.pastEventsSummary,
        currentArcGoal: suggestedPlot.currentArcGoal || story.plotLore.currentArcGoal,
        worldRules: suggestedPlot.worldRules || story.plotLore.worldRules
      },
      updatedAt: Date.now()
    });
    setSuggestedPlot(null);
    setIsPlotSuggestOpen(false);
    onNotify('Đã áp dụng ý tưởng cốt truyện vào Bách khoa toàn thư!', 'success');
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-accent-100">
      {/* Header của Bách Khoa Toàn Thư */}
      <div className="p-3.5 sm:p-4 border-b border-accent-100 bg-accent-50/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-accent-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Scroll className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-stone-900 tracking-wide uppercase truncate">
                Bách Khoa Toàn Thư Bối Cảnh
              </h2>
              <p className="text-[11px] text-accent-700 font-medium truncate">
                Story Bible chống lặp & khóa chuẩn xưng hô
              </p>
            </div>
          </div>

          {onClosePanel && (
            <button
              type="button"
              onClick={onClosePanel}
              className="lg:hidden p-1.5 text-stone-500 hover:text-stone-800 hover:bg-white rounded-lg transition-colors cursor-pointer shrink-0"
              title="Đóng bảng bối cảnh"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tab navigation */}
        <div className="flex gap-1 mt-3 bg-accent-100/60 p-1 rounded-xl text-[11px] sm:text-xs font-medium text-stone-600">
          <button
            onClick={() => setActiveTab('characters')}
            className={`flex-1 py-1.5 px-1.5 sm:px-2 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'characters'
                ? 'bg-white text-accent-700 shadow-xs font-semibold'
                : 'hover:text-accent-600'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Nhân vật ({story.characters.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('lore')}
            className={`flex-1 py-1.5 px-1.5 sm:px-2 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'lore'
                ? 'bg-white text-accent-700 shadow-xs font-semibold'
                : 'hover:text-accent-600'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Cốt truyện</span>
          </button>

          <button
            onClick={() => setActiveTab('info')}
            className={`flex-1 py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'info'
                ? 'bg-white text-accent-700 shadow-xs font-semibold'
                : 'hover:text-accent-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Thiết lập</span>
          </button>

          <button
            onClick={() => setActiveTab('preview')}
            className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-white text-accent-700 shadow-xs font-semibold'
                : 'hover:text-accent-600'
            }`}
            title="Xem trước System Prompt được gửi cho AI"
          >
            <FileCode className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Nội dung Tab */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ================= TAB 1: NHÂN VẬT & XƯNG HÔ ================= */}
        {activeTab === 'characters' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-stone-500 flex-1 min-w-[160px]">
                <span className="font-semibold text-stone-700">Ma trận xưng hô:</span> Khóa chuẩn vai vế khi AI viết.
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCharSuggestOpen(!isCharSuggestOpen)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                    isCharSuggestOpen
                      ? 'bg-accent-100 border-accent-300 text-accent-800'
                      : 'bg-accent-50 border-accent-200 text-accent-700 hover:bg-accent-100'
                  }`}
                  title="Chưa có ý tưởng? Nhờ AI gợi ý tên nhân vật, xưng hô và tính cách"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Gợi ý AI</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddChar}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-accent-600 hover:bg-accent-700 rounded-lg shadow-xs shadow-accent-500/20 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm</span>
                </button>
              </div>
            </div>

            {/* Hộp AI Gợi Ý Tên & Hồ Sơ Nhân Vật */}
            {isCharSuggestOpen && (
              <div className="p-3.5 bg-accent-50/70 border border-accent-200 rounded-xl space-y-3 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-accent-950 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-accent-600" />
                    <span>AI Gợi Ý Tên Nhân Vật & Xưng Hô</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsCharSuggestOpen(false)}
                    className="text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <MultiGenreSelector
                  compact
                  selectedGenres={selectedCharGenres}
                  onToggleGenre={(g) => setSelectedCharGenres((prev) => toggleGenreInArray(prev, g))}
                  onClearAll={() => setSelectedCharGenres([])}
                />

                {story.authorNotes?.trim() ? (
                  <div className="p-2 bg-white border border-accent-200 rounded-lg text-[11px] text-accent-950 leading-relaxed">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-bold text-accent-800">Đang áp dụng ghi chú thiết lập:</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('info')}
                        className="text-[10px] font-semibold text-accent-700 hover:underline cursor-pointer shrink-0"
                      >
                        Sửa
                      </button>
                    </div>
                    <p className="line-clamp-2 text-stone-700">{story.authorNotes}</p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500">
                    <span>Muốn AI luôn tuân theo quy tắc cố định?</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('info')}
                      className="font-semibold text-accent-700 hover:underline cursor-pointer shrink-0"
                    >
                      Thêm ghi chú thiết lập
                    </button>
                  </div>
                )}

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={charIdeaHint}
                    onChange={(e) => setCharIdeaHint(e.target.value)}
                    placeholder="Thêm định hướng (tùy chọn): VD: nữ chính thông minh..."
                    className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                  />
                  {isSuggestingChars ? (
                    <button
                      type="button"
                      onClick={() => charAbortRef.current?.abort()}
                      className="px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Dừng</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSuggestCharacters}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Gợi ý ngay</span>
                    </button>
                  )}
                </div>

                {/* Khung hiển thị tiến trình trực tiếp khi AI đang tạo nhân vật */}
                {isSuggestingChars && charProgress && (
                  <div className="p-3 bg-white border border-accent-200 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-accent-900">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-600 shrink-0" />
                        <span className="truncate">{charProgress.status}</span>
                      </span>
                      <span className="text-[10px] text-accent-700 shrink-0">
                        {charProgress.charCount > 0 ? `${charProgress.charCount} ký tự` : 'Đang đợi...'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-accent-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent-600 rounded-full transition-all duration-300 animate-pulse"
                        style={{
                          width:
                            charProgress.charCount > 0
                              ? `${Math.min(95, 20 + charProgress.charCount / 14)}%`
                              : '18%'
                        }}
                      />
                    </div>
                    {charProgress.partialText && (
                      <div className="max-h-28 overflow-y-auto p-2 bg-stone-50 rounded-lg border border-stone-200 text-[11px] text-stone-600 font-mono whitespace-pre-wrap break-words">
                        {charProgress.partialText}
                      </div>
                    )}
                  </div>
                )}

                {suggestedChars.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-accent-200/70">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-accent-900">
                        Chọn nhân vật bạn thích:
                      </span>
                      <button
                        type="button"
                        onClick={handleAcceptAllSuggestedChars}
                        className="text-[11px] font-bold text-accent-700 hover:underline cursor-pointer"
                      >
                        + Thêm tất cả ({suggestedChars.length})
                      </button>
                    </div>

                    {suggestedChars.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="p-2.5 bg-white border border-accent-200 rounded-xl space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-stone-900">{item.name}</span>
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 bg-accent-100 text-accent-800 rounded-full font-semibold">
                              {item.role}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAcceptSuggestedChar(item, idx)}
                            className="px-2 py-1 text-[11px] font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer shrink-0 flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            Thêm
                          </button>
                        </div>
                        <p className="text-[11px] text-accent-900 font-medium">
                          Xưng hô: {item.pronouns}
                        </p>
                        {item.traits && <p className="text-[11px] text-stone-600">{item.traits}</p>}
                        {item.relationship && (
                          <p className="text-[11px] text-stone-500">Quan hệ: {item.relationship}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Form thêm/sửa nhân vật */}
            {isCharFormOpen && (
              <form
                onSubmit={handleSaveCharacter}
                className="p-4 bg-accent-50/70 border border-accent-200 rounded-xl space-y-3 animate-in fade-in duration-200"
              >
                <div className="flex items-center justify-between border-b border-accent-200 pb-2">
                  <h4 className="text-xs font-bold text-accent-900 uppercase">
                    {editingCharId ? 'Chỉnh sửa nhân vật' : 'Thêm nhân vật mới'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsCharFormOpen(false)}
                    className="text-stone-400 hover:text-stone-600 text-xs cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Tên nhân vật *
                    </label>
                    <input
                      type="text"
                      value={charForm.name}
                      onChange={(e) => setCharForm({ ...charForm, name: e.target.value })}
                      placeholder="VD: Minh Anh, Hoàng Nam"
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Vai trò
                    </label>
                    <select
                      value={charForm.role}
                      onChange={(e) => setCharForm({ ...charForm, role: e.target.value })}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                    >
                      <option value="Nhân vật chính">Nhân vật chính (Protagonist)</option>
                      <option value="Nữ chính">Nữ chính (Female Lead)</option>
                      <option value="Phản diện">Phản diện (Antagonist)</option>
                      <option value="Bạn đồng hành">Bạn đồng hành (Companion)</option>
                      <option value="Sư phụ / Tiền bối">Sư phụ / Tiền bối</option>
                      <option value="Nhân vật phụ">Nhân vật phụ (Supporting)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-accent-900 flex items-center gap-1">
                      <span>Đại từ xưng hô quy chuẩn *</span>
                      <span className="text-[10px] bg-accent-200 text-accent-800 px-1 rounded-sm">Cốt lõi</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={charForm.pronouns}
                    onChange={(e) => setCharForm({ ...charForm, pronouns: e.target.value })}
                    placeholder="VD: Hắn - Nàng (với Tuyết Dao) | Ta - Ngươi | Đệ tử - Sư tôn"
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-500 font-medium text-accent-950"
                    required
                  />
                  <p className="text-[10px] text-stone-500 mt-1">
                    Ví dụ: "Hắn - Nàng", "Ta - Huynh", "Tôi - Em", "Bản tọa - Các ngươi". AI sẽ tuân thủ tuyệt đối quy tắc này.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Đặc điểm & Tính cách
                  </label>
                  <textarea
                    rows={2}
                    value={charForm.traits}
                    onChange={(e) => setCharForm({ ...charForm, traits: e.target.value })}
                    placeholder="VD: Điềm tĩnh, mắt sáng, ít nói, quyết đoán, phong thái thư sinh nhưng kiếm pháp dứt khoát..."
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Mối quan hệ
                  </label>
                  <input
                    type="text"
                    value={charForm.relationship}
                    onChange={(e) => setCharForm({ ...charForm, relationship: e.target.value })}
                    placeholder="VD: Đồng môn, thầm mến Tuyết Dao; kẻ thù truyền kiếp của Mặc Huyết Lãnh"
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Ghi chú bí mật / Điểm yếu (AI tham khảo)
                  </label>
                  <input
                    type="text"
                    value={charForm.notes}
                    onChange={(e) => setCharForm({ ...charForm, notes: e.target.value })}
                    placeholder="VD: Sở hữu kiếm cốt chưa thức tỉnh; sợ lửa; bị hàn độc lúc trăng rằm"
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCharFormOpen(false)}
                    className="px-3 py-1.5 text-xs text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-accent-600 hover:bg-accent-700 rounded-lg shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Lưu nhân vật
                  </button>
                </div>
              </form>
            )}

            {/* Danh sách thẻ nhân vật */}
            <div className="space-y-3">
              {story.characters.length === 0 ? (
                <div className="text-center py-6 px-4 bg-accent-50/40 border border-dashed border-accent-200 rounded-xl space-y-3">
                  <Users className="w-8 h-8 text-accent-300 mx-auto" />
                  <div>
                    <p className="text-xs font-medium text-stone-700">Chưa có nhân vật nào trong Story Bible</p>
                    <p className="text-[11px] text-stone-500 mt-1">
                      Nếu chưa có ý tưởng, hãy bấm nút bên dưới để AI gợi ý tên nhân vật, xưng hô và tính cách cho bạn!
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSuggestingChars}
                    onClick={() => {
                      setIsCharSuggestOpen(true);
                      handleSuggestCharacters();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {isSuggestingChars ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>AI gợi ý bộ nhân vật ngay</span>
                  </button>
                </div>
              ) : (
                story.characters.map((char) => (
                  <div
                    key={char.id}
                    className="p-3.5 bg-stone-50/80 hover:bg-accent-50/30 border border-stone-200 hover:border-accent-200 rounded-xl transition-all group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-stone-900">{char.name}</h4>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 bg-accent-100 text-accent-700 rounded-full">
                            {char.role}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleOpenEditChar(char)}
                          className="p-1 text-stone-400 hover:text-accent-600 hover:bg-accent-100 rounded-md transition-colors cursor-pointer"
                          title="Sửa nhân vật"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteCharacter(char.id, char.name)}
                          className="p-1 text-stone-400 hover:text-amber-600 hover:bg-amber-100 rounded-md transition-colors cursor-pointer"
                          title="Xóa nhân vật"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Khung xưng hô nổi bật */}
                    <div className="mt-2.5 p-2 bg-accent-100/60 rounded-lg border border-accent-200 text-xs">
                      <span className="font-semibold text-accent-900">Xưng hô: </span>
                      <span className="text-accent-950 font-medium">{char.pronouns}</span>
                    </div>

                    {char.traits && (
                      <p className="mt-2 text-xs text-stone-600 leading-relaxed">
                        <strong className="text-stone-700">Tính cách:</strong> {char.traits}
                      </p>
                    )}

                    {char.relationship && (
                      <p className="mt-1 text-xs text-stone-600 leading-relaxed flex items-start gap-1">
                        <HeartHandshake className="w-3 h-3 text-accent-500 mt-0.5 shrink-0" />
                        <span><strong className="text-stone-700">Quan hệ:</strong> {char.relationship}</span>
                      </p>
                    )}

                    {char.notes && (
                      <div className="mt-1.5 text-[11px] text-stone-500 italic bg-white/70 px-2 py-1 rounded-sm border border-stone-200">
                        Ghi chú: {char.notes}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: CỐT TRUYỆN & CHỐNG LẶP ================= */}
        {activeTab === 'lore' && (
          <div className="space-y-4">
            {/* Nút & Khung AI Gợi Ý Cốt Truyện cho người chưa có ý tưởng */}
            <div className="p-3.5 bg-accent-50/70 border border-accent-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-accent-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-accent-600 shrink-0" />
                    <span>Chưa có ý tưởng cốt truyện?</span>
                  </h4>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    Để AI gợi ý tên truyện, thể loại, cốt truyện mở đầu và quy tắc thế giới.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPlotSuggestOpen(!isPlotSuggestOpen)}
                  className="px-2.5 py-1.5 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Gợi ý AI</span>
                </button>
              </div>

              {isPlotSuggestOpen && (
                <div className="space-y-2.5 pt-2 border-t border-accent-200/70 animate-in fade-in duration-150">
                  <MultiGenreSelector
                    compact
                    selectedGenres={selectedPlotGenres}
                    onToggleGenre={(g) => setSelectedPlotGenres((prev) => toggleGenreInArray(prev, g))}
                    onClearAll={() => setSelectedPlotGenres([])}
                  />

                  {story.authorNotes?.trim() ? (
                    <div className="p-2 bg-white border border-accent-200 rounded-lg text-[11px] text-accent-950 leading-relaxed">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-bold text-accent-800">Đang áp dụng ghi chú thiết lập:</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('info')}
                          className="text-[10px] font-semibold text-accent-700 hover:underline cursor-pointer shrink-0"
                        >
                          Sửa
                        </button>
                      </div>
                      <p className="line-clamp-2 text-stone-700">{story.authorNotes}</p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500">
                      <span>Muốn AI luôn tuân theo quy tắc cố định?</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('info')}
                        className="font-semibold text-accent-700 hover:underline cursor-pointer shrink-0"
                      >
                        Thêm ghi chú thiết lập
                      </button>
                    </div>
                  )}

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={plotIdeaHint}
                      onChange={(e) => setPlotIdeaHint(e.target.value)}
                      placeholder="Thêm chủ đề/bối cảnh (tùy chọn)..."
                      className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-accent-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-accent-400"
                    />
                    {isSuggestingPlot ? (
                      <button
                        type="button"
                        onClick={() => plotAbortRef.current?.abort()}
                        className="px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Dừng</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSuggestPlot}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Tạo ý tưởng</span>
                      </button>
                    )}
                  </div>

                  {/* Khung hiển thị tiến trình trực tiếp khi AI đang nghĩ cốt truyện */}
                  {isSuggestingPlot && plotProgress && (
                    <div className="p-3 bg-white border border-accent-200 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-accent-900">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-600 shrink-0" />
                          <span className="truncate">{plotProgress.status}</span>
                        </span>
                        <span className="text-[10px] text-accent-700 shrink-0">
                          {plotProgress.charCount > 0 ? `${plotProgress.charCount} ký tự` : 'Đang đợi...'}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-accent-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-accent-600 rounded-full transition-all duration-300 animate-pulse"
                          style={{
                            width:
                              plotProgress.charCount > 0
                                ? `${Math.min(95, 20 + plotProgress.charCount / 16)}%`
                                : '18%'
                          }}
                        />
                      </div>
                      {plotProgress.partialText && (
                        <div className="max-h-28 overflow-y-auto p-2 bg-stone-50 rounded-lg border border-stone-200 text-[11px] text-stone-600 font-mono whitespace-pre-wrap break-words">
                          {plotProgress.partialText}
                        </div>
                      )}
                    </div>
                  )}

                  {suggestedPlot && (
                    <div className="p-3 bg-white border border-accent-200 rounded-xl space-y-2 text-xs">
                      <div>
                        <p className="font-bold text-sm text-stone-900">{suggestedPlot.title}</p>
                        <p className="text-[11px] text-accent-700 font-medium">
                          {suggestedPlot.genre} • {suggestedPlot.tone}
                        </p>
                      </div>
                      <div className="text-[11px] text-stone-700 space-y-1.5 leading-relaxed">
                        <p>
                          <strong>Tóm tắt:</strong> {suggestedPlot.synopsis}
                        </p>
                        <p>
                          <strong>Tiền đề mở đầu:</strong> {suggestedPlot.pastEventsSummary}
                        </p>
                        <p>
                          <strong>Mục tiêu chương đầu:</strong> {suggestedPlot.currentArcGoal}
                        </p>
                        <p>
                          <strong>Bối cảnh / Quy tắc:</strong> {suggestedPlot.worldRules}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApplySuggestedPlot(true)}
                          className="flex-1 py-1.5 px-2.5 text-[11px] font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                        >
                          Áp dụng cả tên & cốt truyện
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplySuggestedPlot(false)}
                          className="py-1.5 px-2.5 text-[11px] font-semibold text-accent-800 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg cursor-pointer"
                        >
                          Chỉ điền cốt truyện
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold mb-1">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Tự lọc chống lặp từ Chương 1 về sau</span>
                  </div>
                  <p className="text-[11px] text-amber-900/90">
                    Phần mềm tự động quét{' '}
                    <strong>
                      {chapters.filter((c) => c.content && c.content.trim()).length} chương đã viết
                    </strong>{' '}
                    từ Chương 1 trở đi trước mỗi lần AI viết để không lặp tình huống cũ.
                  </p>
                </div>
                {isFilteringAntiRepeat ? (
                  <button
                    type="button"
                    onClick={() => filterAbortRef.current?.abort()}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Dừng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAutoFilterFromChapterOne}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer flex items-center gap-1 shrink-0 shadow-xs"
                    title="Đọc toàn bộ từ Chương 1 để tự động cập nhật Tóm tắt & Danh sách cấm lặp"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Tự lọc Chương 1 → nay</span>
                  </button>
                )}
              </div>

              {isFilteringAntiRepeat && filterProgress && (
                <div className="p-2.5 bg-white border border-amber-200 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-950">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
                      <span className="truncate">{filterProgress.status}</span>
                    </span>
                    <span className="text-[10px] text-amber-700 shrink-0">
                      {filterProgress.charCount > 0 ? `${filterProgress.charCount} ký tự` : 'Đang quét...'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-amber-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-600 rounded-full transition-all duration-300 animate-pulse"
                      style={{
                        width:
                          filterProgress.charCount > 0
                            ? `${Math.min(95, 20 + filterProgress.charCount / 14)}%`
                            : '20%'
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1 flex items-center justify-between">
                <span>1. Tóm tắt diễn biến đã qua (Plot Summary)</span>
                <span className="text-[10px] text-accent-600 font-normal">Chống mất trí nhớ</span>
              </label>
              <textarea
                rows={4}
                value={story.plotLore?.pastEventsSummary || ''}
                onChange={(e) => handlePlotLoreChange('pastEventsSummary', e.target.value)}
                placeholder="Tóm tắt ngắn gọn các sự kiện chính trước đó mà các nhân vật đã trải qua..."
                className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1 flex items-center justify-between">
                <span>2. Tình huống ĐÃ GIẢI QUYẾT (Tuyệt đối cấm lặp lại)</span>
                <span className="text-[10px] text-amber-700 font-normal">Chống lặp cốt truyện</span>
              </label>
              <textarea
                rows={3}
                value={story.plotLore?.resolvedEvents || ''}
                onChange={(e) => handlePlotLoreChange('resolvedEvents', e.target.value)}
                placeholder="Ví dụ: Đã giải cứu được bạn đồng hành; Đã vượt qua cánh cửa cấm; Không lặp lại màn thách đấu ngoại môn..."
                className="w-full text-xs p-2.5 bg-amber-50/40 border border-amber-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-400 focus:bg-white leading-relaxed text-stone-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                3. Mục tiêu của Hồi / Chương hiện tại (Current Arc Goal)
              </label>
              <textarea
                rows={2}
                value={story.plotLore?.currentArcGoal || ''}
                onChange={(e) => handlePlotLoreChange('currentArcGoal', e.target.value)}
                placeholder="Mục tiêu trực tiếp mà nhân vật cần hướng tới trong phân đoạn này..."
                className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                4. Quy tắc thế giới & Giới luật (World Lore / Magic System)
              </label>
              <textarea
                rows={3}
                value={story.plotLore?.worldRules || ''}
                onChange={(e) => handlePlotLoreChange('worldRules', e.target.value)}
                placeholder="Các cấp bậc tu vi, quy luật phép thuật, bối cảnh lịch sử, cấm kỵ vũ trụ..."
                className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white leading-relaxed"
              />
            </div>
          </div>
        )}

        {/* ================= TAB 3: THIẾT LẬP TRUYỆN ================= */}
        {activeTab === 'info' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                Tên truyện (Tác phẩm) *
              </label>
              <input
                type="text"
                value={story.title}
                onChange={(e) => handleStoryInfoChange('title', e.target.value)}
                placeholder="Nhập tên truyện..."
                className="w-full text-sm font-semibold px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white text-stone-900"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-stone-800">
                Thể loại truyện (có thể chọn nhiều để kết hợp)
              </label>
              <MultiGenreSelector
                compact
                selectedGenres={parseGenresString(story.genre || '')}
                onToggleGenre={(g) =>
                  handleStoryInfoChange('genre', toggleGenreInString(story.genre || '', g))
                }
                onClearAll={() => handleStoryInfoChange('genre', '')}
              />
              <input
                type="text"
                value={story.genre}
                onChange={(e) => handleStoryInfoChange('genre', e.target.value)}
                placeholder="VD: Tiên hiệp, Ngôn tình, Trinh thám, Kinh dị..."
                className="w-full text-xs px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                Giọng văn & Văn phong chủ đạo (Tone)
              </label>
              <textarea
                rows={2}
                value={story.tone}
                onChange={(e) => handleStoryInfoChange('tone', e.target.value)}
                placeholder="VD: Hào hùng kịch tính, bi tráng, ngọt ngào dí dỏm, u tối rùng rợn, cổ phong trang nhã..."
                className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                Tóm tắt nội dung chính (Synopsis)
              </label>
              <textarea
                rows={4}
                value={story.synopsis}
                onChange={(e) => handleStoryInfoChange('synopsis', e.target.value)}
                placeholder="Khái quát toàn bộ cốt truyện và tư tưởng chủ đề của tác phẩm..."
                className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white leading-relaxed"
              />
            </div>

            <div className="p-3 bg-accent-50/70 border border-accent-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-accent-950">
                  Ghi chú thiết lập (Quy tắc bắt buộc cho AI)
                </label>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-accent-200 text-accent-900 rounded-sm">
                  Luôn tuân theo
                </span>
              </div>
              <textarea
                rows={3}
                value={story.authorNotes || ''}
                onChange={(e) => handleStoryInfoChange('authorNotes', e.target.value)}
                placeholder="VD: Bối cảnh Việt Nam 1990; tuyệt đối không dùng yếu tố siêu nhiên; nhân vật chính luôn nói năng điềm tĩnh; không giết nhân vật phụ..."
                className="w-full text-xs p-2.5 bg-white border border-accent-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 leading-relaxed text-stone-800"
              />
              <p className="text-[11px] text-accent-800 leading-relaxed">
                Mọi tính năng <strong>Gợi ý AI</strong> (nhân vật, cốt truyện, hướng đi) và <strong>Viết truyện</strong> đều bắt buộc tuân theo ghi chú này.
              </p>
            </div>
          </div>
        )}

        {/* ================= TAB 4: XEM TRƯỚC SYSTEM PROMPT ================= */}
        {activeTab === 'preview' && (
          <div className="space-y-3">
            <div className="p-3 bg-accent-50 border border-accent-200 rounded-xl text-xs text-accent-900 leading-relaxed">
              <p className="font-bold flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-accent-600" />
                Prompt Engineering Hoàn Chỉnh
              </p>
              Đây là toàn bộ chỉ thị hệ thống (System Prompt) được tự động tổng hợp từ Bách khoa toàn thư của bạn và tiêm vào AI trước mỗi lần bấm nút.
            </div>

            <pre className="p-3 bg-stone-900 text-accent-200 text-[11px] font-mono rounded-xl overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[500px]">
              {buildSystemPrompt(story, chapters, story.activeChapterId)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
