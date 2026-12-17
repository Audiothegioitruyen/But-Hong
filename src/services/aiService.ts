import { Story, Character, Chapter, AIActionOptions } from '../types/story';
import {
  buildSystemPrompt,
  buildUserPrompt,
  buildChaptersTimelineContext
} from './geminiPrompt';
import { getCurrentUserToken } from './firebase';

export interface GenerateStoryResponse {
  success: boolean;
  text?: string;
  error?: string;
}

export interface AIProgressEvent {
  status: string;
  partialText: string;
  wordCount: number;
  charCount: number;
}

export interface SuggestedCharacterItem {
  name: string;
  role: string;
  pronouns: string;
  traits: string;
  relationship: string;
  notes: string;
}

export interface SuggestedPlotIdea {
  title: string;
  genre: string;
  tone: string;
  synopsis: string;
  pastEventsSummary: string;
  currentArcGoal: string;
  worldRules: string;
}

function countWordsQuick(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function parseJsonSafely<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Dữ liệu gợi ý trả về chưa đúng định dạng. Vui lòng thử lại!');
  }
}

async function callGenerateApiStream(
  payload: {
    systemInstruction: string;
    prompt: string;
    action: string;
    responseMimeType?: 'application/json';
  },
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal
): Promise<string> {
  const token = await getCurrentUserToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập bằng tài khoản Google để sử dụng trợ lý AI.');
  }

  onProgress?.({
    status: 'Đang gửi yêu cầu tới máy chủ AI...',
    partialText: '',
    wordCount: 0,
    charCount: 0
  });

  try {
    let response = await fetch('/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ ...payload, stream: true }),
      signal
    });

    if (response.status === 502 || response.status === 503 || response.status === 504) {
      onProgress?.({
        status: 'Máy chủ đang bận, tự động kết nối lại...',
        partialText: '',
        wordCount: 0,
        charCount: 0
      });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ...payload, stream: true }),
        signal
      });
    }

    if (!response.ok) {
      const rawErr = await response.text().catch(() => '');
      let parsedErr: { error?: string } = {};
      try {
        parsedErr = JSON.parse(rawErr);
      } catch {
        // non-JSON response (e.g. Vercel gateway 503/504)
      }
      if (parsedErr.error) {
        throw new Error(parsedErr.error);
      }
      if (response.status === 503 || response.status === 504) {
        throw new Error(
          'Máy chủ AI trên Vercel đang phản hồi chậm hoặc quá tải (503). Hãy bấm thử lại hoặc chọn độ dài Ngắn/Vừa!'
        );
      }
      throw new Error(`Yêu cầu thất bại với mã lỗi HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream') || !response.body) {
      const data = await response.json();
      if (!data.text) {
        throw new Error('AI không phản hồi nội dung văn bản. Vui lòng thử lại!');
      }
      const trimmed = String(data.text).trim();
      onProgress?.({
        status: 'Đã hoàn tất!',
        partialText: trimmed,
        wordCount: countWordsQuick(trimmed),
        charCount: trimmed.length
      });
      return trimmed;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulatedText = '';
    let latestStatus = 'AI đang khởi động...';
    let finalDoneText = '';

    const processLine = (line: string) => {
      const trimmedLine = line.trim();
      if (!trimmedLine.startsWith('data:')) return;
      const jsonStr = trimmedLine.slice(5).trim();
      if (!jsonStr) return;

      let evt: { type?: string; message?: string; text?: string; error?: string };
      try {
        evt = JSON.parse(jsonStr);
      } catch {
        return;
      }

      if (evt.type === 'status' && evt.message) {
        latestStatus = evt.message;
        onProgress?.({
          status: latestStatus,
          partialText: accumulatedText,
          wordCount: countWordsQuick(accumulatedText),
          charCount: accumulatedText.length
        });
      } else if (evt.type === 'chunk' && evt.text) {
        accumulatedText += evt.text;
        onProgress?.({
          status: latestStatus,
          partialText: accumulatedText,
          wordCount: countWordsQuick(accumulatedText),
          charCount: accumulatedText.length
        });
      } else if (evt.type === 'done') {
        finalDoneText = evt.text || accumulatedText;
        onProgress?.({
          status: 'Hoàn tất!',
          partialText: finalDoneText,
          wordCount: countWordsQuick(finalDoneText),
          charCount: finalDoneText.length
        });
      } else if (evt.type === 'error') {
        throw new Error(evt.error || 'AI gặp lỗi trong quá trình phản hồi.');
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const block of parts) {
        for (const line of block.split('\n')) {
          processLine(line);
        }
      }
    }

    if (buffer.trim()) {
      for (const line of buffer.split('\n')) {
        processLine(line);
      }
    }

    const resultText = (finalDoneText || accumulatedText).trim();
    if (!resultText) {
      throw new Error('AI không phản hồi nội dung văn bản. Vui lòng thử lại!');
    }
    return resultText;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Đã dừng yêu cầu tạo AI.');
    }
    console.error('Lỗi gọi API AI:', err);
    const msg = err instanceof Error ? err.message : 'Không thể kết nối đến máy chủ AI.';
    throw new Error(msg);
  }
}

export async function requestAIGeneration(
  story: Story,
  currentChapterContent: string,
  options: AIActionOptions,
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal,
  chapters?: Chapter[],
  currentChapter?: Chapter
): Promise<string> {
  const systemInstruction = buildSystemPrompt(story, chapters, currentChapter?.id);
  const userContent = buildUserPrompt(story, currentChapterContent, options, currentChapter);

  return callGenerateApiStream(
    {
      systemInstruction,
      prompt: userContent,
      action: options.action
    },
    onProgress,
    signal
  );
}

export async function requestCharacterSuggestions(
  story: Story,
  userHint?: string,
  selectedGenres?: string[],
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal
): Promise<SuggestedCharacterItem[]> {
  const existingNames = story.characters.map((c: Character) => c.name).filter(Boolean).join(', ');
  const combinedGenres =
    selectedGenres && selectedGenres.length > 0
      ? selectedGenres.join(', ')
      : story.genre || '(Chưa xác định - tự chọn thể loại kết hợp hấp dẫn)';
  const setupNotes = story.authorNotes?.trim() || '';

  const systemInstruction = `${
    setupNotes
      ? `QUY TẮC TỐI THƯỢNG TỪ GHI CHÚ THIẾT LẬP CỦA TÁC GIẢ (BẮT BUỘC TUÂN THỦ 100%, MỌI GỢI Ý KHÔNG ĐƯỢC VI PHẠM):\n"""\n${setupNotes}\n"""\n\n`
      : ''
  }Bạn là chuyên gia xây dựng nhân vật tiểu thuyết tiếng Việt. Luôn trả về đúng JSON hợp lệ, sáng tạo tên nhân vật hay, tự nhiên, tránh trùng lặp tên có sẵn${
    setupNotes ? ' và tuyệt đối tuân thủ mọi yêu cầu trong GHI CHÚ THIẾT LẬP CỦA TÁC GIẢ.' : '.'
  }`;

  const prompt = `Hãy gợi ý 3 nhân vật tiểu thuyết tiếng Việt mới mẻ, có chiều sâu và dung hòa đúng các thể loại đã chọn bên dưới:
${
  setupNotes
    ? `- GHI CHÚ THIẾT LẬP BẮT BUỘC TUÂN THEO (ƯU TIÊN CAO NHẤT — KHÔNG ĐƯỢC LÀM TRÁI): ${setupNotes}\n`
    : ''
}- Tên truyện hiện tại: ${story.title || '(Chưa có)'}
- Các thể loại kết hợp (BẮT BUỘC PHỐI HỢP HÀI HÒA): ${combinedGenres}
- Tóm tắt truyện: ${story.synopsis || '(Chưa có)'}
- Nhân vật đã có (KHÔNG trùng tên): ${existingNames || 'Chưa có'}
- Định hướng thêm của tác giả: ${userHint?.trim() || 'Tạo bộ nhân vật chính/phụ có xung đột thú vị, phù hợp tổ hợp thể loại và ghi chú thiết lập đã chọn'}

Trả về JSON theo đúng cấu trúc:
{
  "characters": [
    {
      "name": "Họ và tên nhân vật",
      "role": "Một trong: Nhân vật chính | Nữ chính | Phản diện | Bạn đồng hành | Sư phụ / Tiền bối | Nhân vật phụ",
      "pronouns": "Cặp đại từ xưng hô quy chuẩn (VD: Tôi - Anh | Hắn - Nàng | Ta - Ngươi)",
      "traits": "Ngoại hình nổi bật & tính cách đặc trưng (2-3 câu ngắn)",
      "relationship": "Mối quan hệ với các nhân vật khác",
      "notes": "Bí mật, động cơ ẩn hoặc điểm yếu"
    }
  ]
}`;

  const raw = await callGenerateApiStream(
    {
      systemInstruction,
      prompt,
      action: 'suggest_characters',
      responseMimeType: 'application/json'
    },
    onProgress,
    signal
  );

  const parsed = parseJsonSafely<{ characters?: SuggestedCharacterItem[] }>(raw);
  if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) {
    throw new Error('Không nhận được danh sách nhân vật gợi ý. Vui lòng thử lại!');
  }
  return parsed.characters;
}

export async function requestPlotSuggestions(
  story: Story,
  userHint?: string,
  selectedGenres?: string[],
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal,
  chapters?: Chapter[]
): Promise<SuggestedPlotIdea> {
  const charactersSummary = story.characters
    .map((c) => `${c.name} (${c.role}: ${c.traits})`)
    .join('; ');
  const combinedGenres =
    selectedGenres && selectedGenres.length > 0
      ? selectedGenres.join(', ')
      : story.genre || '(Chưa có - tự kết hợp thể loại lôi cuốn)';
  const setupNotes = story.authorNotes?.trim() || '';
  const timelineDigest = buildChaptersTimelineContext(chapters, undefined, 5000);

  const systemInstruction = `${
    setupNotes
      ? `QUY TẮC TỐI THƯỢNG TỪ GHI CHÚ THIẾT LẬP CỦA TÁC GIẢ (BẮT BUỘC TUÂN THỦ 100%, MỌI GỢI Ý KHÔNG ĐƯỢC VI PHẠM):\n"""\n${setupNotes}\n"""\n\n`
      : ''
  }Bạn là biên kịch và nhà văn tiểu thuyết tiếng Việt giàu kinh nghiệm. Luôn trả về đúng JSON hợp lệ với ý tưởng cốt truyện mạch lạc, kết hợp nhuần nhuyễn mọi thể loại tác giả chọn, giàu xung đột, không lặp lại tình tiết đã viết từ Chương 1 về sau và dễ viết tiếp${
    setupNotes ? ', đồng thời TUYỆT ĐỐI tuân theo mọi quy tắc trong GHI CHÚ THIẾT LẬP CỦA TÁC GIẢ.' : '.'
  }`;

  const prompt = `Hãy gợi ý một khung cốt truyện & bối cảnh hoàn chỉnh bằng tiếng Việt cho tác phẩm dưới đây, kết hợp chặt chẽ tất cả thể loại tác giả đã chọn thành một định hướng viết thống nhất:
${
  setupNotes
    ? `- GHI CHÚ THIẾT LẬP BẮT BUỘC TUÂN THEO (ƯU TIÊN CAO NHẤT — KHÔNG ĐƯỢC LÀM TRÁI): ${setupNotes}\n`
    : ''
}- Tên truyện hiện tại: ${story.title || '(Chưa có)'}
- Tổ hợp thể loại mong muốn (BẮT BUỘC DUNG HÒA TẤT CẢ): ${combinedGenres}
- Giọng văn hiện tại: ${story.tone || '(Chưa có)'}
- Nhân vật hiện có: ${charactersSummary || '(Chưa có nhân vật)'}
${
  timelineDigest
    ? `- CÁC CHƯƠNG ĐÃ VIẾT TỪ CHƯƠNG 1 ĐẾN NAY (TỰ ĐỘNG LỌC — KHÔNG ĐƯỢC GỢI Ý TRÙNG LẶP):\n${timelineDigest}\n`
    : ''
}- Ý tưởng / định hướng thêm: ${userHint?.trim() || 'Tác giả chưa có ý tưởng cụ thể, hãy phác thảo một cốt truyện lôi cuốn dung hòa đúng các thể loại và ghi chú thiết lập ở trên'}

Trả về JSON theo đúng cấu trúc:
{
  "title": "Tên truyện gợi ý ấn tượng",
  "genre": "${selectedGenres && selectedGenres.length > 0 ? selectedGenres.join(', ') : 'Tổ hợp thể loại phù hợp'}",
  "tone": "Giọng văn chủ đạo phù hợp tổ hợp thể loại",
  "synopsis": "Tóm tắt cốt truyện tổng quan (3-5 câu nêu rõ nhân vật, biến cố mở đầu và xung đột chính dung hòa các thể loại)",
  "pastEventsSummary": "Bối cảnh tiền đề đã xảy ra trước chương 1 (2-3 câu)",
  "currentArcGoal": "Mục tiêu cụ thể của Chương 1 / Hồi mở đầu để tác giả bắt tay vào viết ngay",
  "worldRules": "Quy tắc bối cảnh, không gian, thời đại hoặc luật lệ đặc biệt của thế giới truyện"
}`;

  const raw = await callGenerateApiStream(
    {
      systemInstruction,
      prompt,
      action: 'suggest_plot',
      responseMimeType: 'application/json'
    },
    onProgress,
    signal
  );

  const parsed = parseJsonSafely<SuggestedPlotIdea>(raw);
  if (!parsed || !parsed.synopsis) {
    throw new Error('Không nhận được gợi ý cốt truyện hợp lệ. Vui lòng thử lại!');
  }
  return parsed;
}

export function isDefaultChapterTitle(title: string, order: number): boolean {
  const trimmed = (title || '').trim();
  if (!trimmed) return true;
  if (new RegExp(`^chương\\s+${order}\\s*$`, 'i').test(trimmed)) return true;
  if (/^chương\s+\d+\s*:\s*(tiêu đề mới|chưa đặt tên|chương mới|mới)\s*$/i.test(trimmed)) {
    return true;
  }
  if (/^(chương mới|tiêu đề mới|chưa đặt tên)\s*$/i.test(trimmed)) return true;
  return false;
}

export function formatChapterTitle(rawName: string, order: number): string {
  const cleanedName = rawName
    .replace(new RegExp(`^chương\\s+${order}\\s*[:\\-–.]?\\s*`, 'i'), '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();
  return `Chương ${order}: ${cleanedName || rawName.trim()}`;
}

export function extractAutoChapterTitleAndBody(
  rawText: string,
  order: number
): { suggestedTitle: string | null; body: string; isPendingHeader: boolean } {
  const trimmedStart = rawText.trimStart();
  const fullMatch = trimmedStart.match(
    /^\[\[TIÊU ĐỀ CHƯƠNG\s*:\s*([^\]]+)\]\][\r\n]*/i
  );
  if (fullMatch) {
    const suggestedTitle = formatChapterTitle(fullMatch[1], order);
    const body = trimmedStart.slice(fullMatch[0].length).replace(/^\n+/, '');
    return { suggestedTitle, body, isPendingHeader: false };
  }

  // Đang stream dở dòng [[TIÊU ĐỀ CHƯƠNG: ... chưa đóng ]]
  if (trimmedStart.startsWith('[') && !trimmedStart.includes(']]') && trimmedStart.length < 180) {
    return { suggestedTitle: null, body: '', isPendingHeader: true };
  }

  return { suggestedTitle: null, body: rawText, isPendingHeader: false };
}

export async function requestChapterTitleSuggestion(
  story: Story,
  chapter: Chapter,
  chapters: Chapter[],
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal
): Promise<string> {
  const sorted = [...chapters].sort((a, b) => a.order - b.order);
  const existingTitles = sorted
    .filter((c) => c.id !== chapter.id && c.title?.trim())
    .map((c) => `Chương ${c.order}: ${c.title}`)
    .join(' | ');
  const setupNotes = story.authorNotes?.trim() || '';
  const timelineDigest = buildChaptersTimelineContext(
    sorted.filter((c) => c.order < chapter.order),
    undefined,
    3000
  );
  const chapterExcerpt = (chapter.content || '').trim().slice(0, 3000);

  const systemInstruction = `${
    setupNotes
      ? `QUY TẮC TỐI THƯỢNG TỪ GHI CHÚ THIẾT LẬP CỦA TÁC GIẢ (BẮT BUỘC TUÂN THỦ):\n"""\n${setupNotes}\n"""\n\n`
      : ''
  }Bạn là biên tập viên tiểu thuyết tiếng Việt. Hãy đặt một tiêu đề chương ngắn gọn (3-8 từ), gợi hình, đúng giọng văn và tuyệt đối không trùng với tên các chương đã có. Trả về đúng JSON.`;

  const prompt = `Hãy đặt tên hay cho Chương ${chapter.order} của truyện "${story.title || 'Chưa đặt tên'}":
- Thể loại: ${story.genre || 'Tiểu thuyết'} | Giọng văn: ${story.tone || 'Tự nhiên'}
${setupNotes ? `- Ghi chú thiết lập bắt buộc: ${setupNotes}\n` : ''}- Tên các chương đã có (KHÔNG được trùng ý hoặc trùng từ khóa chính): ${existingTitles || 'Chưa có'}
- Mục tiêu chương hiện tại: ${story.plotLore?.currentArcGoal || '(Chưa ghi)'}
${timelineDigest ? `- Tóm lược các chương trước từ Chương 1:\n${timelineDigest}\n` : ''}- Nội dung hiện có của Chương ${chapter.order}:
"""
${chapterExcerpt || '(Chương mới chưa có nội dung - hãy đặt tên dựa trên mục tiêu chương, tóm tắt truyện và mạch diễn biến từ các chương trước)'}
"""

Trả về JSON theo đúng cấu trúc:
{
  "chapterName": "Tên ngắn gọn của chương (KHÔNG ghi chữ Chương ${chapter.order}: ở đầu)"
}`;

  const raw = await callGenerateApiStream(
    {
      systemInstruction,
      prompt,
      action: 'suggest_chapter_title',
      responseMimeType: 'application/json'
    },
    onProgress,
    signal
  );

  const parsed = parseJsonSafely<{ chapterName?: string; title?: string }>(raw);
  const rawName = (parsed.chapterName || parsed.title || '').trim();
  if (!rawName) {
    throw new Error('AI chưa nghĩ được tên chương phù hợp. Vui lòng thử lại!');
  }

  const cleanedName = rawName
    .replace(new RegExp(`^chương\\s+${chapter.order}\\s*[:\\-–.]?\\s*`, 'i'), '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();

  return `Chương ${chapter.order}: ${cleanedName || rawName}`;
}

export interface AntiRepetitionScanResult {
  pastEventsSummary: string;
  resolvedEvents: string;
}

export async function requestAntiRepetitionFilter(
  story: Story,
  chapters: Chapter[],
  onProgress?: (event: AIProgressEvent) => void,
  signal?: AbortSignal
): Promise<AntiRepetitionScanResult> {
  const sorted = [...chapters]
    .sort((a, b) => a.order - b.order)
    .filter((c) => c.content && c.content.trim().length > 0);

  if (sorted.length === 0) {
    throw new Error('Chưa có chương nào có nội dung để lọc từ Chương 1!');
  }

  const fullTimeline = buildChaptersTimelineContext(sorted, undefined, 14000);
  const setupNotes = story.authorNotes?.trim() || '';
  const existingResolved = story.plotLore?.resolvedEvents?.trim() || '';

  const systemInstruction = `${
    setupNotes
      ? `QUY TẮC THIẾT LẬP CỦA TÁC GIẢ:\n"""\n${setupNotes}\n"""\n\n`
      : ''
  }Bạn là Biên tập viên Khảo sát Cốt truyện (Continuity Editor). Nhiệm vụ của bạn là đọc xuyên suốt từ Chương 1 về sau để:
1. Tóm tắt mạch truyện liên tục từ Chương 1 đến chương mới nhất.
2. Liệt kê đầy đủ mọi tình huống, biến cố, manh mối, trận chiến, cuộc gặp gỡ hoặc nút thắt ĐÃ XẢY RA / ĐÃ GIẢI QUYẾT (lọc bỏ các mục trùng lặp, gộp gọn sạch sẽ) để AI tuyệt đối không viết trùng ở các chương tiếp theo.
Luôn trả về đúng JSON hợp lệ.`;

  const prompt = `Hãy quét và lọc toàn bộ diễn biến từ Chương 1 về sau của truyện "${story.title || 'Chưa đặt tên'}":

[DỮ LIỆU CÁC CHƯƠNG TỪ CHƯƠNG 1 ĐẾN NAY]:
${fullTimeline}

[GHI CHÚ CẤM LẶP HIỆN CÓ CỦA TÁC GIẢ (GIỮ LẠI CÁC Ý RIÊNG NẾU CHƯA TRÙNG)]:
${existingResolved || '(Chưa có)'}

Trả về JSON đúng cấu trúc sau:
{
  "pastEventsSummary": "Tóm tắt mạch diễn biến liên tục theo thứ tự Chương 1, Chương 2... đến chương mới nhất (ngắn gọn, rõ ràng, đầy đủ nhân vật & sự kiện chính)",
  "resolvedEvents": "Danh sách gạch đầu dòng (-) các tình tiết, biến cố, manh mối, màn đụng độ hoặc tình huống ĐÃ XẢY RA từ Chương 1 trở đi mà AI TUYỆT ĐỐI KHÔNG ĐƯỢC lặp lại (đã tự lọc bỏ các ý trùng nhau)"
}`;

  const raw = await callGenerateApiStream(
    {
      systemInstruction,
      prompt,
      action: 'extract_anti_repetition',
      responseMimeType: 'application/json'
    },
    onProgress,
    signal
  );

  const parsed = parseJsonSafely<Partial<AntiRepetitionScanResult>>(raw);
  if (!parsed.pastEventsSummary && !parsed.resolvedEvents) {
    throw new Error('Không lọc được dữ liệu cốt truyện. Vui lòng thử lại!');
  }

  return {
    pastEventsSummary: (parsed.pastEventsSummary || story.plotLore?.pastEventsSummary || '').trim(),
    resolvedEvents: (parsed.resolvedEvents || story.plotLore?.resolvedEvents || '').trim()
  };
}
