import { Redis } from "@upstash/redis";
import jwt from "jsonwebtoken";

const redis = Redis.fromEnv();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret_change_me";

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  // 检查用户是否已存在
  const existingUser = await redis.get(`user:${email}`);
  if (existingUser) {
    return res.status(400).json({ error: 'User already exists' });
  }

  // 保存用户信息（生产环境请务必用 bcrypt 加密密码，这里为了演示简化）
  await redis.set(`user:${email}`, { email, password, createdAt: Date.now() });

  // 生成 JWT
  const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: '7d' });

  res.status(200).json({ token, email });
}