import { Story, Character, AIActionOptions } from '../types/story';
import { buildSystemPrompt, buildUserPrompt } from './geminiPrompt';
import { getCurrentUserToken } from './firebase';

export interface GenerateStoryResponse {
  success: boolean;
  text?: string;
  error?: string;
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

function parseJsonSafely<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function callGenerateApi(payload: {
  systemInstruction: string;
  prompt: string;
  action: string;
  responseMimeType?: 'application/json';
}): Promise<string> {
  const token = await getCurrentUserToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập bằng tài khoản Google để sử dụng trợ lý AI.');
  }

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Yêu cầu thất bại với mã lỗi HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.text) {
      throw new Error('AI không phản hồi nội dung văn bản. Vui lòng thử lại!');
    }

    return data.text.trim();
  } catch (err: unknown) {
    console.error('Lỗi gọi API AI:', err);
    const msg = err instanceof Error ? err.message : 'Không thể kết nối đến máy chủ AI.';
    throw new Error(msg);
  }
}

export async function requestAIGeneration(
  story: Story,
  currentChapterContent: string,
  options: AIActionOptions
): Promise<string> {
  const systemInstruction = buildSystemPrompt(story);
  const userContent = buildUserPrompt(story, currentChapterContent, options);

  return callGenerateApi({
    systemInstruction,
    prompt: userContent,
    action: options.action
  });
}

export async function requestCharacterSuggestions(
  story: Story,
  userHint?: string
): Promise<SuggestedCharacterItem[]> {
  const existingNames = story.characters.map((c: Character) => c.name).filter(Boolean).join(', ');

  const systemInstruction =
    'Bạn là chuyên gia xây dựng nhân vật tiểu thuyết tiếng Việt. Luôn trả về đúng JSON hợp lệ, sáng tạo tên nhân vật hay, tự nhiên, tránh trùng lặp tên có sẵn.';

  const prompt = `Hãy gợi ý 3 nhân vật tiểu thuyết tiếng Việt mới mẻ, có chiều sâu và phù hợp với thông tin dưới đây (nếu tác giả chưa nhập thông tin, hãy tự do sáng tạo dàn nhân vật hấp dẫn để bắt đầu truyện):
- Tên truyện hiện tại: ${story.title || '(Chưa có)'}
- Thể loại: ${story.genre || '(Chưa xác định - tự chọn thể loại hấp dẫn)'}
- Tóm tắt truyện: ${story.synopsis || '(Chưa có)'}
- Nhân vật đã có (KHÔNG trùng tên): ${existingNames || 'Chưa có'}
- Mong muốn thêm của tác giả: ${userHint?.trim() || 'Tạo bộ nhân vật chính/phụ có xung đột thú vị, dễ khai thác truyện dài'}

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

  const raw = await callGenerateApi({
    systemInstruction,
    prompt,
    action: 'suggest_characters',
    responseMimeType: 'application/json'
  });

  const parsed = parseJsonSafely<{ characters?: SuggestedCharacterItem[] }>(raw);
  if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) {
    throw new Error('Không nhận được danh sách nhân vật gợi ý. Vui lòng thử lại!');
  }
  return parsed.characters;
}

export async function requestPlotSuggestions(
  story: Story,
  userHint?: string
): Promise<SuggestedPlotIdea> {
  const charactersSummary = story.characters
    .map((c) => `${c.name} (${c.role}: ${c.traits})`)
    .join('; ');

  const systemInstruction =
    'Bạn là biên kịch và nhà văn tiểu thuyết tiếng Việt giàu kinh nghiệm. Luôn trả về đúng JSON hợp lệ với ý tưởng cốt truyện mạch lạc, giàu xung đột và dễ viết tiếp.';

  const prompt = `Hãy gợi ý một khung cốt truyện & bối cảnh hoàn chỉnh bằng tiếng Việt cho tác phẩm dưới đây (nếu tác giả chưa có ý tưởng gì, hãy tự sáng tạo trọn vẹn từ đầu một ý tưởng lôi cuốn):
- Tên truyện hiện tại: ${story.title || '(Chưa có)'}
- Thể loại hiện tại: ${story.genre || '(Chưa có)'}
- Giọng văn hiện tại: ${story.tone || '(Chưa có)'}
- Nhân vật hiện có: ${charactersSummary || '(Chưa có nhân vật)'}
- Ý tưởng / chủ đề mong muốn: ${userHint?.trim() || 'Tác giả chưa có ý tưởng nào, hãy gợi ý một ý tưởng tiểu thuyết cuốn hút, dễ triển khai'}

Trả về JSON theo đúng cấu trúc:
{
  "title": "Tên truyện gợi ý ấn tượng",
  "genre": "Thể loại rõ ràng (VD: Trinh thám / Tâm lý, Ngôn tình / Đô thị, Huyền huyễn...)",
  "tone": "Giọng văn chủ đạo",
  "synopsis": "Tóm tắt cốt truyện tổng quan (3-5 câu nêu rõ nhân vật, biến cố mở đầu và xung đột chính)",
  "pastEventsSummary": "Bối cảnh tiền đề đã xảy ra trước chương 1 (2-3 câu)",
  "currentArcGoal": "Mục tiêu cụ thể của Chương 1 / Hồi mở đầu để tác giả bắt tay vào viết ngay",
  "worldRules": "Quy tắc bối cảnh, không gian, thời đại hoặc luật lệ đặc biệt của thế giới truyện"
}`;

  const raw = await callGenerateApi({
    systemInstruction,
    prompt,
    action: 'suggest_plot',
    responseMimeType: 'application/json'
  });

  const parsed = parseJsonSafely<SuggestedPlotIdea>(raw);
  if (!parsed || !parsed.synopsis) {
    throw new Error('Không nhận được gợi ý cốt truyện hợp lệ. Vui lòng thử lại!');
  }
  return parsed;
}
