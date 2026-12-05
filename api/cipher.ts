import { mathNative } from '../src/native/index';
import { authenticate, consumeQuota } from '../src/lib/auth';
import { evalRatelimit } from '../src/lib/rate-limit';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 限流
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'anonymous';
  try {
    const { success } = await evalRatelimit.limit(ip);
    if (!success) return res.status(429).json({ error: 'Too many requests.' });
  } catch (err) {
    console.error('Rate limit failed:', err);
  }

  // 2. 鉴权
  const user = await authenticate(req);
  if (!user.valid) return res.status(401).json({ error: user.error });

  // 3. 参数校验
  const text = req.query.text as string;
  const shift = parseInt(req.query.shift as string, 10);
  if (!text || isNaN(shift)) {
    return res.status(400).json({ error: 'text and shift are required' });
  }

  // 4. 执行
  const { result, backend } = mathNative.caesarCipher(text, shift);

  // 5. 扣额度
  await consumeQuota(user.key!);

  // 6. 返回
  res.status(200).json({ 
    input: text, 
    shift, 
    result, 
    backend,
    _meta: {
      remaining_quota: Math.max(0, user.limit! - user.used! - 1),
      reset_at: "00:00:00",
      tier: user.tier
    }
  });
}