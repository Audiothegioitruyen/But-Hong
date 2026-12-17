import { GoogleGenAI, ThinkingLevel } from '@google/genai';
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

export const maxDuration = 60;

const MODEL_CANDIDATES = [
  { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW }
] as const;

function isTransientAIError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function formatFriendlyAIError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Lỗi xử lý AI trên máy chủ.';
  const lower = raw.toLowerCase();
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand')
  ) {
    return 'Máy chủ AI đang quá tải tạm thời (503). Vui lòng bấm thử lại sau vài giây!';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return 'Khóa API Gemini đang chạm giới hạn lượt gọi (429). Vui lòng đợi khoảng 30 giây rồi thử lại.';
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return 'Kết nối tới AI phản hồi quá lâu. Vui lòng thử lại hoặc chọn độ dài ngắn hơn!';
  }
  return raw;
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

    const { systemInstruction, prompt, responseMimeType, stream } = req.body || {};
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
        timeout: 25000,
        retryOptions: {
          attempts: 1
        },
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const buildConfig = (thinkingLevel: ThinkingLevel) => ({
      systemInstruction:
        systemInstruction || 'Bạn là trợ lý viết tiểu thuyết tiếng Việt chuyên nghiệp.',
      thinkingConfig: {
        thinkingLevel
      },
      ...(responseMimeType === 'application/json'
        ? { responseMimeType: 'application/json' }
        : {})
    });

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }

      const sendEvent = (payload: Record<string, unknown>) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      };

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) {
          res.write(': ping\n\n');
        }
      }, 3500);

      try {
        sendEvent({
          type: 'status',
          message: 'Đã kết nối AI. Đang đọc bối cảnh và chuẩn bị sáng tạo...'
        });

        let fullText = '';
        let lastError: unknown = null;

        for (let idx = 0; idx < MODEL_CANDIDATES.length; idx++) {
          const candidate = MODEL_CANDIDATES[idx];
          try {
            if (idx > 0) {
              sendEvent({
                type: 'status',
                message: 'Luồng AI chính đang bận, tự động chuyển sang luồng dự phòng...'
              });
            }

            const responseStream = await ai.models.generateContentStream({
              model: candidate.model,
              contents: prompt,
              config: buildConfig(candidate.thinkingLevel)
            });

            let startedWriting = false;

            for await (const chunk of responseStream) {
              const chunkText = chunk.text || '';
              if (chunkText) {
                if (!startedWriting) {
                  startedWriting = true;
                  sendEvent({
                    type: 'status',
                    message: 'AI đang trả kết quả trực tiếp...'
                  });
                }
                fullText += chunkText;
                sendEvent({ type: 'chunk', text: chunkText });
              }
            }

            if (fullText.trim()) {
              lastError = null;
              break;
            }
          } catch (candidateErr) {
            lastError = candidateErr;
            if (fullText.trim() || !isTransientAIError(candidateErr) || idx === MODEL_CANDIDATES.length - 1) {
              throw candidateErr;
            }
          }
        }

        if (!fullText.trim()) {
          if (lastError) throw lastError;
          sendEvent({
            type: 'error',
            error: 'AI không phản hồi nội dung văn bản. Vui lòng thử lại!'
          });
        } else {
          sendEvent({
            type: 'done',
            text: fullText,
            userId: authUser.uid
          });
        }
      } catch (streamErr: unknown) {
        sendEvent({ type: 'error', error: formatFriendlyAIError(streamErr) });
      } finally {
        clearInterval(heartbeat);
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    let finalResponseText = '';
    let lastErr: unknown = null;
    for (let idx = 0; idx < MODEL_CANDIDATES.length; idx++) {
      const candidate = MODEL_CANDIDATES[idx];
      try {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: prompt,
          config: buildConfig(candidate.thinkingLevel)
        });
        finalResponseText = response.text || '';
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        if (!isTransientAIError(err) || idx === MODEL_CANDIDATES.length - 1) {
          throw err;
        }
      }
    }
    if (lastErr) throw lastErr;

    return res.status(200).json({
      success: true,
      text: finalResponseText,
      userId: authUser.uid
    });
  } catch (error: unknown) {
    console.error('Vercel API error:', error);
    const rawMsg = error instanceof Error ? error.message : 'Lỗi xử lý AI trên Vercel';
    const isAuthError =
      rawMsg.includes('token') ||
      rawMsg.includes('đăng nhập') ||
      rawMsg.includes('xác minh');
    const friendlyMsg = isAuthError ? rawMsg : formatFriendlyAIError(error);
    if (res.headersSent) {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: friendlyMsg })}\n\n`);
        res.end();
      }
      return;
    }
    return res.status(isAuthError ? 401 : 500).json({
      success: false,
      error: friendlyMsg
    });
  }
}
