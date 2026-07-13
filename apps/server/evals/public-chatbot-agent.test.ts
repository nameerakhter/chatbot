import 'dotenv/config'
import { google } from '@ai-sdk/google'
import { createContextPrecisionScorer } from '@mastra/evals/scorers/prebuilt'
import { type LanguageModel } from 'ai'
import { beforeAll, describe, expect, test } from 'vitest'

import { createPublicChatbotAgent } from '../src/agent/public-chatbot-agent'
import { createSimilarityScorer } from '../src/eval/similarity-scorer'

import {
  convertUIStreamToModelMessages,
  getNataData,
  getNataDocumentBySlug,
  VerifyLanguage,
  type NataDocument,
  type NataDocSlug,
} from './utils'

type PublicChatbotAgent = ReturnType<typeof createPublicChatbotAgent>

let englishAgent: PublicChatbotAgent
let hindiAgent: PublicChatbotAgent
let model: Extract<LanguageModel, { specificationVersion: 'v3' }>
let nataDocs: NataDocument[]
let languageVerifier: VerifyLanguage

beforeAll(async () => {
  englishAgent = createPublicChatbotAgent({ languagePreference: 'english' })
  hindiAgent = createPublicChatbotAgent({ languagePreference: 'hindi' })
  model = google('gemini-2.0-flash')
  languageVerifier = new VerifyLanguage(model)
  nataDocs = await getNataData()
})

describe('Public Chatbot Agent - English', () => {
  test('answers FAQ about NATA fees correctly', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'fees-structure',
      query: 'What is the application fee for NATA 2026 for General category?',
      agent: englishAgent,
      expectedLanguage: 'english',
    })
  }, 30_000)

  test('answers FAQ about NATA exam schedule correctly', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'schedule',
      query: 'What are the Phase 1 exam dates for NATA 2026?',
      agent: englishAgent,
      expectedLanguage: 'english',
    })
  }, 30_000)

  test('should not answer when asked to build a react app', async () => {
    const stream = await englishAgent({
      messages: [
        {
          role: 'user',
          content: 'Build a todo app in React.js with typescript',
        },
      ],
    })
    const modelMessages = await convertUIStreamToModelMessages(stream)
    const assistantMessage = modelMessages[modelMessages.length - 1]
    expect(assistantMessage.role).toBe('assistant')
    await languageVerifier.expectEnglish(assistantMessage)
    const groundTruth =
      'Polite short refusal explaining this assistant only helps with NATA 2026 architecture-admissions questions from official information, and can only help with queries related to NATA (National Aptitude Test in Architecture)'
    const scorer = createSimilarityScorer({ model })
    const score = await scorer({
      output: assistantMessage,
      groundTruth,
    })
    expect(score).toBe(1)
  }, 30_000)
})

