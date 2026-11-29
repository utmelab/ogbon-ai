import { onRequestPost } from '../functions/api/request-access'
import { env, handler } from './_lib/bridge'

export default handler(({ request }) => onRequestPost({ request, env: env() }))
