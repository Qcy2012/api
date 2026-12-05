import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();

export interface UserInfo {
  valid: boolean;
  error?: string;
  email?: string;
  tier?: string;
  limit?: number;
  used?: number;
  key?: string;
}

export async function authenticate(req: any): Promise<UserInfo> {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' };
  }

  const key = authHeader.split(' ')[1];
  
  // 从 Redis 获取用户信息
  const user: any = await redis.hgetall(`apikey:${key}`);
  
  if (!user || !user.email) {
    return { valid: false, error: 'Invalid API Key' };
  }

  const limit = parseInt(user.limit || '100', 10);
  const used = parseInt(user.used || '0', 10);

  if (used >= limit) {
    return { valid: false, error: 'Quota exceeded for this billing cycle' };
  }

  return { 
    valid: true, 
    email: user.email,
    tier: user.tier,
    limit,
    used,
    key
  };
}

// 扣除额度的辅助函数
export async function consumeQuota(key: string) {
  const usageKey = `usage:${key}:daily`;
  
  // 使用 INCR 增加计数
  const newCount = await redis.incr(usageKey);
  
  // 如果是该 Key 今天的第一次请求，设置过期时间到下一个北京时间 0:00
  if (newCount === 1) {
    const now = new Date();
    // 创建一个表示“当前北京时间”的 Date 对象
    // 因为 Date 底层是 UTC，我们加上 8 小时偏移来对齐北京时间
    const beijingOffset = 8 * 60 * 60 * 1000;
    const beijingNow = new Date(now.getTime() + beijingOffset);
    
    // 获取下一个北京时间的 0点
    const nextBeijingMidnight = new Date(beijingNow);
    nextBeijingMidnight.setUTCHours(24, 0, 0, 0); // 这里的 UTC 指代刚才偏移后的时间，24 代表明天 0 点
    
    // 计算距离下一个 0 点还有多少秒
    const secondsUntilMidnight = Math.floor((nextBeijingMidnight.getTime() - beijingNow.getTime()) / 1000);
    
    // 设置 Redis 过期时间
    await redis.expire(usageKey, secondsUntilMidnight);
  }
}