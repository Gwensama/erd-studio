// tài khoản email + mật khẩu và giới hạn số lần thử, đều nằm trong kho riêng tư
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Conflict, json, sessionCookie, update } from './_lib.js';

export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

export function cleanEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  // không nhận dấu phẩy, ngoặc nhọn…: một ô chỉ là một địa chỉ
  return email.length <= 254 && /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[a-z]{2,}$/.test(email) ? email : '';
}
export const goodPassword = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;
export const hash = text => createHash('sha256').update(text).digest('hex');
export const accountPath = email => `accounts/${hash(email)}.json`;
export const newSub = email => 'e' + hash(email).slice(0, 24);

const derive = promisify(scrypt);
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('base64');
  return { salt, hash: (await derive(password, salt, 32)).toString('base64') };
}
export async function checkPassword(password, saved) {
  return timingSafeEqual(await derive(password, saved.salt, 32), Buffer.from(saved.hash, 'base64'));
}

/* giữ một chỗ trong hạn mức trước khi làm; trả về số giây còn phải đợi (0 = được làm) */
export async function spend(path, limit, span) {
  for (let tries = 0; ; tries++) {
    let wait = 0;
    try {
      await update(path, doc => {
        const now = Date.now(), cur = doc && now - doc.start < span ? doc : { start: now, n: 0 };
        if (cur.n >= limit) { wait = Math.ceil((cur.start + span - now) / 1000); return; }
        return { start: cur.start, n: cur.n + 1 };
      });
      return wait;
    } catch (e) { if (!(e instanceof Conflict) || tries >= 3) throw e; } // người khác vừa ghi: đọc lại rồi đếm tiếp
  }
}
/* trả lại lượt khi máy chủ làm hỏng việc, hoặc trả hết khi đã đăng nhập đúng */
export const refund = (path, all) =>
  update(path, doc => doc ? { ...doc, n: all ? 0 : Math.max(0, doc.n - 1) } : undefined).catch(() => {});

export async function signInAs({ sub, name, email }) {
  return json({ user: { sub, name, email, picture: '' } }, 200, { 'Set-Cookie': await sessionCookie(sub) });
}
