import nodemailer from 'nodemailer'

export const gmailSetup =
  'Set GMAIL_USER and a 16-character Google App Password in GMAIL_APP_PASSWORD in .env.local.'

export function gmailOptions(env: Record<string, string>) {
  const user = env.GMAIL_USER?.trim()
  const pass = env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!user || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(user) || pass?.length !== 16) return null
  return {
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    socketTimeout: 12000,
    dnsTimeout: 5000,
  }
}

export function gmailTransport(env: Record<string, string>) {
  const options = gmailOptions(env)
  return options && nodemailer.createTransport(options)
}

// Raw SMTP errors can expose addresses.
export function gmailError(error: unknown) {
  const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number }
  if (responseCode === 534 || responseCode === 535 || code === 'EAUTH')
    return 'Gmail sign-in failed. Check GMAIL_USER and generate a new Google App Password for BookEase.'
  if (responseCode === 421 || responseCode === 454 || (responseCode === 550 && code !== 'EENVELOPE'))
    return 'Gmail temporarily blocked sending. Please try again later.'
  if (code === 'EENVELOPE') return 'Gmail could not accept this email address. Use Edit to check it.'
  return 'Could not send through Gmail. Check the server connection and try again.'
}

