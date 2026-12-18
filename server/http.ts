import type { IncomingMessage, ServerResponse } from 'node:http'

export function clientIp(req: IncomingMessage) {
  const ip = req.headers['x-vercel-forwarded-for']
  if (process.env.VERCEL && typeof ip === 'string') return ip.split(',')[0].trim()
  return req.socket.remoteAddress
}

export async function readInput(req: IncomingMessage & { body?: unknown }, limit: number) {
  if (Number(req.headers['content-length']) > limit) throw new RangeError()
  if (req.body !== undefined) {
    const raw = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body)
    if (Buffer.byteLength(raw) > limit) throw new RangeError()
    return JSON.parse(raw)
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new RangeError()
    chunks.push(Buffer.from(chunk))
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function vercelRoute(
  prefix: 'email' | 'otp',
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const path = req.url?.split('?')[0] ?? ''
    const base = '/api/' + prefix
    if (!process.env.BOOKEASE_ORIGIN || !process.env.BLOB_READ_WRITE_TOKEN) {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ error: 'Account services are not configured for this environment.' }))
      return
    }
    req.url = path.startsWith(base + '/') ? path.slice(base.length) : '/'
    return handler(req, res)
  }
}

