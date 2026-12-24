// đăng nhập bằng Google, hoặc bằng email và mật khẩu
import { googleClientId, guard, json, load, readJson, sessionCookie, update, verifyGoogle } from './_lib.js';
import { merge } from './sync.js';
import { accountPath, checkPassword, cleanEmail, hash, MINUTE, refund, signInAs, spend } from './_accounts.js';

/* tài khoản email đã có trước: mang theo sơ đồ từng lưu dưới mã Google, để không ai thấy mất bài */
async function bringAlong(from, to) {
  const old = await load(`users/${from}.json`);
  if (!old) return;
  await update(`users/${to}.json`, doc => {
    const before = doc || { boards: {}, gone: {} };
    const next = merge(before, Object.entries(old.boards).map(([id, b]) => ({ id, ...b })), old.gone);
    return JSON.stringify(next) === JSON.stringify(before) ? undefined : next;
  });
}

async function withGoogle(credential) {
  const clientId = googleClientId();
  if (!clientId) return json({ error: 'config' }, 503);
  let user;
  try { user = await verifyGoogle(credential, clientId); } catch { return json({ error: 'google' }, 401); }
  const { trusted, ...who } = user;
  // Gmail đã xác minh thì dùng chung sơ đồ với tài khoản email cùng địa chỉ
  const email = trusted && cleanEmail(who.email);
  if (email) {
    const account = await update(accountPath(email), a => a ? undefined : { email, name: who.name, sub: who.sub, created: Date.now() });
    if (account.sub !== who.sub) await bringAlong(who.sub, account.sub);
    who.sub = account.sub;
  }
  return json({ user: who }, 200, { 'Set-Cookie': await sessionCookie(who.sub) });
}

export const POST = guard(async request => {
  const body = await readJson(request, 10_000);
  if (typeof body?.credential === 'string') return withGoogle(body.credential);
  const email = cleanEmail(body?.email), password = body?.password;
  if (!email || typeof password !== 'string' || password.length > 200) return json({ error: 'request' }, 400);
  const quota = `rate/login-${hash(email)}.json`, wait = await spend(quota, 10, 15 * MINUTE);
  if (wait) return json({ error: 'locked', seconds: wait }, 429);
  const account = await load(accountPath(email));
  if (account && !account.password) return json({ error: 'nopass' }, 401);
  if (!account || !await checkPassword(password, account.password)) return json({ error: 'wrong' }, 401);
  await refund(quota, true); // đúng mật khẩu thì xoá số lần thử
  return signInAs(account);
});
