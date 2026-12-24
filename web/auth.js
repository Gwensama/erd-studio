// Chỉ có trên bản web: hộp thoại đăng nhập, tạo tài khoản, nhập mã gửi về email, quên mật khẩu.
// account.js lo phần sau khi đã đăng nhập (ERD_ACCOUNT); file này lộ ra ERD_AUTH.open().
(() => {
  const GUEST = 'erd-guest'; // đã chọn dùng không cần tài khoản thì không tự mở hộp thoại nữa

  const VIEWS = {
    login: { title: 'Đăng nhập', sub: 'Sơ đồ của bạn đi theo tài khoản, mở máy nào cũng thấy.', go: 'Đăng nhập', busy: 'Đang đăng nhập…' },
    register: { title: 'Tạo tài khoản', sub: 'Mình sẽ gửi một mã 6 số về Gmail để xác nhận.', go: 'Gửi mã xác nhận', busy: 'Đang gửi mã…' },
    code: { title: 'Nhập mã xác nhận', sub: 'Mã 6 số đã gửi tới {email}. Không thấy thì xem cả mục Thư rác.', go: 'Tạo tài khoản', busy: 'Đang kiểm tra…' },
    forgot: { title: 'Quên mật khẩu', sub: 'Nhập Gmail của tài khoản, mình gửi mã để bạn đặt mật khẩu mới.', go: 'Gửi mã', busy: 'Đang gửi mã…' },
    reset: { title: 'Đặt mật khẩu mới', sub: 'Nhập mã 6 số đã gửi tới {email} rồi chọn mật khẩu mới.', go: 'Đổi mật khẩu', busy: 'Đang đổi…' }
  };
  const soon = s => s < 5400 ? `${Math.max(1, Math.ceil(s / 60))} phút` : `${Math.ceil(s / 3600)} giờ`;
  const ERRORS = {
    exists: () => 'Email này đã có tài khoản. Bạn chuyển sang "Đăng nhập" nhé.',
    none: () => 'Email này chưa có tài khoản.',
    wrong: () => 'Email hoặc mật khẩu chưa đúng.',
    nopass: () => 'Tài khoản này đang dùng Google. Bấm nút Google bên dưới, hoặc "Quên mật khẩu" để đặt mật khẩu.',
    locked: r => `Bạn thử sai nhiều lần quá. Đợi ${soon(r.seconds)} rồi thử lại nhé.`,
    wait: r => `Bạn đợi ${r.seconds} giây rồi gửi lại nhé.`,
    limit: r => `Đã gửi nhiều mã quá. Thử lại sau ${soon(r.seconds)}.`,
    code: r => r.left ? `Mã chưa đúng, còn ${r.left} lần thử.` : 'Mã chưa đúng. Bấm "Gửi lại mã" để lấy mã mới.',
    expired: () => 'Mã đã hết hạn. Bấm "Gửi lại mã" nhé.',
    tries: () => 'Sai quá 5 lần. Bấm "Gửi lại mã" để lấy mã mới.',
    mail: () => 'Máy chủ chưa cài Gmail để gửi mã, nên chưa tạo tài khoản bằng email được.',
    mailauth: () => 'Máy chủ không đăng nhập được Gmail để gửi mã. Chủ trang cần kiểm tra lại mật khẩu ứng dụng.',
    send: () => 'Chưa gửi được thư. Bạn thử lại nhé.',
    google: () => 'Google chưa xác nhận được. Bạn thử lại nhé.',
    store: () => 'Máy chủ chưa có kho lưu sơ đồ nên chưa đăng nhập được.',
    busy: () => 'Máy chủ đang bận, bạn thử lại nhé.',
    offline: () => 'Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại.'
  };

  const eye = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  const html = `
<button type="button" class="icon x" aria-label="Đóng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
<div class="brand logo"></div>
<h2 id="auth-title"></h2>
<p class="sub"></p>
<div class="tabs" role="tablist" data-for="login register">
  <button type="button" role="tab" data-view="login">Đăng nhập</button>
  <button type="button" role="tab" data-view="register">Tạo tài khoản</button>
</div>
<form novalidate>
  <label data-for="register">Họ và tên<input name="name" autocomplete="name" maxlength="60" placeholder="Nguyễn Văn A"></label>
  <label data-for="login register forgot">Gmail<input name="email" type="email" autocomplete="username" inputmode="email" placeholder="ban@gmail.com"></label>
  <div class="otp" data-for="code reset" role="group" aria-label="Mã xác nhận 6 số">${Array.from({ length: 6 }, (_, i) =>
    `<input inputmode="numeric" autocomplete="${i ? 'off' : 'one-time-code'}" aria-label="Số thứ ${i + 1}">`).join('')}</div>
  <label data-for="login register reset"><span class="pwname">Mật khẩu</span><span class="pw"><input name="password" type="password"><button type="button" class="eye" aria-label="Hiện mật khẩu" aria-pressed="false">${eye}</button></span></label>
  <label data-for="register reset">Nhập lại mật khẩu<input name="confirm" type="password" autocomplete="new-password"></label>
  <p class="err" role="alert"></p>
  <button type="submit" class="pri"></button>
</form>
<div class="links">
  <button type="button" data-view="forgot" data-for="login">Quên mật khẩu?</button>
  <button type="button" class="back" data-for="code forgot reset">Quay lại</button>
  <button type="button" class="resend" data-for="code reset">Gửi lại mã</button>
</div>
<div class="google" data-for="login register"><div class="or">hoặc</div><div class="gbtn"></div></div>
<button type="button" class="guest" data-for="login register">Dùng thử không cần tài khoản</button>`;

  const css = `
#auth{width:min(400px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:26px 28px 20px;border-radius:26px;text-align:center}
#auth::backdrop{background:#05070c80;backdrop-filter:blur(7px)}
#auth:focus{outline:0}
#auth .x{position:absolute;top:12px;right:12px;color:var(--mute)}
#auth .logo{justify-content:center;padding:0}
#auth .logo svg{width:42px;height:42px}
#auth h2{margin:10px 0 4px;font-size:23px;font-weight:600;letter-spacing:-.02em}
#auth p{margin:0;font:400 13.5px/1.5 var(--ui)}
#auth .sub{margin-bottom:18px;color:var(--mute);overflow-wrap:anywhere}
#auth .sub b{color:var(--ink)}
#auth .tabs{display:flex;gap:4px;margin-bottom:16px;padding:4px;border-radius:999px;background:var(--tint)}
#auth .tabs button{flex:1;justify-content:center;border-radius:999px;padding:7px;color:var(--mute);font-weight:600}
#auth .tabs button[aria-selected="true"]{background:var(--card);color:var(--ink);box-shadow:0 1px 3px #0000002e}
[data-theme="dark"] #auth .tabs button[aria-selected="true"]{background:color-mix(in srgb,var(--ink) 15%,var(--box))}
#auth form{display:flex;flex-direction:column;gap:12px;text-align:left}
#auth label{display:flex;flex-direction:column;align-items:stretch;gap:5px;margin:0;color:var(--mute);font-size:12.5px;font-weight:600}
#auth input{width:100%;min-width:0;height:42px;padding:0 14px;border-radius:12px;color:var(--ink);font-size:14.5px;font-weight:400}
#auth input::placeholder{color:color-mix(in srgb,var(--mute) 55%,transparent)}
#auth .pw{position:relative;display:flex}
#auth .pw input{padding-right:46px}
#auth .pw button{position:absolute;top:4px;right:4px;height:34px;width:34px;justify-content:center;padding:0;color:var(--mute)}
#auth .pw button[aria-pressed="true"]{color:var(--signal)}
#auth .otp{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
#auth .otp input{height:54px;padding:0;text-align:center;font-size:23px;font-weight:700}
#auth .err{color:var(--bad);font-weight:500;text-align:center}
#auth .err.ok{color:var(--mute)}
#auth .err:empty{display:none}
#auth .pri{width:100%;height:44px;margin:2px 0 0;font-size:14.5px}
#auth .pri:disabled{opacity:.55}
#auth .links{display:flex;justify-content:center;gap:6px;margin-top:8px}
#auth .links:has(.back:not([hidden])){justify-content:space-between}
#auth .links button{padding:5px 8px;color:var(--signal);font-size:13px}
#auth .links .resend{margin-left:auto}
#auth .links button:disabled{opacity:.8;color:var(--mute)}
#auth .or{display:flex;align-items:center;gap:10px;margin:12px 0;color:var(--mute);font-size:12px}
#auth .or::before,#auth .or::after{content:"";flex:1;height:1px;background:var(--line)}
#auth .gbtn{display:flex;justify-content:center;min-height:44px;color-scheme:light}
#auth .gbtn button{justify-content:center;width:100%;height:42px;border:1px solid var(--line);border-radius:999px}
#auth .guest{display:flex;margin:12px auto 0;color:var(--mute);font-size:13px}
@media(max-height:780px){#auth[data-view="register"] .logo{display:none}}
@media(max-width:760px){#auth{margin-top:12px}}`; // điện thoại: neo lên trên để bàn phím không che ô nhập mã

  let dialog, view = 'login', email = '', pending = null, mailed = '', config = null, until = 0, ticking = 0, working = false;
  const $$ = sel => dialog.querySelector(sel);
  const field = name => dialog.querySelector(`input[name="${name}"]`);
  const boxes = () => [...dialog.querySelectorAll('.otp input')];
  const typed = () => boxes().map(b => b.value).join('');

  const say = (text, ok) => { const el = $$('.err'); el.textContent = text; el.classList.toggle('ok', !!ok); };

  async function api(path, body) {
    let res;
    try { res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { return { error: 'offline' }; }
    const data = await res.json().catch(() => ({}));
    return res.ok ? data : { error: data.error || 'other', ...data };
  }
  const explain = r => say(ERRORS[r.error]?.(r) || 'Chưa làm được. Bạn thử lại nhé.');

  function show(next, keep) {
    view = dialog.dataset.view = next;
    const v = VIEWS[view];
    for (const el of dialog.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(view);
    for (const tab of dialog.querySelectorAll('.tabs button')) tab.setAttribute('aria-selected', tab.dataset.view === view);
    $$('h2').textContent = v.title;
    const [before, after] = v.sub.split('{email}');
    $$('.sub').textContent = before;
    if (after !== undefined) { const b = document.createElement('b'); b.textContent = email; $$('.sub').append(b, after); }
    $$('.pri').textContent = v.go;
    $$('.pwname').textContent = view === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu';
    field('password').autocomplete = view === 'login' ? 'current-password' : 'new-password';
    field('password').placeholder = view === 'login' ? '' : 'Ít nhất 8 ký tự';
    $$('.guest').hidden ||= !!window.ERD_ACCOUNT.user;
    if (!keep) { say(''); boxes().forEach(b => b.value = ''); }
    if (config && !config.email && (view === 'register' || view === 'forgot')) say(ERRORS.mail());
    if (view === 'login' || view === 'register') googleButton();
    countdown();
  }

  function focusFirst() {
    const inputs = [...dialog.querySelectorAll('form input')].filter(i => !i.closest('[hidden]'));
    (inputs.find(i => !i.value) || inputs[0])?.focus();
  }

  /* đếm ngược trước khi được gửi lại mã */
  function countdown(seconds) {
    if (seconds) until = Date.now() + seconds * 1000;
    clearTimeout(ticking);
    const left = Math.ceil((until - Date.now()) / 1000), button = $$('.resend');
    button.disabled = left > 0;
    button.textContent = left > 0 ? `Gửi lại mã (${left}s)` : 'Gửi lại mã';
    if (left > 0) ticking = setTimeout(countdown, 500);
  }

  /* những gì sai ngay ở ô nhập thì báo luôn, khỏi hỏi máy chủ */
  function invalid() {
    const value = name => field(name).value.trim();
    if (view === 'register' && !value('name')) return 'Bạn nhập họ tên nhé.';
    if (['login', 'register', 'forgot'].includes(view) && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value('email'))) return 'Email chưa đúng.';
    if (view === 'login' && !field('password').value) return 'Bạn nhập mật khẩu nhé.';
    if ((view === 'code' || view === 'reset') && typed().length < 6) return 'Bạn nhập đủ 6 số nhé.';
    if (view === 'register' || view === 'reset') {
      if (field('password').value.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.';
      if (field('password').value !== field('confirm').value) return 'Hai lần nhập mật khẩu chưa giống nhau.';
    }
    return '';
  }

  async function submit() {
    const problem = invalid();
    if (problem) return say(problem);
    if (working) return;
    working = true;
    const button = $$('.pri');
    button.disabled = true; button.textContent = VIEWS[view].busy; say('');
    const sent = view;
    try {
      if (view === 'login' || view === 'forgot' || view === 'register') email = field('email').value.trim().toLowerCase();
      if (view === 'login') {
        const r = await api('/api/login', { email, password: field('password').value });
        return r.user ? window.ERD_ACCOUNT.finish(r.user) : explain(r);
      }
      if (view === 'register' || view === 'forgot') {
        pending = view === 'register'
          ? { purpose: 'register', name: field('name').value, password: field('password').value }
          : { purpose: 'reset' };
        const next = view === 'register' ? 'code' : 'reset', asked = JSON.stringify([email, pending]);
        // vừa gửi đúng yêu cầu này rồi (bấm "Quay lại" rồi gửi tiếp): vào luôn bước nhập mã, khỏi gửi nữa
        if (asked !== mailed || until <= Date.now()) {
          const r = await api('/api/otp', { email, ...pending });
          if (r.error) return explain(r);
          mailed = asked;
          countdown(r.seconds);
        }
        if (view === 'forgot') field('password').value = field('confirm').value = '';
        show(next);
        return focusFirst();
      }
      const r = await api('/api/verify', { email, code: typed(), purpose: view === 'code' ? 'register' : 'reset',
        ...(view === 'reset' && { password: field('password').value }) });
      if (r.user) return window.ERD_ACCOUNT.finish(r.user);
      explain(r);
      if (['code', 'expired', 'tries'].includes(r.error)) { boxes().forEach(b => b.value = ''); boxes()[0].focus(); }
    } finally {
      working = false;
      button.disabled = false;
      if (view === sent) button.textContent = VIEWS[view].go;
    }
  }

  async function resend() {
    $$('.resend').disabled = true;
    const r = await api('/api/otp', { email, ...pending });
    if (r.error) { explain(r); return countdown(r.error === 'wait' ? r.seconds : 0); }
    boxes().forEach(b => b.value = '');
    say('Đã gửi mã mới, bạn xem Gmail nhé.', true);
    countdown(r.seconds);
    boxes()[0].focus();
  }

  /* 6 ô số: gõ tự nhảy ô, dán cả mã được, đủ số thì tự gửi */
  function fill(from, text) {
    const digits = text.replace(/\D/g, ''), all = boxes();
    if (!digits) return;
    const start = digits.length >= 6 ? 0 : from;
    [...digits].slice(0, 6 - start).forEach((d, i) => { all[start + i].value = d; });
    all[Math.min(5, start + digits.length)].focus();
    if (view === 'code' && typed().length === 6) submit();
    else if (view === 'reset' && typed().length === 6) field('password').focus();
  }
  function wireBoxes() {
    boxes().forEach((box, i) => {
      // gõ một số thì lấy đúng số vừa gõ (ô có thể đang sẵn số cũ); điện thoại tự điền thì lấy cả chuỗi
      box.addEventListener('input', e => { const text = e.data?.length === 1 ? e.data : box.value; box.value = ''; fill(i, text); });
      box.addEventListener('paste', e => { e.preventDefault(); fill(i, e.clipboardData.getData('text')); });
      box.addEventListener('focus', () => box.select());
      box.addEventListener('keydown', e => {
        const all = boxes();
        if (e.key === 'Backspace' && !box.value && i) { e.preventDefault(); all[i - 1].value = ''; all[i - 1].focus(); }
        else if (e.key === 'ArrowLeft' && i) { e.preventDefault(); all[i - 1].focus(); }
        else if (e.key === 'ArrowRight' && i < 5) { e.preventDefault(); all[i + 1].focus(); }
      });
    });
  }

  /* ---------- Google ---------- */
  let loading;
  function loadConfig() {
    return loading ||= fetch('/api/config').then(r => r.json()).then(c => (config = c))
      .catch(() => { loading = null; return null; });
  }
  async function withGoogle({ credential }) {
    const r = await api('/api/login', { credential });
    return r.user ? window.ERD_ACCOUNT.finish(r.user) : explain(r);
  }
  let initialized = false;
  function drawGoogle() {
    const slot = $$('.gbtn');
    if (!window.google?.accounts || !config?.clientId || !slot.clientWidth) return;
    if (!initialized) { google.accounts.id.initialize({ client_id: config.clientId, callback: withGoogle }); initialized = true; }
    slot.innerHTML = '';
    google.accounts.id.renderButton(slot, {
      theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline',
      size: 'large', shape: 'pill', text: 'continue_with', locale: 'vi', width: Math.min(400, slot.clientWidth)
    });
  }
  let script;
  async function googleButton() {
    if (!(await loadConfig())?.clientId) return;
    if (window.google?.accounts) return drawGoogle();
    if (script) return;
    script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = drawGoogle;
    script.onerror = () => { $$('.gbtn').textContent = 'Không tải được nút đăng nhập Google.'; script = null; };
    document.head.append(script);
  }

  function build() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    dialog = document.createElement('dialog');
    dialog.id = 'auth';
    dialog.tabIndex = -1; // bấm vào chỗ trống thì con trỏ vẫn ở trong hộp, phím tắt của bảng vẽ không bắt được
    dialog.setAttribute('aria-labelledby', 'auth-title');
    dialog.innerHTML = html;
    document.body.append(dialog);
    const logo = document.querySelector('.brand svg');
    if (logo) $$('.logo').append(logo.cloneNode(true));

    $$('form').addEventListener('submit', e => { e.preventDefault(); submit(); });
    $$('form').addEventListener('input', () => say('')); // đang sửa thì cất dòng báo lỗi cũ
    for (const b of dialog.querySelectorAll('[data-view]')) b.onclick = () => { show(b.dataset.view); focusFirst(); };
    $$('.back').onclick = () => { show(view === 'code' ? 'register' : 'login'); focusFirst(); };
    $$('.resend').onclick = resend;
    $$('.eye').onclick = () => {
      const on = field('password').type === 'password';
      for (const name of ['password', 'confirm']) field(name).type = on ? 'text' : 'password';
      $$('.eye').setAttribute('aria-pressed', on);
    };
    $$('.x').onclick = $$('.guest').onclick = () => dialog.close();
    dialog.addEventListener('close', () => localStorage.setItem(GUEST, '1'));
    // phím tắt của bảng vẽ (n, Delete, Ctrl+Z…) không được chạy khi đang gõ trong hộp này
    dialog.addEventListener('keydown', e => e.stopPropagation());
    wireBoxes();
    new MutationObserver(drawGoogle).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  }

  /* quiet: tự mở khi mới vào trang, không giành con trỏ (đỡ bật bàn phím trên điện thoại) */
  async function open({ quiet } = {}) {
    if (!dialog) build();
    if (dialog.open) return;
    dialog.showModal();
    show(view, true);
    if (quiet) { document.activeElement?.blur(); dialog.focus(); } else focusFirst();
    await loadConfig();
    if (dialog.open) show(view, true);
  }

  window.ERD_AUTH = {
    open,
    firstVisit: () => !localStorage.getItem(GUEST),
    showNextTime: () => localStorage.removeItem(GUEST) // sau khi đăng xuất thì hiện lại màn hình đăng nhập
  };
})();
