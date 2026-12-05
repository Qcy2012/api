import { runSandboxedLua } from '../src/native/sandbox';
import { authenticate, consumeQuota } from '../src/lib/auth';
import { evalRatelimit } from '../src/lib/rate-limit';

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

  // 3. 方法校验
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 4. 参数校验
  const { code } = req.body || {};
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'code is required' });
  }
  if (code.length > 10000) {
    return res.status(400).json({ error: 'code too long (max 10000 chars)' });
  }

  // 5. 执行代码
  const result = await runSandboxedLua(code);
  
  // 6. 成功后扣除额度
  if (result.ok) {
    await consumeQuota(user.key!);
  }

  // 7. 返回结果及剩余额度
  res.status(result.ok ? 200 : 400).json({
    ...result,
    _meta: {
      remaining_quota: Math.max(0, user.limit! - user.used! - 1),
      reset_at: "00:00:00",
      tier: user.tier
    }
  });
}