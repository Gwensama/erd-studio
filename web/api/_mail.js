// gửi mã xác nhận bằng Gmail của chủ trang. GMAIL_USER và GMAIL_APP_PASSWORD đặt trên Vercel, không ghi vào mã.
import nodemailer from 'nodemailer';

const account = () => ({
  user: (process.env.GMAIL_USER || '').trim().replace(/^[^@]+$/, '$&@gmail.com'), // chỉ ghi tên hộp thư cũng được
  pass: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '') // Google hiện mật khẩu ứng dụng có dấu cách
});

export const mailer = {
  ready: () => { const { user, pass } = account(); return !!(user && pass); },
  async send(message) {
    const { user, pass } = account();
    const transport = nodemailer.createTransport({ service: 'gmail', auth: { user, pass },
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
    await transport.sendMail({ from: { name: 'ERD Studio', address: user }, ...message });
  }
};

// thư chỉ chứa mã, không chứa chữ nào do người gửi yêu cầu nhập (tránh bị mượn để gửi nội dung rác)
export function codeMail(to, code, purpose) {
  const what = purpose === 'reset' ? 'đặt lại mật khẩu' : 'tạo tài khoản';
  return {
    to,
    subject: `${code} là mã xác nhận ERD Studio`,
    text: `Mã xác nhận để ${what} ERD Studio: ${code}\n\nMã dùng được trong 10 phút. Nếu bạn không yêu cầu, cứ bỏ qua thư này.`,
    html: `<div style="font-family:system-ui,'Segoe UI',sans-serif;max-width:420px;margin:0 auto;padding:28px;color:#0d0f14">
<p style="margin:0 0 4px;font-size:18px;font-weight:700">ERD Studio</p>
<p style="margin:0 0 18px;color:#62687a">Mã xác nhận để ${what}:</p>
<p style="margin:0 0 18px;padding:14px 0;border-radius:14px;background:#f2f4fa;text-align:center;font-size:34px;font-weight:700;letter-spacing:10px">${code}</p>
<p style="margin:0;color:#62687a;font-size:13px">Mã dùng được trong 10 phút. Nếu bạn không yêu cầu, cứ bỏ qua thư này.</p></div>`
  };
}
