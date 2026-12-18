import { createHmac } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { limiter, memoryState } from '../state.js'
import { clientIp, readInput } from '../http.js'
import { SetupError, twilioClient } from './twilio.js'

type TwilioResult = { sid?: string; service_sid?: string; status?: string; to?: string; code?: number }
const expired = 'This code has expired. Please request a new one.'

type Pending = { sid: string; expires: number }
export function createOtpApi(env: Record<string, string>, request = fetch, state = memoryState()) {
  let service: string | null = null
  const limited = limiter(state, 600_000)
  return async function otp(req: IncomingMessage, res: ServerResponse) {
    const reply = (status: number, data: Record<string, string>) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    const fail = (status: number, error: string) => reply(status, { error })
    const send = req.url === '/send'
    if (!send && req.url !== '/verify') return fail(404, 'Unknown SMS action.')
    if (req.method !== 'POST') return fail(405, 'POST required.')
    const { origin, host } = req.headers
    if (
      !origin ||
      !host ||
      (env.BOOKEASE_ORIGIN && origin !== env.BOOKEASE_ORIGIN) ||
      !['http://' + host, 'https://' + host].includes(origin)
    ) {
      return fail(403, 'Use this app to request a code.')
    }
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      return fail(415, 'Expected JSON.')
    }
    let input
    try {
      input = await readInput(req, 512)
    } catch (err) {
      if (err instanceof RangeError) return fail(413, 'Request too large.')
      return fail(400, 'Invalid request.')
    }
    const phone = input?.phone
    const code = input?.code
    if (typeof phone !== 'string' || !/^\+91[6-9]\d{9}$/.test(phone)) {
      return fail(400, 'Please enter a valid Indian mobile number.')
    }
    if (!send && (typeof code !== 'string' || !/^\d{6}$/.test(code))) {
      return fail(400, 'Enter the six digits from your SMS.')
    }
    let client
    try {
      client = twilioClient(env, request)
    } catch (error) {
      return fail(503, error instanceof SetupError ? error.message : 'Check the SMS configuration.')
    }

    const action = send ? 'Verifications' : 'VerificationCheck'
    const identity = 'sms:' + createHmac('sha256', env.TWILIO_AUTH_TOKEN.trim()).update(phone).digest('hex')
    const path = 'sms/' + identity.slice(4)
    try {
      if (
        (await limited(action + ':' + clientIp(req), send ? 10 : 30)) ||
        (await limited(action + ':' + identity, 5))
      )
        return fail(429, 'Too many attempts. Please try again in 10 minutes.')
      const active = await state.read<Pending>(path)
      if (!send && (!active || active.data.expires <= Date.now())) return fail(410, expired)
      service ??= await client.findService()
      if (!service) return fail(503, 'No BookEase Verify service found. Run npm run twilio:setup.')
      if (send && (await limited('cooldown:' + identity, 1, 30_000)))
        return fail(429, 'Wait 30 seconds before requesting another SMS.')
      const response = await client.call(
        '/' + service + '/' + action,
        send ? { To: phone, Channel: 'sms' } : { VerificationSid: active!.data.sid, Code: code },
      )
      const result: TwilioResult = await response.json()
      if (!response.ok) {
        if (send && response.status === 404) {
          service = null
          return fail(503, 'Check the Verify Service SID with npm run twilio:setup.')
        }
        if (!send && (response.status === 404 || result.code === 60202)) {
          return fail(410, expired)
        }
        if (response.status === 429 || result.code === 60202 || result.code === 60203) {
          return fail(429, 'Too many attempts. Please wait before trying again.')
        }
        if (result.code === 60223) return fail(403, 'Enable the SMS channel for your Verify service.')
        if (result.code === 21608)
          return fail(403, 'Verify this recipient in your Twilio trial account first.')
        if (result.code === 60605) return fail(403, 'Enable India in Twilio Verify Geo Permissions.')
        if (result.code === 60200) return fail(400, 'Check the mobile number and try again.')
        const reference = Number.isInteger(result.code) ? ' (' + result.code + ')' : ''
        return fail(
          502,
          'Twilio rejected the request' + reference + '. Check the Verify logs in Twilio Console.',
        )
      }
      if (
        result.to !== phone ||
        result.service_sid !== service ||
        !result.sid ||
        !/^VE[\da-f]{32}$/i.test(result.sid)
      ) {
        return fail(502, 'Could not confirm the Twilio verification request.')
      }
      if (send) {
        if (result.status !== 'pending') return fail(502, 'SMS could not be sent. Please try again.')
        if (!(await state.write(path, { sid: result.sid, expires: Date.now() + 600_000 }, active?.version)))
          return fail(409, 'A newer code was requested. Use the latest SMS.')
        return reply(200, { status: 'pending' })
      }
      if (!active || result.sid !== active.data.sid) return fail(410, expired)
      if (result.status !== 'approved') return fail(400, 'Incorrect code. Check your SMS and try again.')
      if (!(await state.write(path, { sid: result.sid, expires: 0 }, active.version)))
        return fail(410, expired)
      return reply(200, { status: 'approved', identity })
    } catch (error) {
      if (error instanceof SetupError) return fail(503, error.message)
      return fail(502, 'Could not reach Twilio. Check your connection and try again.')
    }
  }
}

