import { Redis } from "@upstash/redis";
import jwt from "jsonwebtoken";

const redis = Redis.fromEnv();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret_change_me";
const ADMIN_EMAIL = "root@api.qcyblog.dpdns.org";

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 验证 JWT
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  let decoded: any;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  // 2. 校验管理员权限
  if (decoded.email !== ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Forbidden: Admin only' });
  }

  // 3. 获取所有用户
  const userKeys = await redis.keys('user:*');
  const users = [];

  for (const uKey of userKeys) {
    const email = uKey.replace('user:', '');
    // 获取用户的 API Key
    const apiKey = await redis.get(`user_key:${email}`);
    
    let used = 0;
    if (apiKey) {
      const usedStr = await redis.get(`usage:${apiKey}:daily`);
      used = usedStr ? parseInt(usedStr as string, 10) : 0;
    }

    users.push({
      email,
      apiKey: apiKey || '未生成',
      used
    });
  }

  res.status(200).json({ users });
}