import { useChat } from '@ai-sdk/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { createFileRoute } from '@tanstack/react-router'
import { DefaultChatTransport, type UIMessage } from 'ai'
import {
  ArrowRight,
  Calendar,
  CircleMinus,
  ClipboardList,
  Headset,
  Layers,
  MessageSquare,
  Wallet,
  XIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { useForm, useFormState } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from '@/components/ui/conversation'
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form'
import {
  Message,
  MessageContent,
  MessageResponse,
} from '@/components/ui/message'
import NataLogo from '@/components/ui/nata-logo'
import { PromptInputSubmit, PromptInputTextarea } from '@/components/ui/prompt'
import { apiBaseUrl, honoClient } from '@/lib/hono'
import {
  getDataOrThrow,
  getErrorMessage,
  getTextFromMessageParts,
} from '@/lib/utils'

export const Route = createFileRoute('/widget')({
  validateSearch: z.object({
    lang: z.enum(['en', 'hi']).optional().default('en'),
  }),
  loaderDeps: ({ search }) => ({ ...search }),
  loader: async ({ deps: { lang } }) => {
    const { messages } = await getDataOrThrow(
      honoClient.chatbot.api['public-chat'].$get({ query: { lang } }),
    )
    return { initialMessages: messages as UIMessage[] }
  },
  component: WidgetChatPage,
})

const messageSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').trim(),
})

type MessageFormValues = z.infer<typeof messageSchema>

type SuggestedQuestion = { text: string; icon: typeof MessageSquare }

const SUGGESTED_QUESTION_ROWS: ReadonlyArray<{
  icon: typeof MessageSquare
  en: string
  hi: string
}> = [
  {
    icon: Wallet,
    en: 'What is the NATA 2026 application fee for General / OBC-NCL category in India?',
    hi: 'भारत में सामान्य और अन्य पिछड़ा वर्ग (गैर-क्रीमी लेयर / OBC-NCL) उम्मीदवारों के लिए NATA 2026 का आवेदन शुल्क कितना है?',
  },
  {
    icon: Calendar,
    en: 'When is Phase 1 of NATA 2026 held, and what are the exam session timings?',
    hi: 'NATA 2026 का फेज़ 1 कब आयोजित होता है और परीक्षा सत्रों का समय क्या है?',
  },
  {
    icon: ClipboardList,
    en: 'How many attempts are allowed in Phase 1 and Phase 2 for NATA 2026?',
    hi: 'NATA 2026 में फेज़ 1 और फेज़ 2 में कितने प्रयास दिए जा सकते हैं?',
  },
  {
    icon: CircleMinus,
    en: 'Is there negative marking in NATA 2026?',
    hi: 'क्या NATA 2026 में नकारात्मक अंकन लागू होता है?',
  },
  {
    icon: Layers,
    en: 'What is the NATA 2026 exam pattern — duration and total marks?',
    hi: 'NATA 2026 की परीक्षा का स्वरूप क्या है — कुल समय और कुल अंक?',
  },
  {
    icon: Headset,
    en: 'Where can I contact the NATA Helpdesk or raise a ticket for application issues?',
    hi: 'NATA हैल्पडेस्क से कैसे संपर्क करूँ या आवेदन से जुड़ी समस्याओं के लिए टिकट कहाँ से दर्ज करूँ?',
  },
]

const PREDEFINED_USER_QUERIES = {
  en: SUGGESTED_QUESTION_ROWS.map((row) => ({ icon: row.icon, text: row.en })),
  hi: SUGGESTED_QUESTION_ROWS.map((row) => ({ icon: row.icon, text: row.hi })),
} satisfies Record<'en' | 'hi', SuggestedQuestion[]>

