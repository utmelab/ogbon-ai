type NodeRequest = {
  method?: string
  headers: Record<string, string | string[] | undefined>
  url?: string
  body?: unknown
  on?: (event: string, listener: (...args: unknown[]) => void) => void
}

type NodeResponse = {
  status: (code: number) => NodeResponse
  setHeader: (name: string, value: string) => void
  send: (body: string) => void
  end: () => void
}

function headersFrom(req: NodeRequest) {
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers || {})) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
  }
  return headers
}

async function bodyFrom(req: NodeRequest) {
  if (req.body !== undefined) {
    if (typeof req.body === 'object') return JSON.stringify(req.body)
    return String(req.body)
  }
  if (!req.on) return undefined

  const chunks: Uint8Array[] = []
  await new Promise<void>((resolve, reject) => {
    req.on?.('data', (chunk: Uint8Array | string) => {
      chunks.push(typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk)
    })
    req.on?.('end', resolve)
    req.on?.('error', reject)
  })

  if (!chunks.length) return undefined
  const size = chunks.reduce((total, chunk) => total + chunk.byteLength, 0)
  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

export async function toRequest(req: NodeRequest) {
  const method = req.method || 'GET'
  const body = method === 'GET' || method === 'HEAD' ? undefined : await bodyFrom(req)
  return new Request(`https://${req.headers.host || 'localhost'}${req.url || '/'}`, {
    method,
    headers: headersFrom(req),
    body,
  })
}

export async function sendResponse(res: NodeResponse, response: Response) {
  res.status(response.status)
  response.headers.forEach((value, name) => res.setHeader(name, value))
  res.send(await response.text())
}

export function env() {
  return process.env
}

export function handler(
  action: (context: { request: Request; env: NodeJS.ProcessEnv }) => Promise<Response>,
) {
  return async (req: NodeRequest, res: NodeResponse) => {
    try {
      const response = await action({ request: await toRequest(req), env: env() })
      await sendResponse(res, response)
    } catch (error) {
      console.error('API error', error)
      res.status(500).send(JSON.stringify({ ok: false, error: 'Internal server error.' }))
    }
  }
}
