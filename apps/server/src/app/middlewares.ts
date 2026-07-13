import { getConnInfo } from 'hono/bun'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { rateLimiter, RedisStore } from 'hono-rate-limiter'

import { env } from '../lib/env'
import { logger } from '../lib/logger'
import { redisClient } from '../lib/redis'

type Variables = {
  lang: 'en' | 'hi'
}

export const languageMiddleware = createMiddleware<{
  Variables: Variables
}>(async (c, next) => {
  const lang = c.req.query('lang')
  if (lang !== 'en' && lang !== 'hi') {
    throw new HTTPException(400, { message: 'invalid lang' })
  }
  c.set('lang', lang || 'en')
  return next()
})

export const chatbotRateLimitMiddleware = rateLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX_REQUESTS,
  keyGenerator: (c) => {
    logger.debug(`x-forwarded-for - ${c.req.header('x-forwarded-for')}`)
    logger.debug(`x-real-ip - ${c.req.header('x-real-ip')}`)
    logger.debug(`remote address - ${getConnInfo(c).remote.address}`)
    return getConnInfo(c).remote.address ?? ''
  },
  skip: () => {
    return env.NODE_ENV === 'development'
  },
  store: new RedisStore({
    client: {
      decr: redisClient.decr,
      del: redisClient.del,
      scriptLoad: (script) => {
        return redisClient.send('SCRIPT', ['LOAD', script])
      },
      evalsha: (sha, keys, args) => {
        return redisClient.send('EVALSHA', [
          sha,
          keys.length.toString(),
          ...keys.map(String),
          ...args.map(String),
        ])
      },
    },
  }),
})
