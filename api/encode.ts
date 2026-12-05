import { encodeWebP } from '../src/native/webp';
import { authenticate, consumeQuota } from '../src/lib/auth';
import { evalRatelimit } from '../src/lib/rate-limit';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. 限流
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'anonymous';
  try {
    const { success } = await evalRatelimit.limit(ip);
    if (!success) return res.status(429).json({ error: 'Too many requests.' });
  } catch (err) {
    console.error('Rate limit failed:', err);
  }

  // 2. 鉴权
  const user = await authenticate(req);
  if (!user.valid) return res.status(401).json({ error: user.error });

  // 3. 方法及参数校验
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { base64, width, height, quality = 75 } = req.body || {};
  if (!base64 || !width || !height) {
    return res.status(400).json({ error: 'base64, width, height are required' });
  }

  try {
    const rgba = Buffer.from(base64, 'base64');
    const expected = width * height * 4;
    
    if (rgba.length !== expected) {
      return res.status(400).json({ 
        error: `RGBA data length mismatch: got ${rgba.length}, expected ${expected}` 
      });
    }

    // 4. 执行 WASM 编码
    const webpData = encodeWebP(rgba, width, height, quality);
    if (!webpData) throw new Error('Encoding failed');

    // 5. 扣除额度
    await consumeQuota(user.key!);

    // 6. 返回
    res.status(200).json({
      size: webpData.length,
      webpBase64: Buffer.from(webpData).toString('base64'),
      backend: 'wasm',
      _meta: {
        remaining_quota: Math.max(0, user.limit! - user.used! - 1),
        reset_at: "00:00:00",
        tier: user.tier
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}