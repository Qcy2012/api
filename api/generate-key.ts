import { Redis } from "@upstash/redis";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";

const redis = Redis.fromEnv();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret_change_me";

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  // 验证 JWT
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const token = authHeader.split(' ')[1];
  let decoded: any;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const email = decoded.email;

  // 查询用户是否有现成的 API Key
  let userApiKey = await redis.get(`user_key:${email}`);
  
  // 如果没有，生成一个新的并保存
  if (!userApiKey) {
    userApiKey = 'sk_live_' + randomBytes(16).toString('hex');
    await redis.set(`user_key:${email}`, userApiKey);
    await redis.hset(`apikey:${userApiKey}`, {
      email,
      tier: 'free',
      createdAt: Date.now()
    });
  }

  // 获取用户当前额度使用情况
  const usageKey = `usage:${userApiKey}:daily`;
  const usedStr = await redis.get(usageKey);
  const used = usedStr ? parseInt(usedStr as string, 10) : 0;

  res.status(200).json({ apiKey: userApiKey, used, limit: 200 });
}