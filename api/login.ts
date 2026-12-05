import { Redis } from "@upstash/redis";
import jwt from "jsonwebtoken";

const redis = Redis.fromEnv();
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret_change_me";

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user: any = await redis.get(`user:${email}`);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: '7d' });
  res.status(200).json({ token, email });
}