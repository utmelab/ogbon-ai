import { onRequestPost } from '../functions/api/payment-proof'
import { env, handler } from './_lib/bridge'

export const config = {
  api: { bodyParser: false },
}

export default handler(({ request }) => onRequestPost({ request, env: env() }))
