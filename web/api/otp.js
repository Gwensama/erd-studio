// gửi mã 6 số về email để tạo tài khoản hoặc đặt lại mật khẩu
import { randomInt } from 'node:crypto';
import { deps, guard, json, load, readJson, sign, update } from './_lib.js';
import { accountPath, cleanEmail, DAY, goodPassword, hash, hashPassword, HOUR, MINUTE, refund, spend } from './_accounts.js';
import { codeMail, mailer } from './_mail.js';

export const POST = guard(async request => {
  const body = await readJson(request, 10_000);
  const email = cleanEmail(body?.email), purpose = body?.purpose;
  if (!email || (purpose !== 'register' && purpose !== 'reset')) return json({ error: 'request' }, 400);
  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (purpose === 'register' && (!name || !goodPassword(body.password))) return json({ error: 'request' }, 400);
  if (!mailer.ready()) return json({ error: 'mail' }, 503);

  const id = hash(email), path = `otp/${id}.json`, quota = `rate/send-${id}.json`, now = Date.now();
  const [account, found] = await Promise.all([load(accountPath(email)), deps.store.read(path)]);
  if (purpose === 'register' && account?.password) return json({ error: 'exists' }, 409);
  if (purpose === 'reset' && !account) return json({ error: 'none' }, 404);

  const sentAt = found ? JSON.parse(found.text).sentAt : 0;
  if (now - sentAt < MINUTE) return json({ error: 'wait', seconds: Math.ceil((sentAt + MINUTE - now) / 1000) }, 429);
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  // mỗi email 5 mã một giờ, mỗi địa chỉ mạng 20 mã một giờ, cả trang 200 thư một ngày (Gmail cũng có hạn mức)
  const wait = Math.max(...await Promise.all([
    spend(quota, 5, HOUR), spend(`rate/ip-${hash(ip)}.json`, 20, HOUR), spend('rate/all.json', 200, DAY)]));
  if (wait) return json({ error: 'limit', seconds: wait }, 429);

  const code = String(randomInt(1_000_000)).padStart(6, '0');
  const record = { purpose, sentAt: now, expires: now + 10 * MINUTE, tries: 0, code: await sign(`${email}|${purpose}|${code}`),
    ...(purpose === 'register' && { name, password: await hashPassword(body.password) }) };
  await deps.store.write(path, JSON.stringify(record), found?.etag); // ghi trước khi gửi: bấm hai lần chỉ đi một thư
  try {
    await mailer.send(codeMail(email, code, purpose));
  } catch (e) {
    console.error(e);
    // chưa gửi được thì không tính lượt và cho bấm lại ngay
    await Promise.all([refund(quota), update(path, r => r ? { ...r, sentAt: 0 } : undefined).catch(() => {})]);
    return json({ error: e.code === 'EAUTH' ? 'mailauth' : 'send' }, 502);
  }
  return json({ ok: true, seconds: 60 });
});
