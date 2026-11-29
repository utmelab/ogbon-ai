import { onRequestGet } from '../functions/api/health'
import { sendResponse, toRequest } from './_lib/bridge'

export default async function handler(_req: any, res: any) {
  await sendResponse(res, await onRequestGet())
}
