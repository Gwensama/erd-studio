import { googleClientId, json, readJson, sessionCookie, verifyGoogle } from './_lib.js';

export async function POST(request) {
  const clientId = googleClientId();
  if (!clientId) return json({ error: 'config' }, 503);
  const body = await readJson(request, 10_000);
  if (typeof body?.credential !== 'string') return json({ error: 'request' }, 400);
  let user;
  try { user = await verifyGoogle(body.credential, clientId); } catch { return json({ error: 'google' }, 401); }
  return json({ user }, 200, { 'Set-Cookie': await sessionCookie(user.sub) });
}
