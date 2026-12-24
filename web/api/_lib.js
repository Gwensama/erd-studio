// phần dùng chung của máy chủ: đăng nhập Google, phiên đăng nhập, kho dữ liệu
// (tên bắt đầu bằng "_" nên Vercel không mở file này thành địa chỉ riêng)
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { createHmac, randomBytes } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';

const COOKIE = 'erd_session';
const DAYS = 30;

/* Client ID của Google không phải bí mật (trình duyệt nào cũng thấy), nên để thẳng ở đây được.
   Nếu trên Vercel có biến GOOGLE_CLIENT_ID thì biến đó được ưu tiên. Không bao giờ ghi Client secret vào mã. */
const CLIENT_ID = '380539598375-t821sf3tk5dta5e21kqhagaf4lb868kk.apps.googleusercontent.com';
export const googleClientId = () => process.env.GOOGLE_CLIENT_ID || CLIENT_ID;

/* hai yêu cầu ghi chen nhau vào cùng một file */
export class Conflict extends Error {}

/* kho riêng tư trên Vercel Blob; bài thử thay bằng kho trong bộ nhớ */
export const deps = {
  googleKeys: createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
  store: {
    async read(path) {
      /* xin bản không nén: bản nén có thể mang etag yếu (W/"…"), đem nó đi ghi đè sẽ bị từ chối */
      const found = await get(path, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
      if (!found || found.statusCode !== 200) return null;
      return { text: await new Response(found.stream).text(), etag: found.blob.etag.replace(/^W\//, '') };
    },
    /* không có etag: chỉ tạo mới; có etag: chỉ ghi đè đúng bản vừa đọc */
    async write(path, text, etag) {
      try {
        await put(path, text, { access: 'private', addRandomSuffix: false, contentType: 'application/json',
          ...(etag ? { ifMatch: etag } : { allowOverwrite: false }) });
      } catch (e) {
        if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e?.message)) throw new Conflict(e.message);
        throw e;
      }
    }
  }
};

export async function load(path) {
  const found = await deps.store.read(path);
  return found ? JSON.parse(found.text) : null;
}
/* đọc, sửa rồi ghi đè đúng bản vừa đọc (change trả undefined thì không ghi); ai ghi xen giữa thì ném Conflict */
export async function update(path, change) {
  const found = await deps.store.read(path);
  const doc = found ? JSON.parse(found.text) : null;
  const next = change(doc);
  if (next === undefined) return doc;
  await deps.store.write(path, JSON.stringify(next), found?.etag);
  return next;
}

export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }
});

/* kho lỗi (chưa tạo, chưa nối vào dự án…) thì trả lời rõ ràng thay vì sập; chi tiết nằm trong log của Vercel */
export const guard = handler => async request => {
  try { return await handler(request); } catch (e) {
    if (e instanceof Conflict) return json({ error: 'busy' }, 429);
    console.error(e);
    const why = String(e?.message);
    return why.startsWith('Vercel Blob:') ? json({ error: 'store', why: why.slice(0, 160) }, 503) : json({ error: 'server' }, 500);
  }
};

/* chỉ nhận JSON: trang khác không gửi được kiểu này kèm cookie của người dùng */
export async function readJson(request, limit) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > limit) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export async function verifyGoogle(credential, clientId) {
  const { payload } = await jwtVerify(credential, deps.googleKeys,
    { audience: clientId, issuer: ['https://accounts.google.com', 'accounts.google.com'] });
  if (!payload.email_verified) throw new Error('email chưa xác minh');
  // trusted: Google đúng là nơi quản địa chỉ này (Gmail hoặc Google Workspace)
  const trusted = /@gmail\.com$/i.test(payload.email) || !!payload.hd;
  return { sub: String(payload.sub), name: payload.name || payload.email, email: payload.email, picture: payload.picture || '', trusted };
}

/* khoá ký phiên được tạo một lần và nằm trong kho riêng tư, không phải cấu hình gì thêm */
let key;
async function sessionKey() {
  if (key) return key;
  const path = 'system/session-key.json';
  let found = await deps.store.read(path);
  if (!found) {
    await deps.store.write(path, JSON.stringify(randomBytes(32).toString('base64'))).catch(() => {});
    found = await deps.store.read(path);
  }
  return (key = Buffer.from(JSON.parse(found.text), 'base64'));
}

export const sign = async text => createHmac('sha256', await sessionKey()).update(text).digest('hex');

const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
export const clearCookie = cookie('', 0);
export async function sessionCookie(sub) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(sub)
    .setExpirationTime(`${DAYS}d`).sign(await sessionKey());
  return cookie(token, DAYS * 86400);
}
export async function signedIn(request) {
  const token = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
  if (!token) return null;
  const secret = await sessionKey();
  try { return (await jwtVerify(token, secret, { algorithms: ['HS256'] })).payload.sub; } catch { return null; }
}
