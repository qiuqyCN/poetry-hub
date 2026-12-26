import nodemailer from 'nodemailer'

export function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST)
}

/** 通过 SMTP 发送重置密码邮件；未配置 SMTP 时由调用方走开发调试流程 */
export async function sendPasswordResetMail(to: string, nickname: string, url: string) {
  const port = Number(process.env.SMTP_PORT || 465)
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465
  const user = process.env.SMTP_USER

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: user ? { user, pass: process.env.SMTP_PASS || '' } : undefined,
  })

  const from = process.env.MAIL_FROM || (user ? `诗词文库 <${user}>` : '诗词文库 <no-reply@poetry-hub.local>')

  await transporter.sendMail({
    from,
    to,
    subject: '诗词文库 · 重置登录密码',
    text: `${nickname}，你好：\n\n我们收到了重置诗词文库登录密码的请求，请在 30 分钟内打开以下链接设置新密码：\n${url}\n\n如果这不是你本人的操作，请忽略此邮件。`,
    html: `
      <div style="padding:32px 16px;background:#f3eee3;font-family:'Songti SC','SimSun',serif;color:#26231d;">
        <div style="max-width:480px;margin:0 auto;padding:32px;background:#fbf8f1;border:1px solid #ddd3c1;border-radius:12px;">
          <h1 style="margin:0 0 20px;font-size:20px;letter-spacing:2px;">诗词文库</h1>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.8;">${nickname}，你好：</p>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.8;">我们收到了重置登录密码的请求，请在 30 分钟内点击下方按钮设置新密码。</p>
          <p style="margin:0 0 24px;">
            <a href="${url}" style="display:inline-block;padding:10px 24px;border-radius:999px;background:#a33c2a;color:#fdf8ef;font-size:14px;text-decoration:none;">重置密码</a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.8;color:#7c7464;">如果按钮无法点击，请复制此链接到浏览器打开：<br>${url}</p>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.8;color:#7c7464;">如果这不是你本人的操作，请忽略此邮件。</p>
        </div>
      </div>
    `,
  })
}