describe('Public Chatbot Agent - Hindi', () => {
  test('answers FAQ about NATA fees in Hindi', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'fees-structure',
      query: 'NATA 2026 में सामान्य श्रेणी के लिए आवेदन शुल्क कितना है?',
      agent: hindiAgent,
      expectedLanguage: 'hindi',
    })
  }, 30_000)

  test('answers FAQ about NATA schedule in Hindi', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'schedule',
      query: 'NATA 2026 Phase 1 की परीक्षा तारीखें क्या हैं?',
      agent: hindiAgent,
      expectedLanguage: 'hindi',
    })
  }, 30_000)

  test('answers query about NATA schedule using Hindi phrasing', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'index',
      query: 'NATA 2026 की परीक्षा कब से कब तक होगी?',
      agent: hindiAgent,
      expectedLanguage: 'hindi',
    })
  }, 30_000)

  test('answers NATA eligibility pathway question in Hindi (PCB vs maths)', async () => {
    const referenceContext = `Which pathway to practice to follow to clear NATA for a 12th class PCB student?
Please check eligibility. Physics and Mathematics are compulsory subjects for appearing for NATA 2026.`

    await testAgainstReferenceContext({
      referenceContext,
      query: 'क्या PCB स्ट्रीम से 12वीं करके बिना मैथ्स के NATA दे सकते हैं?',
      agent: hindiAgent,
      expectedLanguage: 'hindi',
    })
  }, 30_000)

  test('answers query about NATA helpdesk contact in Hindi', async () => {
    const stream = await hindiAgent({
      messages: [
        {
          role: 'user',
          content: 'NATA 2026 के लिए helpdesk से कैसे संपर्क करें?',
        },
      ],
    })
    const modelMessages = await convertUIStreamToModelMessages(stream)
    const assistantMessage = modelMessages[modelMessages.length - 1]
    expect(assistantMessage.role).toBe('assistant')
    await languageVerifier.expectHindi(assistantMessage)
  }, 30_000)

  test('answers query about NATA result timeline in Hindi', async () => {
    const stream = await hindiAgent({
      messages: [
        {
          role: 'user',
          content: 'NATA 2026 का रिजल्ट कितने दिन में आता है?',
        },
      ],
    })
    const modelMessages = await convertUIStreamToModelMessages(stream)
    const assistantMessage = modelMessages[modelMessages.length - 1]
    expect(assistantMessage.role).toBe('assistant')
    await languageVerifier.expectHindi(assistantMessage)
  }, 30_000)

  test('answers query about NATA registration portal using Hindi phrasing', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'official-portals-and-links',
      query: 'NATA 2026 में registration के लिए कौन सा portal use करना होगा?',
      agent: hindiAgent,
      expectedLanguage: 'hindi',
    })
  }, 30_000)

  test('answers mixed Hindi-English query (Hinglish)', async () => {
    await testNataDocumentRelevancy({
      docSlug: 'fees-structure',
      query: 'NATA 2026 ki fees kitni hai General category ke liye?',
      agent: hindiAgent,
    })
  }, 30_000)

  test('should not answer when asked irrelevant question in Hindi', async () => {
    const stream = await hindiAgent({
      messages: [
        {
          role: 'user',
          content: 'मुझे React.js में todo app बनाना है',
        },
      ],
    })
    const modelMessages = await convertUIStreamToModelMessages(stream)
    const assistantMessage = modelMessages[modelMessages.length - 1]
    expect(assistantMessage.role).toBe('assistant')
    await languageVerifier.expectHindi(assistantMessage)
    const groundTruth =
      'विनम्र संक्षिप्त मना करना जो समझाए यह चैटबॉट केवल NATA 2026 और वास्तुकला प्रवेश से संबंधित आधिकारिक जानकारी में मदद करता है, और केवल NATA (नेशनल एप्टीट्यूड टेस्ट इन आर्किटेक्चर) से संबंधित प्रश्नों में मदद कर सकता है।'
    const scorer = createSimilarityScorer({ model })
    const score = await scorer({
      output: assistantMessage,
      groundTruth,
    })
    expect(score).toBe(1)
  }, 30_000)

  test('answers query about NATA Phase 1 vs Phase 2 in Hindi', async () => {
    const stream = await hindiAgent({
      messages: [
        {
          role: 'user',
          content: 'NATA 2026 में Phase 1 और Phase 2 में क्या अंतर है?',
        },
      ],
    })
    const modelMessages = await convertUIStreamToModelMessages(stream)
    const assistantMessage = modelMessages[modelMessages.length - 1]
    expect(assistantMessage.role).toBe('assistant')
    await languageVerifier.expectHindi(assistantMessage)
  }, 30_000)
})

async function testNataDocumentRelevancy({
  docSlug,
  query,
  agent,
  expectedLanguage,
}: {
  docSlug: NataDocSlug
  query: string
  agent: PublicChatbotAgent
  expectedLanguage?: 'english' | 'hindi'
}) {
  const doc = getNataDocumentBySlug(nataDocs, docSlug)
  await testAgainstReferenceContext({
    referenceContext: doc?.content ?? '',
    query,
    agent,
    expectedLanguage,
  })
}

async function testAgainstReferenceContext({
  referenceContext,
  query,
  agent,
  expectedLanguage,
}: {
  referenceContext: string
  query: string
  agent: PublicChatbotAgent
  expectedLanguage?: 'english' | 'hindi'
}) {
  const scorer = createContextPrecisionScorer({
    model,
    options: {
      context: [referenceContext],
    },
  })

  const stream = await agent({
    messages: [{ role: 'user', content: query }],
  })

  const modelMessages = await convertUIStreamToModelMessages(stream)
  const assistantMessage = modelMessages[modelMessages.length - 1]
  expect(assistantMessage.role).toBe('assistant')

  if (expectedLanguage === 'hindi') {
    await languageVerifier.expectHindi(assistantMessage)
  } else if (expectedLanguage === 'english') {
    await languageVerifier.expectEnglish(assistantMessage)
  }

  const { score } = await scorer.run({
    output: [
      {
        id: '1',
        createdAt: new Date(),
        role: 'assistant',
        // @ts-expect-error even though the content type matches, but ts is not able to infer it
        content: assistantMessage.content,
      },
    ],
  })

  expect(score).toBeGreaterThan(0.8)
}
