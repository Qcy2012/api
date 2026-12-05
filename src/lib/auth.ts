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
  const user: any = await redis.hgetall(`apikey:${key}`);
  
  if (!user || !user.email) {
    return { valid: false, error: 'Invalid API Key' };
  }

  let limit = 200; // 普通用户每天 200 次
  // if (user.tier === 'pro') limit = 10000;

  // 读取当天的使用量
  const usageKey = `usage:${key}:daily`;
  const usedStr = await redis.get(usageKey);
  const used = usedStr ? parseInt(usedStr as string, 10) : 0;

  if (used >= limit) {
    return { valid: false, error: 'Daily quota exceeded. Please wait for reset.' };
  }

  return { valid: true, email: user.email, tier: user.tier, limit, used, key };
}

export async function consumeQuota(key: string) {
  const usageKey = `usage:${key}:daily`;
  
  // 增加计数
  const newCount = await redis.incr(usageKey);
  
  // 设置每天早上 0 点（北京时间）过期
  if (newCount === 1) {
    const now = new Date();
    const beijingOffset = 8 * 60 * 60 * 1000;
    const beijingNow = new Date(now.getTime() + beijingOffset);
    
    const nextBeijingMidnight = new Date(beijingNow);
    nextBeijingMidnight.setUTCHours(24, 0, 0, 0); 
    
    const secondsUntilMidnight = Math.floor((nextBeijingMidnight.getTime() - beijingNow.getTime()) / 1000);
    
    // 设置过期时间
    await redis.expire(usageKey, secondsUntilMidnight);
  }
}