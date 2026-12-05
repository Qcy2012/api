import { mathNative } from '../src/native/index';
import { authenticate, consumeQuota } from '../src/lib/auth';
import { evalRatelimit } from '../src/lib/rate-limit';
import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 限流
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'anonymous';
  try {
    const { success } = await evalRatelimit.limit(ip);
    if (!success) return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  } catch (err) {
    console.error('Rate limit failed:', err);
  }

  // 2. 鉴权
  const user = await authenticate(req);
  if (!user.valid) {
    return res.status(401).json({ error: user.error });
  }

  // 3. 参数校验
  const nStr = req.query.n as string;
  if (!nStr) {
    return res.status(400).json({ error: 'n is required' });
  }

  const n = parseInt(nStr, 10);
  if (isNaN(n) || n < 0) {
    return res.status(400).json({ error: 'n must be a non-negative integer' });
  }

  // 4. 执行计算
  const { result, backend } = mathNative.heavyCompute(nStr);

  // 5. 扣除额度
  await consumeQuota(user.key!);

  // 6. 返回结果及剩余额度
  res.status(200).json({ 
    input: n, 
    result: result, 
    backend,
    _meta: {
      remaining_quota: Math.max(0, user.limit! - user.used! - 1),
      reset_at: "00:00:00",
      tier: user.tier
    }
  });
}