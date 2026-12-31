import { readFile } from 'node:fs/promises'
import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { SystemSetting } from '../models/system.model.js'

type EmailMessage = {
  to: string
  subject: string
  text: string
  html: string
  attachments?: { filename: string; path: string }[]
}

async function sendWithResend(message: EmailMessage) {
  const attachments = await Promise.all(
    (message.attachments ?? []).map(async ({ filename, path }) => ({
      filename,
      content: (await readFile(path)).toString('base64'),
    })),
  )
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(attachments.length ? { attachments } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    await response.text()
    throw new Error(`Resend rejected email (HTTP ${response.status}).`)
  }

  const result: unknown = await response.json()
  if (
    typeof result !== 'object' ||
    result === null ||
    !('id' in result) ||
    typeof result.id !== 'string' ||
    !result.id
  ) {
    throw new Error('Resend did not confirm email acceptance.')
  }

  console.info('Email delivery result', {
    provider: 'resend',
    subject: message.subject,
    messageId: result.id,
  })
  return true
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character] ?? character
  })
}

export async function sendEmail(message: EmailMessage) {
  if (env.RESEND_API_KEY) return sendWithResend(message)

  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === 'production') {
      throw new Error('SMTP must be configured to send email in production.')
    }
    console.info(`SMTP is not configured; email was not sent to ${message.to}: ${message.subject}`)
    return false
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  })
  const from =
    env.MAIL_FROM === 'TechSprout <hello@techsprout.in>' &&
    env.SMTP_HOST === 'smtp.gmail.com' &&
    env.SMTP_USER
      ? `TechSprout <${env.SMTP_USER}>`
      : env.MAIL_FROM
  await transporter.verify()
  const result = await transporter.sendMail({ from, ...message })
  const accepted = Array.isArray(result.accepted) ? result.accepted : []
  const rejected = Array.isArray(result.rejected) ? result.rejected : []
  console.info('SMTP delivery result', {
    subject: message.subject,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    messageId: result.messageId,
  })
  if (accepted.length === 0 || rejected.length > 0) {
    throw new Error(
      `SMTP delivery was not accepted.${rejected.length ? ` Rejected recipients: ${rejected.length}.` : ''}`,
    )
  }
  return true
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  const sent = await sendEmail({
    to: email,
    subject: 'Reset your TechSprout password',
    text: `Use this link within 15 minutes to reset your password: ${resetUrl}`,
    html: `<p>Use this link within 15 minutes to reset your password:</p><p><a href="${escapeHtml(resetUrl)}">Reset password</a></p>`,
  })
  if (!sent) console.info(`Development password reset link for ${email}: ${resetUrl}`)
}

export async function sendEmailVerificationCode(email: string, code: string) {
  const message = `Your TechSprout email verification code is ${code}. It expires in 10 minutes.`
  const safeMessage = escapeHtml(message)
  return sendEmail({
    to: email,
    subject: 'Your TechSprout verification code',
    text: message,
    html: `<p>${safeMessage}</p>`,
  })
}

export async function sendPlatformNotificationEmail(
  email: string,
  subject: string,
  message: string,
  attachments: { filename: string; path: string }[] = [],
) {
  const setting = await SystemSetting.findOne({ key: 'notifications' }).lean()
  if (setting?.value === false) {
    console.info(`Notifications are disabled; email was not sent to ${email}: ${subject}`)
    return false
  }
  const safeMessage = escapeHtml(message)
  return sendEmail({
    to: email,
    subject,
    text: message,
    html: `<p>${safeMessage.replace(/\n/g, '<br>')}</p>`,
    ...(attachments.length ? { attachments } : {}),
  })
}

export async function sendOfferLetterEmail(
  email: string,
  offerLetterId: string,
  internshipTitle: string,
  filePath: string,
) {
  const message = `Your offer for ${internshipTitle} is ready. Offer letter ID: ${offerLetterId}. A copy is attached and is also available in your TechSprout dashboard.`
  const safeMessage = escapeHtml(message)
  return sendEmail({
    to: email,
    subject: `Internship offer: ${internshipTitle}`,
    text: message,
    html: `<p>${safeMessage}</p>`,
    attachments: [{ filename: `${offerLetterId}.pdf`, path: filePath }],
  })
}
