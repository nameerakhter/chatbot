import type { App } from '@nata-chatbot/server'
import { hc } from 'hono/client'

import { env } from './env'

export const apiBaseUrl = env.VITE_API_BASE_URL ?? ''

export const honoClient = hc<App>(apiBaseUrl, {
  init: { credentials: 'include' },
})
