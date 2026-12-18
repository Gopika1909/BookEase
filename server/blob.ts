import { BlobPreconditionFailedError, get, put } from '@vercel/blob'
import type { State } from './state.js'

export const blobState: State = {
  async read<T>(key: string) {
    const result = await get(key + '.json', { access: 'private', useCache: false })
    if (!result) return null
    if (result.statusCode !== 200) throw new Error('Cannot read auth state')
    return { data: (await new Response(result.stream).json()) as T, version: result.blob.etag }
  },
  async write(key, data, version) {
    try {
      await put(key + '.json', JSON.stringify(data), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: !!version,
        ifMatch: version,
        ttlDays: key.startsWith('accounts/') ? undefined : 1,
      })
      return true
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return false
      // A simultaneous first write can also fail with a generic already-exists error.
      if (!version && (await blobState.read(key))) return false
      throw error
    }
  },
}

