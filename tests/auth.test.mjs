import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createEmailApi } from '../server/email/api.ts'
import { sharedAccounts } from '../server/email/accounts.ts'
import { createOtpApi } from '../server/otp/api.ts'
import { memoryState } from '../server/state.ts'
import { vercelRoute } from '../server/http.ts'

async function fixture(t) {
  const state = memoryState()
  const sid = 'VA' + '1'.repeat(32)
  const phone = '+919000000000'
  let now = Date.now()
  let link
  const gmail = {
    async sendMail(message) {
      link = message.text.match(/reset-password\/([a-f0-9]+)/)[1]
      return { accepted: [message.to.address] }
    },
  }
  const twilio = async (url, options) => {
    if (!options.body) return Response.json({ sid, code_length: 6 })
    const verification = 'VE' + '2'.repeat(32)
    const check = url.endsWith('/VerificationCheck')
    if (check) assert.equal(options.body.get('VerificationSid'), verification)
    const approved = check && options.body.get('Code') === '123456'
    return Response.json({
      to: phone,
      service_sid: sid,
      sid: verification,
      status: approved ? 'approved' : 'pending',
    })
  }
  // A new handler per request simulates separate function instances.
  const server = createServer((req, res) => {
    const handler = req.url.startsWith('/api/email/')
      ? vercelRoute(
          'email',
          createEmailApi(env, sharedAccounts(state), state, gmail, () => now),
        )
      : vercelRoute('otp', createOtpApi(env, twilio, state))
    return handler(req, res)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const env = {
    BOOKEASE_ORIGIN: origin,
    GMAIL_USER: 'test@example.org',
    TWILIO_VERIFY_SERVICE_SID: sid,
    TWILIO_ACCOUNT_SID: 'AC' + '3'.repeat(32),
    TWILIO_AUTH_TOKEN: 'test',
  }
  process.env.BOOKEASE_ORIGIN = origin
  process.env.BLOB_READ_WRITE_TOKEN = 'mock'
  return {
    phone,
    token: () => link,
    advance: (ms) => {
      now += ms
    },
    async post(path, body, expected, source = origin) {
      const response = await fetch(origin + '/api/' + path, {
        method: 'POST',
        headers: { origin: source, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await response.json()
      assert.equal(response.status, expected, JSON.stringify(json))
      return json
    },
  }
}

test('shared account state, single-use reset, expiry and origin checks', async (t) => {
  const { post, token, advance } = await fixture(t)
  const email = 'creator@example.org'
  const original = { email, password: 'Example!123' }
  const password = 'NewExample!123'
  await post('email/register', original, 403, 'https://unrelated.example')
  await post('email/register', original, 200)
  await post('email/register', original, 409)
  assert.equal((await post('email/lookup', { email }, 200)).exists, true)
  await post('email/login', original, 200)
  await post('email/forgot', { email }, 200)
  await post('email/forgot', { email }, 429)
  const reset = { token: token(), password }
  await post('email/reset', reset, 200)
  await post('email/reset', reset, 410)
  await post('email/login', original, 400)
  await post('email/login', { email, password }, 200)
  await post('email/forgot', { email }, 200)
  advance(16 * 60_000)
  await post('email/reset', { token: token(), password }, 410)
})

test('OTP flows across requests and cannot be replayed', async (t) => {
  const { post, phone } = await fixture(t)
  await post('otp/send', {}, 400)
  await post('otp/send', { phone }, 200)
  await post('otp/send', { phone }, 429)
  await post('otp/verify', { phone, code: '000000' }, 400)
  const check = { phone, code: '123456' }
  assert.equal((await post('otp/verify', check, 200)).status, 'approved')
  await post('otp/verify', check, 410)
})

