// bản web = index.html (dùng chung với app trên máy) + account.js (tài khoản, đồng bộ) + auth.js (hộp đăng nhập)
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const mark = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#141927"/><path d="M7 9v3h2M15 12h2v3" fill="none" stroke="#c9d1e3" stroke-width="1.2"/><rect x="3.5" y="4" width="9" height="5.5" rx="1.6" fill="#5b8ff9"/><rect x="11.5" y="14.5" width="9" height="5.5" rx="1.6" fill="#3fbf6a"/><path d="m12 8.8 3.2 3.2-3.2 3.2L8.8 12Z" fill="#fbbc04"/></svg>`;
const html = readFileSync('index.html', 'utf8');
if (!html.includes(mark)) throw new Error('Không tìm thấy chỗ chèn mã đăng nhập trong index.html');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html.replace(mark, `${mark}
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<script src="/account.js"></script>
<script src="/auth.js"></script>`));
for (const file of ['account.js', 'auth.js']) copyFileSync(file, `dist/${file}`);
