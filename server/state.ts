import { createHash } from 'node:crypto'

export const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export type Snapshot<T> = { data: T; version: string }
export interface State {
  read<T>(key: string): Promise<Snapshot<T> | null>
  // No version means create-only. A stale version must never overwrite newer state.
  write<T>(key: string, data: T, version?: string): Promise<boolean>
}

export function memoryState(): State {
  const records = new Map<string, Snapshot<unknown>>()
  let revision = 0
  return {
    async read<T>(key: string) {
      return (records.get(key) as Snapshot<T> | undefined) ?? null
    },
    async write(key, data, version) {
      if (records.get(key)?.version !== version) return false
      records.set(key, { data, version: String(++revision) })
      if (revision % 100 === 0) {
        const now = Date.now()
        for (const [id, item] of records) {
          const value = item.data as { until?: number; expires?: number }
          if ((value.until ?? value.expires ?? Infinity) <= now) records.delete(id)
        }
      }
      return true
    },
  }
}

export function limiter(state: State, duration: number) {
  return async (key: string, maximum: number, window = duration) => {
    const path = 'limits/' + digest(key)
    for (let i = 0; i < 3; i++) {
      const current = await state.read<{ count: number; until: number }>(path)
      const now = Date.now()
      const entry = current && current.data.until > now ? current.data : { count: 0, until: now + window }
      if (entry.count >= maximum) return true
      if (await state.write(path, { count: entry.count + 1, until: entry.until }, current?.version))
        return false
    }
    return true
  }
}

