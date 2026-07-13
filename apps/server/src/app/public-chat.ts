import { zValidator } from '@hono/zod-validator'
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  validateUIMessages,
  type UIMessage,
} from 'ai'
import { Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import * as z from 'zod'

import { createPublicChatbotAgent } from '../agent/public-chatbot-agent'
import { prisma } from '../config/db'
import { logger } from '../lib/logger'
import { extractTextFromUIMessage } from '../lib/message'

import { chatbotRateLimitMiddleware, languageMiddleware } from './middlewares'

type PublicChatAppVariables = {
  sessionId: string
  lang: 'en' | 'hi'
}

const chatSessionMiddlware = createMiddleware<{
  Variables: PublicChatAppVariables
}>(async (c, next) => {
  const lang = c.get('lang')
  const sessionId = getCookie(c, 'public-chat-session-id')
  logger.info({ sessionId }, 'public chat session id from cookie')

  if (sessionId) {
    const chatSession = await prisma.chatSession.findUnique({
      where: { id: sessionId, type: 'PUBLIC' },
    })
    if (chatSession) {
      c.set('sessionId', chatSession.id)
      return next()
    }
  }

  const chatSession = await prisma.chatSession.create({
    data: {
      type: 'PUBLIC',
      languagePreference: lang === 'en' ? 'ENGLISH' : 'HINDI',
    },
  })
  setCookie(c, 'public-chat-session-id', chatSession.id, {
    sameSite: 'None',
    secure: true,
  })
  c.set('sessionId', chatSession.id)
  return next()
})

export const publicChatApp = new Hono<{
  Variables: PublicChatAppVariables
}>()
  .use(languageMiddleware)
  .use(chatSessionMiddlware)
  .use(async (c, next) => {
    if (!c.get('sessionId')) {
      throw new HTTPException(400, { message: 'missing session id' })
    }
    return next()
  })
  .get('/', async function getAllMessages(c) {
    const sessionId = c.get('sessionId')
    const chatSessionMessages = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    })

    if (chatSessionMessages.length === 0) {
      return c.json({ messages: [] })
    }

    const messages = await validateUIMessages({
      messages: chatSessionMessages.map((message) => {
        const uiMessage: UIMessage = {
          id: message.id,
          role: message.role === 'USER' ? 'user' : 'assistant',
          parts: message.contentParts as UIMessage['parts'],
        }
        return uiMessage
      }),
    })

    return c.json({
      messages,
    })
  })
  .use(chatbotRateLimitMiddleware)
  .post(
    '/',
    zValidator(
      'json',
      z.object({
        messages: z.custom<UIMessage[]>(),
      }),
    ),
    async function chat(c) {
      const messages = c.req.valid('json').messages

      const userMessage = messages[messages.length - 1]
      if (userMessage.role !== 'user') {
        throw new HTTPException(400, {
          message: 'last message must be from user',
        })
      }
      await prisma.chatMessage.create({
        data: {
          role: 'USER',
          // convert content to JSON serializable format
          contentParts: JSON.parse(JSON.stringify(userMessage.parts)),
          contentText: extractTextFromUIMessage(userMessage),
          sessionId: c.get('sessionId'),
        },
      })

      const modelMessages = await convertToModelMessages(messages)

      const chatbotAgent = createPublicChatbotAgent({
        languagePreference: c.get('lang') === 'en' ? 'english' : 'hindi',
      })

      const response = await chatbotAgent({
        messages: modelMessages,
        onStreamFinish: async ({ responseMessage }) => {
          await prisma.chatMessage.create({
            data: {
              role: 'ASSISTANT',
              // convert content to JSON serializable format
              contentParts: JSON.parse(JSON.stringify(responseMessage.parts)),
              contentText: extractTextFromUIMessage(responseMessage),
              sessionId: c.get('sessionId'),
            },
          })
        },
      })

      const headers = new Headers()
      c.res.headers.forEach((value, key) => {
        headers.append(key, value)
      })
      return createUIMessageStreamResponse({ stream: response, headers })
    },
  )
