/* Tự cập nhật giao diện và chức năng: tải index.html mới nhất từ url trong update.json.
   Chỉ nhận bản có số erd-version lớn hơn bản đang chạy. */
const { app, net, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const bundled = path.join(__dirname, 'app', 'index.html');
const cached = () => path.join(app.getPath('userData'), 'update', 'index.html');
const versionOf = html => Number((html.match(/<meta name="erd-version" content="(\d+)">/) || [])[1] || 0);
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

function currentPage() {
  return versionOf(read(cached())) > versionOf(read(bundled)) ? cached() : bundled;
}

async function checkForUpdate(win) {
  const { url } = require('./update.json');
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/.test(url)) return;
  try {
    const res = await net.fetch(url, { cache: 'no-store' });
    if (!res.ok) return;
    let html = await res.text();
    if (!html.trimEnd().endsWith('</html>') || versionOf(html) <= versionOf(read(currentPage()))) return;
    html = html.replace('href="fonts.css"', `href="${pathToFileURL(path.join(__dirname, 'app', 'fonts.css'))}"`);
    fs.mkdirSync(path.dirname(cached()), { recursive: true });
    fs.writeFileSync(cached() + '.tmp', html);
    fs.renameSync(cached() + '.tmp', cached());
    const { response } = await dialog.showMessageBox(win, {
      message: 'ERD Studio vừa tải bản cập nhật.', detail: 'Sơ đồ của bạn được giữ nguyên.',
      buttons: ['Dùng ngay', 'Để lần mở sau'], defaultId: 0, cancelId: 1
    });
    if (response === 0) win.loadFile(cached());
  } catch { /* không có mạng thì dùng bản hiện tại */ }
}
module.exports = { currentPage, checkForUpdate };
