import nodemailer from 'nodemailer';
import { defineSecret } from 'firebase-functions/params';

export const smtpHostSecret = defineSecret('SMTP_HOST');
export const smtpUserSecret = defineSecret('SMTP_USER');
export const smtpPassSecret = defineSecret('SMTP_PASS');

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const host = smtpHostSecret.value();
  const user = smtpUserSecret.value();
  const pass = smtpPassSecret.value();
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.MAIL_FROM || 'BuildMore Builder Portal <no-reply@buildmore.in>';

  if (!host || !user || !pass) {
    throw new Error('Transactional email delivery is not configured.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535 || /[\r\n]/.test(from)) {
    throw new Error('Transactional email configuration is invalid.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    html: params.html,
  });

  return { sent: true };
}
