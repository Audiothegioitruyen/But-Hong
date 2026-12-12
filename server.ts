import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Đọc Firebase Web API Key từ firebase-applet-config.json để xác thực token của từng tài khoản Google
function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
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
  if (!idToken) {
    throw new Error('Token tài khoản Google không hợp lệ.');
  }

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

// Khởi tạo Gemini AI Client phía Server
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Chưa thiết lập GEMINI_API_KEY trên máy chủ!');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
};

// Bảo vệ hạn mức GEMINI_API_KEY của chủ ứng dụng: giới hạn số lượt gọi theo từng tài khoản Google
const DAILY_AI_LIMIT_PER_USER = Math.max(5, Number(process.env.DAILY_AI_LIMIT_PER_USER) || 50);
const MINUTE_AI_LIMIT_PER_USER = 8;

interface UserUsageRecord {
  minuteTimestamps: number[];
  dayKey: string;
  dayCount: number;
}
const userUsageMap = new Map<string, UserUsageRecord>();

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

// API Endpoint chính: Xác thực đúng token tài khoản Google của từng người dùng trước khi sinh văn bản
app.post('/api/generate', async (req: Request, res: Response) => {
  try {
    const authUser = await verifyGoogleUserToken(req.headers.authorization);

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

    const { systemInstruction, prompt, responseMimeType } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Thiếu nội dung prompt yêu cầu!' });
    }

    const ai = getGeminiClient();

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

    const generatedText = response.text || '';
    return res.json({
      success: true,
      text: generatedText,
      userId: authUser.uid
    });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Lỗi không xác định khi gọi AI!';
    const isAuthError =
      errorMsg.includes('token') ||
      errorMsg.includes('đăng nhập') ||
      errorMsg.includes('xác minh');
    return res.status(isAuthError ? 401 : 500).json({
      success: false,
      error: errorMsg
    });
  }
});

// Chế độ Dev (tích hợp Vite) hoặc Production (phục vụ dist)
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false
      },
      appType: 'spa'
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patchedCode = result.code
          .replace('transport.connect(createHMRHandler(handleMessage));', '/* hmr disabled */')
          .replace('else throw new SendBeforeConnectError("send was called before connect");', 'else return;');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        return res.send(patchedCode);
      } catch {
        return next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`);
  });
}

startServer();
