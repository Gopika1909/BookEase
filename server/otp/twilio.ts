const base = 'https://verify.twilio.com/v2/Services'
type Service = { sid: string; friendly_name: string; code_length: number; custom_code?: boolean }

export class SetupError extends Error {}

export function twilioClient(env: Record<string, string | undefined>, request = fetch) {
  const sid = env.TWILIO_ACCOUNT_SID?.trim()
  const token = env.TWILIO_AUTH_TOKEN?.trim()
  const configuredService = env.TWILIO_VERIFY_SERVICE_SID?.trim()
  if (!sid || !token) {
    throw new SetupError(
      'Add TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN to .env.local, then run npm run twilio:setup.',
    )
  }
  if (!/^AC[\da-f]{32}$/i.test(sid)) throw new SetupError('Check your Account SID. It must start with AC.')
  if (configuredService && !/^VA[\da-f]{32}$/i.test(configuredService)) {
    throw new SetupError('Check your Verify Service SID. It must start with VA.')
  }
  const headers = { Authorization: 'Basic ' + Buffer.from(sid + ':' + token).toString('base64') }
  async function call(path: string, params?: Record<string, string>) {
    const response = await request(base + path, {
      method: params ? 'POST' : 'GET',
      headers,
      body: params && new URLSearchParams(params),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    })
    if (response.status === 401) {
      throw new SetupError(
        'Twilio rejected the Account SID or Auth Token. Check the live credentials in .env.local.',
      )
    }
    return response
  }

  function validate(service: Service) {
    if (!/^VA[\da-f]{32}$/i.test(service.sid)) throw new SetupError('Invalid Verify service response.')
    if (service.code_length !== 6) throw new SetupError('Set the Twilio Verify code length to 6 digits.')
    if (service.custom_code)
      throw new SetupError('Turn off Custom Code in Twilio Verify so Twilio generates the OTP.')
    return service.sid
  }

  async function findService() {
    const response = await call(configuredService ? '/' + configuredService : '?PageSize=100')
    if (!response.ok)
      throw new SetupError('Cannot access Twilio Verify. Check your account and Verify Service SID.')
    const data = await response.json()
    if (configuredService) return validate(data)
    const matches = (data.services as Service[]).filter((s) => s.friendly_name.toLowerCase() === 'bookease')
    if (matches.length > 1 || (!matches.length && data.meta?.next_page_url)) {
      throw new SetupError('Choose a Verify service by setting TWILIO_VERIFY_SERVICE_SID in .env.local.')
    }
    return matches.length ? validate(matches[0]) : null
  }

  async function createService() {
    const response = await call('', { FriendlyName: 'BookEase', CodeLength: '6' })
    if (!response.ok) throw new SetupError('Could not create a Verify service. Check Twilio Console.')
    return validate(await response.json())
  }
  return { call, findService, createService }
}

