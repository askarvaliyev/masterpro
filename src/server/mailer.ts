import nodemailer from "nodemailer";

export async function sendMail(opts: { to: string; subject: string; text: string }) {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[mail:dev] to=${opts.to}\n${opts.subject}\n${opts.text}`);
    } else {
      console.warn("SMTP не настроен: письмо не отправлено");
    }
    return;
  }
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  await transport.sendMail({ from: process.env.SMTP_FROM, ...opts });
}
