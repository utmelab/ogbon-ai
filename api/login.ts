import { onRequestPost } from '../functions/api/login'
import { env, handler } from './_lib/bridge'

export default handler(({ request }) => onRequestPost({ request, env: env() }))
