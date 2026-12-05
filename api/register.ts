import { Redis } from "@upstash/redis";
import { randomBytes } from 'node:crypto';

const redis = Redis.fromEnv();

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Email is required' });

  // 生成 API Key
  const apiKey = 'sk_live_' + randomBytes(16).toString('hex');

  // 存入 Redis
  await redis.hset(`apikey:${apiKey}`, {
    email,
    tier: 'free',
    limit: 100, // 免费版 100 次
    used: 0,
    createdAt: Date.now()
  });

  res.status(200).json({ apiKey });
}