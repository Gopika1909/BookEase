import { randomBytes, pbkdf2, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { digest, limiter, memoryState } from '../state.js'
import { accountId, type Accounts } from './accounts.js'
import { clientIp, readInput } from '../http.js'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { gmailError, gmailSetup, gmailTransport } from './gmail.js'

type ResetTransport = {
  sendMail(message: {
    from: { name: string; address: string }
    to: { name: string; address: string }
    subject: string
    text: string
    html: string
  }): Promise<{ accepted: unknown[] }>
}

const derive = promisify(pbkdf2)
const invalid = 'This link has expired or was already used. Request a new reset link.'
const validity = 15 * 60_000

export function createEmailApi(
  env: Record<string, string>,
  accounts: Accounts,
  state = memoryState(),
  transport: ResetTransport | null = gmailTransport(env),
  now = Date.now,
) {
  const limited = limiter(state, validity)
  async function handle(req: IncomingMessage, res: ServerResponse) {
    function reply(status: number, body: object) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    const fail = (status: number, error: string) => reply(status, { error })
    const path = req.url
    if (req.method !== 'POST') return fail(405, 'POST required.')
    const origin = req.headers.origin
    // Reset links use this origin.
    if (
      !origin ||
      !(env.BOOKEASE_ORIGIN
        ? origin === env.BOOKEASE_ORIGIN
        : /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(origin)) ||
      new URL(origin).host !== req.headers.host
    )
      return fail(403, 'Open BookEase at its configured address.')
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415, 'Expected JSON.')
    let input
    try {
      input = await readInput(req, 4096)
    } catch (err) {
      if (err instanceof RangeError) return fail(413, 'Request too large.')
      return fail(400, 'Invalid request.')
    }
    const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
    const password = input?.password
    const ip = clientIp(req)
    const slow = 'Too many attempts. Please try again in 15 minutes.'
    if (!['/lookup', '/forgot', '/login', '/register', '/reset'].includes(path ?? ''))
      return fail(404, 'Unknown action.')
    if (path !== '/reset' && (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254)) {
      return fail(400, 'Enter a valid email address.')
    }
    if (path === '/lookup') {
      if (await limited('lookup:' + ip, 120)) return fail(429, slow)
      return reply(200, { exists: !!(await accounts.find(email)) })
    }
    if (path === '/forgot') {
      if (email.endsWith('@example.com'))
        return fail(400, 'This is a demo address. Sign up with a real email to receive a reset link.')
      if (!transport) return fail(503, gmailSetup)
      if ((await limited('send:' + ip, 10)) || (await limited('email:' + email, 4))) return fail(429, slow)
      if (!(await accounts.find(email)) && (env.BOOKEASE_ORIGIN || input.legacy !== true))
        return fail(400, 'Sign up with this email before requesting a reset.')
      const token = accountId(email) + randomBytes(16).toString('hex')
      const reset = { digest: digest(token), expires: now() + validity }
      if (!(await accounts.reserve(email, reset, reset.expires - 30_000)))
        return fail(429, 'Wait 30 seconds before requesting another link.')
      const link = origin + '/#reset-password/' + token
      const localHint = env.BOOKEASE_ORIGIN ? '' : 'Open this link on the computer running BookEase.'
      try {
        const result = await transport.sendMail({
          from: { name: 'BookEase', address: env.GMAIL_USER.trim() },
          to: { name: '', address: email },
          subject: 'Reset your BookEase password',
          text:
            'Use this link to reset your BookEase password within 15 minutes. It works once.\n\n' +
            link +
            '\n\n' +
            localHint +
            '\nIf you did not request this, ignore this email.',
          html: `<div style="max-width:500px;margin:auto;padding:24px;font:16px/1.5 Arial,sans-serif;color:#19191f">
              <h2>Reset your BookEase password</h2>
              <p>This link works once and expires in 15 minutes. ${localHint}</p>
              <p><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#19191f;color:#fff;text-decoration:none">Reset password</a></p>
              <p>If the button doesn't work, copy the full link into your browser.</p>
              <p style="overflow-wrap:anywhere;word-break:break-all;font-size:13px">${link}</p>
              <p>If you didn't request a reset, ignore this email.</p>
            </div>`,
        })
        if (!result.accepted.includes(email)) {
          await accounts.cancel(email, reset.digest)
          return fail(502, 'Gmail did not accept this email. Please try again.')
        }
        return reply(200, { sent: true, local: !!localHint })
      } catch (error) {
        await accounts.cancel(email, reset.digest)
        return fail(502, gmailError(error))
      }
    }
    if (typeof password !== 'string' || !password || password.length > 512)
      return fail(400, 'Enter a valid password.')
    if (await limited('auth:' + ip, 30)) return fail(429, slow)
    if (path === '/login') {
      const account = await accounts.find(email)
      if (!account) return reply(200, { legacy: true })
      const hash = await derive(password, String(account.salt), 600000, 32, 'sha256')
      if (!timingSafeEqual(hash, account.hash)) return fail(400, 'Incorrect password. Try again or reset it.')
      return reply(200, { approved: true })
    }
    if (
      password.length < 8 ||
      !/[a-z]/i.test(password) ||
      !/\d/.test(password) ||
      !/[^a-z0-9\s]/i.test(password)
    ) {
      return fail(400, 'Use 8+ characters with a letter, a number and a symbol.')
    }
    const salt = randomBytes(16).toString('hex')
    if (path === '/register') {
      const hash = await derive(password, salt, 600000, 32, 'sha256')
      if (!(await accounts.register(email, { salt, hash })))
        return fail(409, 'Account already exists. Please sign in.')
      return reply(200, { approved: true })
    }
    if (typeof input.token !== 'string' || !/^[a-f0-9]{64}$/.test(input.token)) return fail(410, invalid)
    const hash = await derive(password, salt, 600000, 32, 'sha256')
    const updated = await accounts.reset(input.token, { salt, hash }, now())
    if (!updated) return fail(410, invalid)
    return reply(200, { email: updated })
  }
  return (req: IncomingMessage, res: ServerResponse) =>
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Could not update the account. Please try again.' }))
    })
}

