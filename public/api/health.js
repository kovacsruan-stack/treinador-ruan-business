export default function handler(req, res) {
  const started = Date.now();
  const commit = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || null;
  const body = { ok: true, service: 'treinador-ruan-business', commit, env: process.env.VERCEL_ENV || 'unknown', ts: new Date().toISOString() };
  console.log(JSON.stringify({ level: 'info', event: 'health_check', method: req.method, commit, env: body.env, durationMs: Date.now() - started }));
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(body);
}
