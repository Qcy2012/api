import { runSandboxedLua } from '../src/native/sandbox';
import { authenticate, consumeQuota } from '../src/lib/auth';
// 记得引入 redis
import { Redis } from "@upstash/redis";
const redis = Redis.fromEnv();
// 引入之前写的限流 (如果你还没删的话)
import { evalRatelimit } from '../src/lib/rate-limit'; 

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 鉴权与额度校验
  const user = await authenticate(req);
  if (!user.valid) {
    return res.status(401).json({ error: user.error });
  }

  // 2. 基础 IP 限流
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'anonymous';
  const { success } = await evalRatelimit.limit(ip);
  if (!success) {
    return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code } = req.body || {};
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'code is required' });
  }

  // 3. 执行代码
  const result = await runSandboxedLua(code);
  
  // 4. 成功后扣除额度
  if (result.ok) {
    await consumeQuota(user.key!);
  }

  // 5. 获取距离重置还有多少秒
  const ttl = await redis.ttl(`usage:${user.key}:daily`);

  // 计算具体的重置时间点 (当前时间 + 剩余秒数)
  const resetTime = new Date(Date.now() + (ttl > 0 ? ttl : 86400) * 1000);
  
  // 格式化输出为 "HH:mm:ss" 格式（基于 UTC+8 北京时间）
  const beijingResetTime = new Date(resetTime.getTime() + 8 * 60 * 60 * 1000)
                            .toISOString()
                            .slice(11, 19);

  res.status(result.ok ? 200 : 400).json({
    ...result,
    _meta: {
      remaining_quota: Math.max(0, user.limit! - user.used! - 1),
      reset_at: beijingResetTime, // 改为直接返回具体时间 "00:00:00"
      tier: user.tier
    }
  });
}