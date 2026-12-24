// tạm thời: xem hàm trên Vercel có nhận hai biến Gmail không; không trả về giá trị nào
export function GET() {
  const env = process.env, known = ['GMAIL_USER', 'GMAIL_APP_PASSWORD'];
  const others = Object.entries(env).filter(([k]) => !known.includes(k));
  return Response.json({
    env: env.VERCEL_ENV, commit: (env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7),
    user: known[0] in env ? (env.GMAIL_USER.trim() ? 'co' : 'rong') : 'khong co',
    pass: known[1] in env ? (env.GMAIL_APP_PASSWORD.replace(/\s/g, '').length + ' ky tu') : 'khong co',
    tenGanGiong: others.map(([k]) => k).filter(k => /^[\s"']*(gmail|google|email|mail|app_)[a-z_\s"']*$/i.test(k)),
    emailNamOBienKhac: others.some(([, v]) => /^\s*[^\s@]+@gmail\.com\s*$/i.test(v)),
    matKhauNamOBienKhac: others.some(([, v]) => /^\s*[a-z]{4} [a-z]{4} [a-z]{4} [a-z]{4}\s*$/.test(v))
  }, { headers: { 'Cache-Control': 'no-store' } });
}