function WidgetChatPage() {
  const { lang } = Route.useSearch()
  const { initialMessages } = Route.useLoaderData()

  const apiEndpoint = useMemo(() => {
    const url = new URL('/chatbot/api/public-chat', apiBaseUrl)
    url.searchParams.set('lang', lang)
    return url.toString()
  }, [lang])

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: apiEndpoint,
      credentials: 'include',
    }),
    messages: initialMessages,
    onError: (error) => {
      toast.error('Error', { description: getErrorMessage(error) })
    },
  })

  const form = useForm<MessageFormValues>({
    resolver: zodResolver(messageSchema),
    defaultValues: { message: '' },
  })
  const isValid = useFormState({ control: form.control }).isValid

  function onSubmit(data: MessageFormValues) {
    sendMessage({ role: 'user', parts: [{ type: 'text', text: data.message }] })
    form.reset()
  }

  const isLoading = status === 'submitted' || status === 'streaming'

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        <NataLogo className="size-8 rounded-md bg-muted p-1" />
        <span className="flex-1 text-sm font-semibold leading-tight text-foreground">
          NATA (National Aptitude Test in Architecture)
        </span>
        <Button
          variant="ghost"
          icon={<XIcon />}
          onClick={() => window.parent.postMessage('nata:close', '*')}
          type="button"
        />
      </div>

      <Conversation className="flex-1">
        <ConversationContent className="space-y-6 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-8 px-2 py-8">
              <ConversationEmptyState
                icon={<MessageSquare className="size-10" />}
                title={
                  lang === 'hi' ? 'बातचीत शुरू करें' : 'Start a conversation'
                }
                description={
                  lang === 'hi'
                    ? 'नीचे लिखें या सुझाए गए प्रश्न में से कोई एक चुनें'
                    : 'Type below or tap a suggested NATA question'
                }
              />
              <div className="grid w-full grid-cols-1 gap-2">
                {PREDEFINED_USER_QUERIES[lang].map((item, index) => {
                  const Icon = item.icon
                  return (
                    <button
                      type="button"
                      key={index}
                      onClick={() => {
                        sendMessage({
                          role: 'user',
                          parts: [{ type: 'text', text: item.text }],
                        })
                      }}
                      className="group relative overflow-hidden rounded-xl border border-border bg-card p-3 text-left transition-all duration-300 hover:border-primary hover:shadow-md"
                    >
                      <div className="relative flex items-start gap-3">
                        <div className="mt-0.5 rounded-lg bg-primary/10 p-1.5 text-primary">
                          <Icon className="size-3.5" />
                        </div>
                        <p className="line-clamp-2 flex-1 text-xs font-medium text-foreground">
                          {item.text}
                        </p>
                        <ArrowRight className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const content = getTextFromMessageParts(message.parts)
              if (content.length === 0) return null
              return (
                <div className="flex gap-2" key={message.id}>
                  {message.role === 'assistant' ? (
                    <NataLogo className="mt-1 size-5 shrink-0 rounded-full bg-muted" />
                  ) : null}
                  <Message from={message.role}>
                    <MessageContent>
                      {message.role === 'user' ? (
                        content
                      ) : (
                        <MessageResponse>{content}</MessageResponse>
                      )}
                    </MessageContent>
                  </Message>
                </div>
              )
            })
          )}

          {isLoading ? (
            <div className="flex gap-2">
              <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <NataLogo className="size-5" />
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <div className="flex items-center gap-1.5 rounded-lg bg-muted px-3 py-3">
                  <span className="size-2 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.3s]" />
                  <span className="size-2 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.15s]" />
                  <span className="size-2 animate-bounce rounded-full bg-muted-foreground/50" />
                </div>
              </div>
            </div>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="shrink-0 p-3">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex items-center gap-2 rounded-full border border-border bg-background shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring/50"
          >
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormControl>
                    <PromptInputTextarea
                      {...field}
                      rows={1}
                      placeholder={
                        lang === 'hi'
                          ? ''
                          : 'Type your exam-related question here...'
                      }
                      className="min-h-0 max-h-[4lh] border-none bg-transparent py-2.5 px-4 text-sm shadow-none outline-none ring-0 focus-visible:ring-0"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <PromptInputSubmit
              disabled={!isValid}
              size="icon"
              className="py-2.5 mr-2 size-8 shrink-0 rounded-full"
            />
          </form>
        </Form>
      </div>
    </div>
  )
}
