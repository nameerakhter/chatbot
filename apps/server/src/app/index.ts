import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'

import { env } from '../lib/env'
import { getErrorMessage } from '../lib/utils'

import { publicChatApp } from './public-chat'

export const app = new Hono()
  .basePath('/chatbot/api')
  .onError((error, c) => {
    if (error instanceof HTTPException) {
      const errorMessage =
        error.message ?? 'Something went wrong. Please try again later.'
      const statusCode = error.status || 500
      return c.json({ error: errorMessage }, statusCode)
    }
    const errorMessage = getErrorMessage(error)
    return c.json({ error: errorMessage }, 500)
  })
  .use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      exposeHeaders: [
        'Content-Length',
        'Set-Cookie',
        'Content-Encoding',
        'via',
      ],
      allowMethods: ['POST', 'GET', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'x-amz-cf-id',
        'x-amz-cf-pop',
        'x-amzn-requestid',
        'x-amzn-trace-id',
        'x-cache',
        'x-request-id',
      ],
    }),
  )
  .route('/public-chat', publicChatApp)

export type App = typeof app
