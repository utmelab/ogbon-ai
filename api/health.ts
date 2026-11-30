import { onRequestGet } from '../functions/api/health'
import { sendResponse } from './_lib/bridge'

type NodeResponse = {
  status: (code: number) => NodeResponse
  setHeader: (name: string, value: string) => void
  send: (body: string) => void
  end: () => void
}

export default async function handler(_req: unknown, res: NodeResponse) {
  await sendResponse(res, await onRequestGet())
}
