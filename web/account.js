// Chỉ có trên bản web: mỗi tài khoản một ngăn lưu riêng, đồng bộ sơ đồ giữa các máy. Hộp đăng nhập ở auth.js.
// Được nạp trước mã của trang để trang biết đang dùng ngăn lưu nào (ERD_SPACE).
(() => {
  const ACCOUNT = 'erd-account';
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const user = get(ACCOUNT);
  const space = user ? `-u-${user.sub}` : '';
  window.ERD_SPACE = space;
  window.ERD_WHERE = user ? 'lưu trong tài khoản của bạn' : 'lưu trên trình duyệt này';

  const base = 'erd-app-v1' + space;
  const PREFIX = base + '-board-';
  const SYNCED = base + '-synced'; // {mã sơ đồ: thời điểm sửa} đã khớp với máy chủ

  const keys = start => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k.startsWith(start));
  const local = () => Object.fromEntries(keys(PREFIX).map(k => [k.slice(PREFIX.length), get(k)]).filter(([, b]) => b?.d));
  const unsynced = (mine = local(), done = get(SYNCED) || {}) =>
    Object.keys(mine).some(id => done[id] !== mine[id].t) || Object.keys(done).some(id => !mine[id]);
  const post = (url, body, extra) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, ...extra });

  let running = null, last = 0, box, lapsed = false;
  const note = text => { const el = box?.querySelector('small'); if (el) el.textContent = text; };

  /* ---------- đồng bộ ---------- */
  function sync(leaving) {
    if (!user || lapsed) return Promise.resolve(false);
    return running ||= push(leaving).finally(() => { running = null; });
  }
  async function push(leaving) {
    last = Date.now();
    const mine = local(), done = get(SYNCED) || {};
    const changes = Object.entries(mine).filter(([id, b]) => done[id] !== b.t).map(([id, b]) => ({ id, t: b.t, d: b.d }));
    const gone = Object.fromEntries(Object.keys(done).filter(id => !mine[id]).map(id => [id, last]));
    const have = Object.fromEntries(Object.entries(mine).map(([id, b]) => [id, b.t]));
    try {
      const body = JSON.stringify({ changes, gone, have });
      // đang đóng tab thì xin trình duyệt gửi nốt (chỉ nhận gói nhỏ)
      const res = await post('/api/sync', body, { keepalive: !!leaving && body.length < 60000 });
      if (res.status === 401) { expired(); return false; }
      if (res.status === 413) { note('Tài khoản đã đầy, hãy xoá bớt sơ đồ'); return false; }
      if (!res.ok) throw new Error(res.status);
      apply(await res.json(), changes, gone, done);
      note('Đã lưu vào tài khoản');
      return true;
    } catch {
      note('Chưa lưu lên được, sẽ thử lại');
      return false;
    }
  }
  function apply(data, sent, removed, done) {
    const next = { ...done }, updated = [];
    for (const c of sent) next[c.id] = c.t;
    for (const id in removed) delete next[id];
    let touched = false;
    for (const b of data.boards) {
      const now = get(PREFIX + b.id);
      if (now && now.t >= b.t) continue; // vừa sửa thêm trong lúc chờ: giữ bản trên máy
      localStorage.setItem(PREFIX + b.id, JSON.stringify({ t: b.t, d: b.d }));
      next[b.id] = b.t; updated.push(b); touched = true;
    }
    for (const [id, t] of Object.entries(data.gone)) {
      const now = get(PREFIX + id);
      if (now && now.t <= t) { localStorage.removeItem(PREFIX + id); delete next[id]; touched = true; }
    }
    localStorage.setItem(SYNCED, JSON.stringify(next));
    if (!touched) return;
    const open = updated.find(b => b.id === cur);
    if (open) { openBoard(normalize(open.d), open.id); toast('Sơ đồ này vừa được cập nhật từ máy khác.'); }
    else if (document.body.classList.contains('home') && !document.querySelector('#boards input')) renderHome();
  }

  function watch() {
    let seen = '', changedAt = 0;
    setInterval(() => {
      const mine = local();
      const now = Object.entries(mine).map(([id, b]) => `${id}:${b.t}`).join();
      if (now !== seen) { seen = now; changedAt = Date.now(); }
      if (!unsynced(mine)) return;
      const quiet = Date.now() - changedAt, since = Date.now() - last;
      // đang vẽ thì gom lại, tối đa mỗi phút một lần; về trang chủ thì lưu ngay
      if (document.body.classList.contains('home') ? quiet > 1500 && since > 3000 : quiet > 8000 && since > 60000) sync();
    }, 2000);
    const pull = () => { if (Date.now() - last > 15000) sync(); }; // quay lại: lấy sửa đổi từ máy khác
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (unsynced()) sync(true); }
      else pull();
    });
    addEventListener('focus', pull);
  }

  /* ---------- đăng nhập ---------- */
  /* sơ đồ vẽ khi chưa đăng nhập đi theo tài khoản */
  function adopt(sub) {
    const from = 'erd-app-v1-board-', to = `erd-app-v1-u-${sub}-board-`;
    for (const k of keys(from)) {
      const dest = to + k.slice(from.length);
      if (!localStorage.getItem(dest)) localStorage.setItem(dest, localStorage.getItem(k));
      localStorage.removeItem(k);
    }
    localStorage.removeItem('erd-app-v1');
    localStorage.setItem(`erd-app-v1-u-${sub}-migrated`, '1');
  }
  /* đăng nhập xong (Google hay email): sơ đồ khách vào tài khoản rồi tải lại trang */
  function finish(who) {
    if (!user) { if (cur) goHome(); adopt(who.sub); }
    localStorage.setItem(ACCOUNT, JSON.stringify(who));
    location.reload();
  }
  window.ERD_ACCOUNT = { user, finish };
  async function signOut() {
    if (cur) goHome(); // ghi sơ đồ đang mở trước khi rời tài khoản
    await running;
    const saved = (await sync()) && !unsynced();
    await post('/api/logout', '{}').catch(() => {});
    // đã lưu hết lên tài khoản thì xoá bản trên máy, để người dùng chung máy không thấy
    if (saved) for (const k of [base, ...keys(base + '-')]) localStorage.removeItem(k);
    localStorage.removeItem(ACCOUNT);
    window.ERD_AUTH.showNextTime();
    window.google?.accounts.id.disableAutoSelect();
    location.reload();
  }
  function loginButton(text) {
    if (box.querySelector('.open')) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'pri open'; button.textContent = text;
    button.onclick = () => window.ERD_AUTH.open();
    box.append(button);
  }
  function expired() {
    lapsed = true; // đăng nhập lại thì trang được tải lại
    box.querySelector('.who')?.classList.add('expired');
    note('Phiên đã hết, bấm đăng nhập lại');
    loginButton('Đăng nhập lại');
  }

  function mount() {
    const style = document.createElement('style');
    style.textContent = `
#acct{display:flex;flex-direction:column;gap:8px;padding:2px 2px 10px;margin-bottom:8px;border-bottom:1px solid var(--line)}
#acct small{color:var(--mute);font:400 12px/1.4 var(--ui)}
#acct .who{display:flex;align-items:center;gap:10px;min-width:0}
#acct .who img,#acct .who i{width:34px;height:34px;border-radius:50%;flex:none}
#acct .who i{display:grid;place-items:center;background:var(--signal);color:#fff;font:600 14px var(--ui);font-style:normal}
#acct .who div{min-width:0;display:flex;flex-direction:column}
#acct .who b{font:600 13px var(--ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#acct .open{justify-content:center;margin:0;padding:9px 12px}`;
    document.head.append(style);
    box = document.createElement('div');
    box.id = 'acct';
    document.querySelector('#rail .foot').prepend(box);
    if (!user) {
      box.innerHTML = '<small>Đăng nhập để sơ đồ đi theo bạn trên mọi máy.</small>';
      loginButton('Đăng nhập / Tạo tài khoản');
      if (window.ERD_AUTH.firstVisit()) setTimeout(() => window.ERD_AUTH.open({ quiet: true }), 700);
      return;
    }
    box.innerHTML = '<div class="who"><div><b></b><small>Đang tải sơ đồ…</small></div></div><button type="button" class="out">Đăng xuất</button>';
    const who = box.querySelector('.who');
    box.querySelector('b').textContent = user.name;
    box.querySelector('b').title = user.email;
    const face = document.createElement(user.picture.startsWith('https://') ? 'img' : 'i');
    if (face.tagName === 'IMG') { face.src = user.picture; face.alt = ''; face.referrerPolicy = 'no-referrer'; }
    else face.textContent = user.name.slice(0, 1).toUpperCase();
    who.prepend(face);
    box.querySelector('.out').onclick = signOut;
    sync();
    watch();
  }
  document.addEventListener('DOMContentLoaded', mount);
})();
