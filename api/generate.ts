import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return cfg.apiKey || null;
    }
  } catch {
    // ignore
  }
  return process.env.FIREBASE_API_KEY || null;
}

async function verifyGoogleUserToken(authHeader?: string): Promise<{ uid: string; email?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Thiếu token xác thực của tài khoản Google.');
  }
  const idToken = authHeader.slice(7).trim();
  const firebaseApiKey = getFirebaseApiKey();
  if (!firebaseApiKey) {
    throw new Error('Máy chủ chưa cấu hình khóa xác thực Firebase.');
  }

  const verifyResp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  );

  if (!verifyResp.ok) {
    throw new Error('Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!');
  }

  const data = (await verifyResp.json()) as { users?: Array<{ localId: string; email?: string }> };
  const verifiedUser = data.users?.[0];
  if (!verifiedUser?.localId) {
    throw new Error('Không xác minh được tài khoản Google.');
  }

  return { uid: verifiedUser.localId, email: verifiedUser.email };
}

const DAILY_AI_LIMIT_PER_USER = Math.max(5, Number(process.env.DAILY_AI_LIMIT_PER_USER) || 50);
const MINUTE_AI_LIMIT_PER_USER = 8;
const userUsageMap = new Map<string, { minuteTimestamps: number[]; dayKey: string; dayCount: number }>();

function checkAndConsumeUserQuota(uid: string): { allowed: boolean; message?: string } {
  const now = Date.now();
  const dayKey = new Date(now).toISOString().slice(0, 10);
  const existing = userUsageMap.get(uid) || { minuteTimestamps: [], dayKey, dayCount: 0 };

  if (existing.dayKey !== dayKey) {
    existing.dayKey = dayKey;
    existing.dayCount = 0;
  }

  existing.minuteTimestamps = existing.minuteTimestamps.filter((ts) => now - ts < 60_000);

  if (existing.minuteTimestamps.length >= MINUTE_AI_LIMIT_PER_USER) {
    userUsageMap.set(uid, existing);
    return {
      allowed: false,
      message: 'Bạn thao tác hơi nhanh. Vui lòng đợi khoảng 1 phút rồi gọi AI tiếp nhé!'
    };
  }

  if (existing.dayCount >= DAILY_AI_LIMIT_PER_USER) {
    userUsageMap.set(uid, existing);
    return {
      allowed: false,
      message: `Bạn đã dùng hết ${DAILY_AI_LIMIT_PER_USER} lượt AI trong ngày hôm nay. Hạn mức sẽ tự động làm mới vào ngày mai.`
    };
  }

  existing.minuteTimestamps.push(now);
  existing.dayCount += 1;
  userUsageMap.set(uid, existing);
  return { allowed: true };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Phương thức không được hỗ trợ' });
  }

  try {
    const authUser = await verifyGoogleUserToken(req.headers?.authorization);

    const allowedEmailsRaw = process.env.ALLOWED_AI_EMAILS;
    if (allowedEmailsRaw && allowedEmailsRaw.trim()) {
      const allowedSet = new Set(
        allowedEmailsRaw
          .split(',')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      );
      if (!authUser.email || !allowedSet.has(authUser.email.toLowerCase())) {
        return res.status(403).json({
          success: false,
          error: 'Tài khoản Google này chưa nằm trong danh sách được cấp quyền dùng AI.'
        });
      }
    }

    const quota = checkAndConsumeUserQuota(authUser.uid);
    if (!quota.allowed) {
      return res.status(429).json({
        success: false,
        error: quota.message
      });
    }

    const { systemInstruction, prompt, responseMimeType } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trong biến môi trường Vercel.'
      });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Thiếu nội dung prompt yêu cầu' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build-vercel'
        }
      }
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          systemInstruction || 'Bạn là trợ lý viết tiểu thuyết tiếng Việt chuyên nghiệp.',
        ...(responseMimeType === 'application/json'
          ? { responseMimeType: 'application/json' }
          : {})
      }
    });

    return res.status(200).json({
      success: true,
      text: response.text || '',
      userId: authUser.uid
    });
  } catch (error: unknown) {
    console.error('Vercel API error:', error);
    const errorMsg = error instanceof Error ? error.message : 'Lỗi xử lý AI trên Vercel';
    const isAuthError =
      errorMsg.includes('token') ||
      errorMsg.includes('đăng nhập') ||
      errorMsg.includes('xác minh');
    return res.status(isAuthError ? 401 : 500).json({
      success: false,
      error: errorMsg
    });
  }
}
