import { mathNative } from '../src/native/index';
import { authenticate, consumeQuota } from '../src/lib/auth';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const user = await authenticate(req);
  if (!user.valid) return res.status(401).json({ error: user.error });

  const text = req.query.text as string;
  if (!text) return res.status(400).json({ error: 'text is required' });

  const { result, backend } = mathNative.computeHash(text);
  await consumeQuota(user.key!);

  res.status(200).json({ 
    input: text, 
    hash: result, 
    backend,
    _meta: { remaining_quota: Math.max(0, user.limit! - user.used! - 1), reset_at: "00:00:00", tier: user.tier }
  });
}