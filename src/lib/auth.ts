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
  await redis.hincrby(`apikey:${key}`, 'used', 1);
}