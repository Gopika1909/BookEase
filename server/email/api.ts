import { createHash, randomBytes, pbkdf2, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { gmailError, gmailSetup, gmailTransport } from './gmail.ts'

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
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const validity = 15 * 60_000

export function createEmailApi(
  env: Record<string, string>,
  transport: ResetTransport | null = gmailTransport(env),
  memory = false,
  now = Date.now,
) {
  if (!memory) mkdirSync('.bookease', { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(memory ? ':memory:' : '.bookease/auth.sqlite')
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY, salt TEXT NOT NULL, hash BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS resets(email TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL);
  `)
  const limits = new Map<string, { count: number; until: number }>()
  const sending = new Set<string>()
  function limited(key: string, maximum: number) {
    const now = Date.now()
    for (const [id, limit] of limits) if (limit.until <= now) limits.delete(id)
    const entry = limits.get(key) || { count: 0, until: now + 15 * 60_000 }
    limits.set(key, entry)
    return ++entry.count > maximum
  }
  const find = (email: string) => db.prepare('SELECT salt,hash FROM accounts WHERE email=?').get(email)
  const savePassword = 'INSERT INTO accounts(email,salt,hash) VALUES (?,?,?)'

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
    if (req.headers['content-type']?.split(';')[0] !== 'application/json')
      return fail(415, 'Expected JSON.')
    let input
    try {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4096) return fail(413, 'Request too large.')
      }
      input = JSON.parse(body)
    } catch {
      return fail(400, 'Invalid request.')
    }
    const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
    const password = input?.password
    const ip = req.socket.remoteAddress
    const slow = 'Too many attempts. Please try again in 15 minutes.'
    if (limited('all:' + ip, 120)) return fail(429, slow)
    if (
      path !== '/reset' &&
      (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254)
    ) {
      return fail(400, 'Enter a valid email address.')
    }
    if (path === '/lookup') return reply(200, { exists: !!find(email) })
    if (path === '/forgot') {
      if (email.endsWith('@example.com'))
        return fail(400, 'This is a demo address. Sign up with a real email to receive a reset link.')
      if (!transport) return fail(503, gmailSetup)
      const blocked = sending.has(email) || limited('send:' + ip, 10) || limited('email:' + email, 4)
      if (blocked) return fail(429, slow)
      db.prepare('DELETE FROM resets WHERE expires <= ?').run(now())
      const previous = db.prepare('SELECT expires FROM resets WHERE email=?').get(email)
      if (previous && Number(previous.expires) - validity + 30_000 > now())
        return fail(429, 'Wait 30 seconds before requesting another link.')
      // Legacy accounts exist only in the browser.
      if (!find(email) && input.legacy !== true)
        return fail(400, 'Sign up with this email before requesting a reset.')
      const token = randomBytes(32).toString('hex')
      const link = origin + '/#reset-password/' + token
      const localHint = env.BOOKEASE_ORIGIN ? '' : 'Open this link on the computer running BookEase.'
      sending.add(email)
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
        if (!result.accepted.includes(email))
          return fail(502, 'Gmail did not accept this email. Please try again.')
        db.prepare('INSERT OR REPLACE INTO resets(email,digest,expires) VALUES (?,?,?)').run(
          email,
          digest(token),
          now() + validity,
        )
        return reply(200, { sent: true, local: !!localHint })
      } catch (error) {
        return fail(502, gmailError(error))
      } finally {
        sending.delete(email)
      }
    }
    if (path !== '/login' && path !== '/register' && path !== '/reset') return fail(404, 'Unknown action.')
    if (typeof password !== 'string' || !password || password.length > 512)
      return fail(400, 'Enter a valid password.')
    if (limited('auth:' + ip, 30)) return fail(429, slow)
    if (path === '/login') {
      const account = find(email)
      if (!account) return reply(200, { legacy: true })
      const hash = await derive(password, String(account.salt), 600000, 32, 'sha256')
      if (!timingSafeEqual(hash, account.hash as Uint8Array))
        return fail(400, 'Incorrect password. Try again or reset it.')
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
      const result = db.prepare(savePassword + ' ON CONFLICT DO NOTHING').run(email, salt, hash)
      if (!result.changes) return fail(409, 'Account already exists. Please sign in.')
      return reply(200, { approved: true })
    }
    if (typeof input.token !== 'string' || !/^[a-f0-9]{64}$/.test(input.token)) return fail(410, invalid)
    const key = digest(input.token)
    const hash = await derive(password, salt, 600000, 32, 'sha256')
    db.exec('BEGIN IMMEDIATE')
    try {
      const record = db
        .prepare('DELETE FROM resets WHERE digest=? AND expires>? RETURNING email')
        .get(key, now())
      if (!record) {
        db.exec('ROLLBACK')
        return fail(410, invalid)
      }
      db.prepare(
        savePassword + ' ON CONFLICT(email) DO UPDATE SET salt=excluded.salt,hash=excluded.hash',
      ).run(record.email, salt, hash)
      db.exec('COMMIT')
      return reply(200, { email: record.email })
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return (req: IncomingMessage, res: ServerResponse) =>
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Could not update the account. Please try again.' }))
    })
}
