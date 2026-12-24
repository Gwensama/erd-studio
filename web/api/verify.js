// kiểm mã 6 số rồi tạo tài khoản hoặc đổi mật khẩu; đúng thì đăng nhập luôn
import { timingSafeEqual } from 'node:crypto';
import { guard, json, readJson, sign, update } from './_lib.js';
import { accountPath, cleanEmail, goodPassword, hash, hashPassword, newSub, signInAs } from './_accounts.js';

const TRIES = 5;

export const POST = guard(async request => {
  const body = await readJson(request, 10_000);
  const email = cleanEmail(body?.email), purpose = body?.purpose, code = String(body?.code ?? '');
  if (!email || (purpose !== 'register' && purpose !== 'reset') || !/^\d{6}$/.test(code)) return json({ error: 'request' }, 400);
  if (purpose === 'reset' && !goodPassword(body.password)) return json({ error: 'request' }, 400);

  const path = `otp/${hash(email)}.json`;
  let record, state;
  // tính lượt thử trước khi so mã, để không ai dò được mã bằng cách gửi dồn dập
  await update(path, r => {
    if (!r || r.purpose !== purpose || Date.now() > r.expires) { state = 'expired'; return; }
    if (r.tries >= TRIES) { state = 'tries'; return; }
    record = r;
    return { ...r, tries: r.tries + 1 };
  });
  if (state === 'expired') return json({ error: 'expired' }, 400);
  if (state === 'tries') return json({ error: 'tries' }, 429);
  const right = timingSafeEqual(Buffer.from(record.code), Buffer.from(await sign(`${email}|${purpose}|${code}`)));
  if (!right) return json({ error: 'code', left: TRIES - record.tries - 1 }, 400);
  await update(path, r => ({ ...r, expires: 0, password: undefined })); // mã chỉ dùng một lần

  const password = purpose === 'register' ? record.password : await hashPassword(body.password);
  let taken = false;
  const account = await update(accountPath(email), a => {
    if (purpose === 'reset') return a ? { ...a, password } : undefined;
    if (a?.password) { taken = true; return; }
    return { email, name: record.name, sub: a?.sub || newSub(email), created: a?.created || Date.now(), password };
  });
  if (taken) return json({ error: 'exists' }, 409);
  return account ? signInAs(account) : json({ error: 'none' }, 404);
});
