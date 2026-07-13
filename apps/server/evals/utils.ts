import { readFile } from 'fs/promises'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import {
  convertToModelMessages,
  generateText,
  readUIMessageStream,
  type AsyncIterableStream,
  type LanguageModel,
  type ModelMessage,
  type UIMessage,
  type UIMessageChunk,
} from 'ai'

const DATA_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/data/nata-website-data',
)

const NATA_DOC_SLUGS = [
  'index',
  'fees-structure',
  'schedule',
  'contacts',
  'official-portals-and-links',
  'president-message',
] as const

export type NataDocSlug = (typeof NATA_DOC_SLUGS)[number]

export type NataDocument = {
  slug: NataDocSlug
  content: string
}

export async function getNataData(): Promise<NataDocument[]> {
  return Promise.all(
    NATA_DOC_SLUGS.map(async (slug) => ({
      slug,
      content: await readFile(join(DATA_DIR, `${slug}.md`), 'utf-8'),
    })),
  )
}

export function getNataDocumentBySlug(
  docs: NataDocument[],
  slug: NataDocSlug,
): NataDocument | undefined {
  return docs.find((doc) => doc.slug === slug)
}

export async function convertUIStreamToModelMessages(
  chunkStream: AsyncIterableStream<UIMessageChunk>,
): Promise<ModelMessage[]> {
  const messageStream = readUIMessageStream({ stream: chunkStream })
  const messages: UIMessage[] = []
  for await (const message of messageStream) {
    messages.push(message)
  }
  return convertToModelMessages(messages)
}

function extractTextFromMessage(message: { content: unknown }): string {
  return typeof message.content === 'string'
    ? message.content
    : JSON.stringify(message.content)
}

export class VerifyLanguage {
  #llmModel: Extract<LanguageModel, { specificationVersion: 'v3' }>

  constructor(
    llmModel: Extract<LanguageModel, { specificationVersion: 'v3' }>,
  ) {
    this.#llmModel = llmModel
  }

  async isHindi(text: string): Promise<boolean> {
    const prompt = `Determine if the following text is primarily in Hindi language. Respond with only "true" or "false".

Text: ${text}

Is this text primarily in Hindi? (true/false):`

    try {
      const response = await generateText({
        model: this.#llmModel,
        prompt,
        temperature: 0,
      })

      const result = response.text.trim().toLowerCase()
      return result === 'true' || result.includes('true')
    } catch {
      return false
    }
  }

  async isEnglish(text: string): Promise<boolean> {
    const prompt = `Determine if the following text is primarily in English language. Respond with only "true" or "false".

Text: ${text}

Is this text primarily in English? (true/false):`

    try {
      const response = await generateText({
        model: this.#llmModel,
        prompt,
        temperature: 0,
      })

      const result = response.text.trim().toLowerCase()
      return result === 'true' || result.includes('true')
    } catch {
      return false
    }
  }

  async expectHindi(message: { content: unknown }): Promise<void> {
    const { expect } = await import('vitest')
    const responseText = extractTextFromMessage(message)
    const isHindi = await this.isHindi(responseText)
    expect(isHindi).toBe(true)
  }

  async expectEnglish(message: { content: unknown }): Promise<void> {
    const { expect } = await import('vitest')
    const responseText = extractTextFromMessage(message)
    const isEnglish = await this.isEnglish(responseText)
    expect(isEnglish).toBe(true)
  }
}
