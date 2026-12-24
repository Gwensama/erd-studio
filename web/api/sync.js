// gộp sơ đồ trên trình duyệt với sơ đồ đã lưu của tài khoản: bản sửa sau cùng thắng
import { deps, guard, json, readJson, signedIn } from './_lib.js';

const ID = /^[a-z0-9]{1,40}$/i;
const MAX_BOARD = 600_000;
const MAX_ALL = 4_000_000; // Vercel giới hạn mỗi lần trả lời khoảng 4,5 MB
const KEEP_GONE = 180 * 86400_000;

export function merge(doc, changes, gone, now = Date.now()) {
  const boards = { ...doc.boards }, removed = { ...doc.gone };
  for (const b of changes) {
    if (!ID.test(b?.id) || !Number.isFinite(b.t) || !b.d || typeof b.d !== 'object') continue;
    if (JSON.stringify(b.d).length > MAX_BOARD || removed[b.id] >= b.t) continue;
    if (!boards[b.id] || boards[b.id].t < b.t) { boards[b.id] = { t: b.t, d: b.d }; delete removed[b.id]; }
  }
  for (const [id, t] of Object.entries(gone)) {
    if (!ID.test(id) || !Number.isFinite(t) || boards[id]?.t > t) continue;
    delete boards[id];
    removed[id] = Math.max(removed[id] || 0, t);
  }
  for (const [id, t] of Object.entries(removed)) if (now - t > KEEP_GONE) delete removed[id];
  return { boards, gone: removed };
}

export const POST = guard(async request => {
  const user = await signedIn(request);
  if (!user) return json({ error: 'signin' }, 401);
  const body = await readJson(request, MAX_ALL);
  if (!Array.isArray(body?.changes)) return json({ error: 'request' }, 400);
  const path = `users/${user}.json`;
  for (let tries = 0; ; tries++) {
    const found = await deps.store.read(path);
    const doc = found ? JSON.parse(found.text) : { boards: {}, gone: {} };
    const next = merge(doc, body.changes, body.gone || {});
    const text = JSON.stringify(next);
    if (text !== JSON.stringify(doc)) {
      if (text.length > MAX_ALL) return json({ error: 'full' }, 413);
      // máy khác vừa ghi xen vào thì đọc lại rồi gộp lại
      try { await deps.store.write(path, text, found?.etag); } catch (e) { if (tries < 3) continue; throw e; }
    }
    const have = body.have || {};
    return json({
      boards: Object.entries(next.boards).filter(([id, b]) => !(have[id] >= b.t)).map(([id, b]) => ({ id, ...b })),
      gone: next.gone
    });
  }
});
