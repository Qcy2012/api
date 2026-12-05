import { evalRatelimit } from '../src/lib/rate-limit';
import { runSandboxedLua } from '../src/native/sandbox';
import { authenticate, consumeQuota } from '../src/lib/auth';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 鉴权与额度校验
  const user = await authenticate(req);
  if (!user.valid) {
    return res.status(401).json({ error: user.error });
  }

  // 2. 基础 IP 限流 (防刷)
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'anonymous';
  const { success } = await evalRatelimit.limit(ip);
  if (!success) {
    return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }

  // 3. 业务逻辑
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code } = req.body || {};
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'code is required' });
  }

  // 4. 执行代码
  const result = await runSandboxedLua(code);
  
  // 5. 成功后扣除额度
  if (result.ok) {
    await consumeQuota(user.key!);
  }

  // 6. 返回结果及剩余额度
  res.status(result.ok ? 200 : 400).json({
    ...result,
    _meta: {
      remaining_quota: user.limit! - user.used! - 1,
      tier: user.tier
    }
  });
}