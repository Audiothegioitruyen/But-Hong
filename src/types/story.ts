export interface Character {
  id: string;
  name: string;
  pronouns: string; // Đại từ xưng hô, ví dụ: "hắn - nàng", "ta - sư muội", "tôi - em"
  traits: string; // Tính cách, ngoại hình, võ công, phong thái
  role: string; // Vai trò: Nhân vật chính, Phản diện, Bạn đồng hành, Sư phụ, v.v.
  relationship: string; // Mối quan hệ với các nhân vật khác
  notes?: string; // Ghi chú đặc biệt (điểm yếu, bí mật)
}

export interface PlotLore {
  pastEventsSummary: string; // Tóm tắt diễn biến đã qua để AI không quên
  currentArcGoal: string; // Mục tiêu của hồi/chương hiện tại
  resolvedEvents: string; // Những tình tiết đã giải quyết (AI KHÔNG ĐƯỢC lặp lại)
  worldRules: string; // Thiết lập thế giới (tu tiên, phép thuật, bối cảnh lịch sử, cấm kỵ)
}

export interface Chapter {
  id: string;
  storyId: string;
  order: number;
  title: string;
  content: string;
  wordCount: number;
  updatedAt: number;
  createdAt: number;
}

export interface Story {
  id: string;
  title: string;
  genre: string; // Tiên hiệp, Ngôn tình, Trinh thám, Kinh dị, Đô thị, Huyền huyễn, v.v.
  tone: string; // Hào hùng, Sâu lắng, Hài hước ngọt ngào, U tối rùng rợn, v.v.
  synopsis: string; // Tóm tắt ngắn gọn
  authorNotes?: string; // Ghi chú & quy tắc bắt buộc khi thiết lập (mọi gợi ý AI & viết truyện phải tuân theo)
  characters: Character[];
  plotLore: PlotLore;
  activeChapterId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AIActionOptions {
  action: 'continue' | 'rewrite' | 'expand' | 'brainstorm' | 'dialogue';
  selectedText?: string;
  customInstruction?: string;
  length?: 'short' | 'medium' | 'long';
  needsAutoTitle?: boolean;
  existingChapterTitles?: string[];
}

export interface ToastMessage {
  id: string;
  type: 'warning' | 'error' | 'success' | 'info';
  message: string;
  detail?: string;
}

export interface FirebaseConfigState {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}
