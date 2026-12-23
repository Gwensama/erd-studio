/* Tự cập nhật giao diện và chức năng: tải index.html mới nhất từ url trong update.json.
   Kiểm tra lúc mở app, sau đó 5 phút một lần và khi quay lại cửa sổ.
   Chỉ nhận bản có số erd-version lớn hơn bản đã có. */
const { app, net, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const bundled = path.join(__dirname, 'app', 'index.html');
const cached = () => path.join(app.getPath('userData'), 'update', 'index.html');
const versionOf = html => Number((html.match(/<meta name="erd-version" content="(\d+)">/) || [])[1] || 0);
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const EVERY = 5 * 60 * 1000; // GitHub giữ bản cũ trong bộ đệm tối đa 5 phút
let etag = ''; // file trên mạng chưa đổi thì máy chủ trả 304, không phải tải lại

function currentPage() {
  return versionOf(read(cached())) > versionOf(read(bundled)) ? cached() : bundled;
}

async function checkForUpdate(win) {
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
    const { response } = await dialog.showMessageBox(win, {
      message: 'ERD Studio vừa tải bản cập nhật.', detail: 'Sơ đồ của bạn được giữ nguyên.',
      buttons: ['Dùng ngay', 'Để lần mở sau'], defaultId: 1, cancelId: 1
    });
    if (response !== 0) return;
    // bỏ con trỏ khỏi ô đang gõ để trang lưu chữ lại trước khi tải bản mới
    await win.webContents.executeJavaScript('document.activeElement && document.activeElement.blur()');
    win.loadFile(cached());
  } catch { /* không có mạng thì dùng bản hiện tại */ }
}
/* kiểm tra lúc mở, rồi lặp lại trong khi app đang chạy */
function watchForUpdates(win) {
  let busy = false, last = Date.now();
  const check = async () => {
    if (busy || win.isDestroyed()) return;
    busy = true; last = Date.now();
    await checkForUpdate(win);
    busy = false;
  };
  win.webContents.once('did-finish-load', check);
  const timer = setInterval(check, EVERY);
  win.on('focus', () => { if (Date.now() - last > 60000) check(); });
  win.on('closed', () => clearInterval(timer));
}
module.exports = { currentPage, watchForUpdates };
