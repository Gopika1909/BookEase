import { digest, type State } from '../state.js'

export type Password = { salt: string; hash: Uint8Array }
export type Reset = { digest: string; expires: number }
export interface Accounts {
  find(email: string): Promise<Password | null>
  register(email: string, password: Password): Promise<boolean>
  reserve(email: string, reset: Reset, cutoff: number): Promise<boolean>
  cancel(email: string, key: string): Promise<void>
  reset(token: string, password: Password, now: number): Promise<string | null>
}

// Keep the verifier and the active reset together. One conditional write both
// consumes the link and replaces the password, even across different functions.
type RecordData = { email: string; salt: string; hash: string; reset?: Reset }
export const accountId = (email: string) => digest(email).slice(0, 32)
const path = (email: string) => 'accounts/' + accountId(email)
const encode = (email: string, password: Password) => ({
  email,
  salt: password.salt,
  hash: Buffer.from(password.hash).toString('base64'),
})

export function sharedAccounts(state: State): Accounts {
  return {
    async find(email) {
      const item = await state.read<RecordData>(path(email))
      if (!item || item.data.email !== email) return null
      return { salt: item.data.salt, hash: Buffer.from(item.data.hash, 'base64') }
    },
    async register(email, password) {
      return state.write(path(email), encode(email, password))
    },
    async reserve(email, reset, cutoff) {
      const item = await state.read<RecordData>(path(email))
      if (!item || item.data.email !== email || (item.data.reset && item.data.reset.expires > cutoff))
        return false
      return state.write(path(email), { ...item.data, reset }, item.version)
    },
    async cancel(email, key) {
      const item = await state.read<RecordData>(path(email))
      if (item?.data.reset?.digest === key)
        await state.write(path(email), { ...item.data, reset: undefined }, item.version)
    },
    async reset(token, password, now) {
      const key = 'accounts/' + token.slice(0, 32)
      const item = await state.read<RecordData>(key)
      const reset = item?.data.reset
      if (!item || !reset || reset.expires <= now || reset.digest !== digest(token)) return null
      const { email } = item.data
      return (await state.write(key, encode(email, password), item.version)) ? email : null
    },
  }
}

