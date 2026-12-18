export type Profile = { first: string; last: string; username: string; photo: string }
type Account = {
  profile?: Profile
  password?: { salt: string; digest: string }
  color?: string
  font?: string
}

const demos = ['aarya@example.com', 'aanya@example.com', 'aarav@example.com']
const prefix = 'bookease:creator:'

export function accountFor(id: string): Account | null {
  const saved = localStorage.getItem(prefix + id)
  if (saved) return JSON.parse(saved)
  return demos.includes(id) ? {} : null
}

export function saveAccount(id: string, changes: Account) {
  localStorage.setItem(prefix + id, JSON.stringify({ ...accountFor(id), ...changes }))
}

export function taken(name: string, id: string) {
  const slug = name.toLowerCase()
  return (
    ['aarya', 'aanya', 'admin', 'creator', 'aarav'].includes(slug) ||
    Object.keys(localStorage).some(
      (key) =>
        key.startsWith(prefix) &&
        key !== prefix + id &&
        accountFor(key.slice(prefix.length))?.profile?.username.toLowerCase() === slug,
    )
  )
}

export async function matchesPassword(id: string, value: string) {
  const stored = accountFor(id)?.password
  if (!stored) return demos.includes(id) && value === 'Creator@123'

  // Legacy password check.
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(value), 'PBKDF2', false, ['deriveBits'])
  const bytes = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(stored.salt),
      iterations: 600000,
      hash: 'SHA-256',
    },
    key,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bytes))) === stored.digest
}

