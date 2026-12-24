// TẠM THỜI: xem dự án đã nối kho chưa, rồi ghi/đọc thử bằng tài khoản giả "selftest". Kiểm xong sẽ xoá.
import { del, get } from '@vercel/blob';
import { json, sessionCookie } from './_lib.js';
import { POST as sync } from './sync.js';

export async function GET(request) {
  const out = {
    env: Object.keys(process.env).filter(k => /BLOB|STORE_ID|READ_WRITE/i.test(k)), // chỉ tên biến, không có giá trị
    oidc: !!(request.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN),
    duAn: process.env.VERCEL_PROJECT_ID, // mã dự án, không phải bí mật
    steps: []
  };
  try {
    const cookie = (await sessionCookie('selftest')).split(';')[0];
    const run = async (name, changes) => {
      const res = await sync(new Request('https://x/api/sync', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ changes, gone: {}, have: {} }) }));
      const body = await res.json();
      out.steps.push({ name, status: res.status, error: body.why || body.error, titles: body.boards?.map(b => b.d.title.slice(0, 3)) });
    };
    const t = Date.now(), long = 'x'.repeat(6000); // đủ dài để phản hồi có thể bị nén
    await run('tạo', [{ id: 'a', t, d: { title: 'một' + long } }]);
    await run('ghi đè', [{ id: 'a', t: t + 1, d: { title: 'hai' + long } }]);
    await run('thêm', [{ id: 'b', t, d: { title: 'ba' } }]);
    out.etagThoBiYeu = (await get('users/selftest.json', { access: 'private', useCache: false }))?.blob.etag.startsWith('W/');
    await del('users/selftest.json');
    out.daXoa = true;
  } catch (e) { out.error = String(e?.message).slice(0, 200); }
  return json(out);
}
