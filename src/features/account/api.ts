async function post(path: string, body: Record<string, unknown>, timeout: number, fallback: string) {
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  }).catch(() => null)
  const data = await response?.json().catch(() => null)
  if (!response?.ok || !data) throw new Error(data?.error || fallback)
  return data
}

export function emailApi(
  action: 'lookup' | 'login' | 'register' | 'forgot' | 'reset',
  body: Record<string, unknown>,
) {
  return post(
    'email/' + action,
    body,
    action === 'forgot' ? 35000 : 20000,
    'Could not reach the account service. Please try again.',
  )
}

export async function requestSms(number: string, code?: string): Promise<string> {
  const action = code === undefined ? 'send' : 'verify'
  const data = await post(
    'otp/' + action,
    { phone: '+91' + number, code },
    25000,
    'SMS service unavailable. Please try again.',
  )
  if (action === 'send' && data?.status === 'pending') return ''
  if (action === 'verify' && data?.status === 'approved' && data.identity?.startsWith('sms:')) {
    return data.identity
  }
  throw new Error('Unexpected SMS response. Please try again.')
}

