/* Tự cập nhật giao diện và chức năng: tải index.html mới nhất từ url trong update.json.
   Kiểm tra lúc mở app, sau đó 2 phút một lần và khi quay lại cửa sổ.
   Chỉ nhận bản có số erd-version lớn hơn bản đã có, tải xong là tự đổi, không hỏi. */
const { app, net, powerMonitor } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const bundled = path.join(__dirname, 'app', 'index.html');
const cached = () => path.join(app.getPath('userData'), 'update', 'index.html');
const versionOf = html => Number((html.match(/<meta name="erd-version" content="(\d+)">/) || [])[1] || 0);
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const EVERY = 2 * 60 * 1000; // file không đổi thì mỗi lần hỏi chỉ tốn vài trăm byte
const IDLE = 10; // đang dùng thì chờ ngừng tay chừng này giây rồi mới đổi
let etag = ''; // file trên mạng chưa đổi thì máy chủ trả 304, không phải tải lại

function currentPage() {
  return versionOf(read(cached())) > versionOf(read(bundled)) ? cached() : bundled;
}

async function checkForUpdate(win, wait) {
  const { url } = require('./update.json');
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/.test(url)) return;
  try {
    const res = await net.fetch(url, { cache: 'no-store', headers: etag ? { 'If-None-Match': etag } : {} });
    if (!res.ok) return;
    let html = await res.text();
    if (!html.trimEnd().endsWith('</html>')) return;
    const seen = res.headers.get('etag') || '';
    if (versionOf(html) <= versionOf(read(currentPage()))) { etag = seen; return; }
    html = html.replace('href="fonts.css"', `href="${pathToFileURL(path.join(__dirname, 'app', 'fonts.css'))}"`);
    fs.mkdirSync(path.dirname(cached()), { recursive: true });
    fs.writeFileSync(cached() + '.tmp', html);
    fs.renameSync(cached() + '.tmp', cached());
    etag = seen;
    switchWhenFree(win, wait);
  } catch { /* không có mạng thì dùng bản hiện tại */ }
}

/* đổi sang bản đã tải vào lúc không phá việc đang làm */
let pending;
function switchWhenFree(win, wait) {
  clearTimeout(pending);
  pending = setTimeout(async () => {
    if (win.isDestroyed()) return;
    try {
      const run = code => win.webContents.executeJavaScript(code);
      const free = win.isMinimized() || powerMonitor.getSystemIdleTime() >= wait;
      // đang mở hộp thoại hoặc đang sửa chữ trên sơ đồ thì chờ thêm
      if (!free || await run("!!document.querySelector('dialog[open], #edit')")) return switchWhenFree(win, wait || IDLE);
      // bỏ con trỏ khỏi ô đang gõ để trang lưu chữ lại
      await run('document.activeElement && document.activeElement.blur()');
      await win.loadFile(cached(), { query: { updated: String(Date.now()) } }); // số giờ để lần nào cũng tải lại thật
    } catch { /* lần mở sau vẫn dùng bản mới */ }
  }, 1000);
}
/* kiểm tra lúc mở, rồi lặp lại trong khi app đang chạy */
function watchForUpdates(win) {
  let busy = false, last = Date.now();
  const check = async wait => {
    if (busy || win.isDestroyed()) return;
    busy = true; last = Date.now();
    await checkForUpdate(win, wait);
    busy = false;
  };
  // vừa mở app thì chưa có gì dang dở: đổi ngay
  win.webContents.once('did-finish-load', () => check(0));
  const timer = setInterval(() => check(IDLE), EVERY);
  win.on('focus', () => { if (Date.now() - last > 60000) check(IDLE); });
  win.on('closed', () => { clearInterval(timer); clearTimeout(pending); });
}
module.exports = { currentPage, watchForUpdates };
