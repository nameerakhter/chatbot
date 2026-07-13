/* eslint-disable no-console */
import * as fs from 'fs'
import * as path from 'path'

import { google } from '@ai-sdk/google'
import { QdrantClient } from '@qdrant/js-client-rest'
import { embed } from 'ai'
import { SingleBar, Presets } from 'cli-progress'
import colors from 'picocolors'
import { v4 as uuidv4 } from 'uuid'
import z from 'zod'

import faqData from '../src/data/nata_faqs.json'
import { env } from '../src/lib/env'

const EMBEDDING_DIMENSIONS = env.EMBEDDING_DIMENSIONS
const GEMINI_EMBEDDING_MODEL = env.EMBEDDING_MODEL

type Chunk = {
  text: string
  source: 'website' | 'faqs'
}

function getWebsiteChunks(): Chunk[] {
  const dataDir = path.join(__dirname, '../src/data/nata-website-data')
  const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.md'))
  const chunks: Chunk[] = []

  for (const file of files) {
    const content = fs.readFileSync(path.join(dataDir, file), 'utf-8')
    // Split on H2 and H3 headers, keeping the heading attached to its body
    const sections = content.split(/^(?=#{2,3} )/m).filter(Boolean)

    for (const section of sections) {
      const lines = section.trim().split('\n')
      const heading = lines[0].replace(/^#+\s*/, '').trim()
      const body = lines.slice(1).join('\n').trim()

      chunks.push({ text: `${heading}\n\n${body}`, source: 'website' })
    }
  }

  return chunks
}

function getFaqChunks(): Chunk[] {
  const faqDataParsed = z
    .object({
      title: z.string(),
      faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
    })
    .parse(faqData)

  const chunks: Chunk[] = []
  for (const faq of faqDataParsed.faqs) {
    const text = `${faq.question}\n${faq.answer}`
    chunks.push({ text, source: 'faqs' })
  }

  return chunks
}

async function generateEmbedding(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: google.embeddingModel(GEMINI_EMBEDDING_MODEL),
    value: text,
    providerOptions: {
      google: { outputDimensionality: EMBEDDING_DIMENSIONS },
    },
  }).catch((error) => {
    console.error(colors.red('[Embedding] Error generating embedding'), error)
    throw error
  })

  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    console.warn(
      colors.yellow(
        `[Embedding] Warning: Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`,
      ),
    )
  }

  return embedding
}

async function ensureCollection(qdrantClient: QdrantClient, name: string) {
  try {
    await qdrantClient.createCollection(name, {
      vectors: {
        size: EMBEDDING_DIMENSIONS,
        distance: 'Cosine',
      },
    })
    console.log(colors.green(`[Qdrant] Collection "${name}" created.`))
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    // Qdrant Cloud returns 409 with message "Conflict" when the collection exists
    if (/conflict|409|already exists/i.test(msg)) {
      console.log(
        colors.yellow(
          `[Qdrant] Collection "${name}" already exists, skipping creation.`,
        ),
      )
    } else {
      throw error
    }
  }
}

async function main() {
  const qdrantClient = new QdrantClient({
    apiKey: env.QDRANT_API_KEY,
    url: env.QDRANT_URL,
  })

  const reset = process.argv.includes('--reset')
  if (reset) {
    try {
      await qdrantClient.deleteCollection(env.QDRANT_COLLECTION_NAME)
      console.log(
        colors.yellow(
          `[Qdrant] Collection "${env.QDRANT_COLLECTION_NAME}" deleted.`,
        ),
      )
    } catch {
      console.log(
        colors.yellow('[Qdrant] Collection did not exist, skipping delete.'),
      )
    }
  }

  await ensureCollection(qdrantClient, env.QDRANT_COLLECTION_NAME)

  const allChunks = [...getWebsiteChunks(), ...getFaqChunks()]

  const bar = new SingleBar(
    {
      format: `Generating embeddings | ${colors.cyan('{bar}')} | {percentage}% | {value}/{total} chunks`,
      barCompleteChar: '█',
      barIncompleteChar: '░',
      hideCursor: true,
    },
    Presets.shades_classic,
  )

  bar.start(allChunks.length, 0)

  const points = []
  for (const chunk of allChunks) {
    points.push({
      id: uuidv4(),
      vector: await generateEmbedding(chunk.text),
      payload: {
        text: chunk.text,
        source: chunk.source,
      },
    })
    bar.increment()
  }

  bar.stop()

  console.log(colors.green(`\n[Qdrant] Upserting ${points.length} points...`))
  await qdrantClient.upsert(env.QDRANT_COLLECTION_NAME, {
    wait: true,
    points,
  })

  console.log(colors.green('[Qdrant] Done.'))
}

main().catch((error) => {
  console.error(colors.red('[Fatal]'), error)
  process.exit(1)
})
