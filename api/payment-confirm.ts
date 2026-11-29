import { onRequestPost } from '../functions/api/payment-confirm'
import { handler } from './_lib/bridge'

export default handler(({ request }) => onRequestPost({ request }))
