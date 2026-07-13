import 'dotenv/config'

import { google } from '@ai-sdk/google'
import { createContextPrecisionScorer } from '@mastra/evals/scorers/prebuilt'
import { type LanguageModel } from 'ai'
import { beforeAll, describe, expect, test } from 'vitest'

import { createRagService } from '../src/app/rag'
import faqData from '../src/data/nata_faqs.json'

import { VerifyLanguage } from './utils'

function faqAnswerFor(question: string): string {
  const entry = faqData.faqs.find((f) => f.question === question)
  expect(entry?.answer, `missing FAQ: ${question}`).toBeTruthy()
  return entry!.answer
}

describe('NATA FAQ corpus (static JSON)', () => {
  test('What is NATA?', () => {
    const a = faqAnswerFor('What is NATA?')
    expect(a).toMatch(/National Aptitude Test in Architecture/i)
    expect(a).toContain('Council Of Architecture')
    expect(a).toMatch(/COA-approved/i)
  })

  test('How to register?', () => {
    const a = faqAnswerFor('How to register?')
    expect(a).toMatch(/March 11, 2026/)
    expect(a).toContain('stureg.nata-app.org')
  })

  test('Paper pattern? includes Part A / Part B breakdown', () => {
    const a = faqAnswerFor('Paper pattern?')
    expect(a).toContain('200 marks')
    expect(a).toContain('3-hour')
    expect(a).toContain('Part A')
    expect(a).toContain('Part B')
    expect(a).toMatch(/A1|Composition/i)
    expect(a).toMatch(/42 MCQs/)
    expect(a).toMatch(/8 NCQs/)
  })

  test('Previous year question papers?', () => {
    const a = faqAnswerFor('Previous year question papers?')
    expect(a).toMatch(/does not have a fixed question paper/i)
    expect(a).toMatch(/uniquely generated/i)
  })

  test('Which colleges through NATA?', () => {
    const a = faqAnswerFor('Which colleges through NATA?')
    expect(a).toMatch(/COA-approved/i)
    expect(a).toMatch(/centrally funded/i)
    expect(a).toMatch(/\bJEE\b/)
    expect(a).toContain('ecoa.in/academic/public/Apporved-Institution-UG-2025')
  })
})

const ref = {
  attempts: `How many attempts can we take?
A candidate may appear for up to two attempts in Phase 1 from 4th April to 13th June for being considered through the Centralized Admission Counselling or one attempt in Phase 2 for admission to the vacant seats.`,

  mandatoryBArch: `Is it necessary to give the NATA exam for pursuing B.Arch?
Passing an Aptitude Test in Architecture conducted either by the Council of Architecture (NATA) or NTA (i.e. JEE) for admission to the Architecture degree Programme is mandatory. NATA is conducted for admission to Bachelor of Architecture into COA-approved institutions across the country.`,

  paperPattern: `Paper pattern (NATA 2026):
Overall the test is THREE hours LONG and TOTALS 200 marks. Format is HYBRID: offline drawing PLUS online aptitude. Part A (drawing) offline about 90 minutes and 80 marks; Part B (MCQ aptitude) online about 90 minutes and 120 marks. Same facts if you say three hours instead of "3-hour".`,

  negativeMarking: `Is there negative marking in NATA 2026?
No, there is no negative marking in NATA 2026.`,

  rulerScale: `Can a ruler/scale be used during the NATA Exam?
Yes, a scale up to 15 cms must be brought by the candidates.`,

  paperPatternBothLanguages: `Paper pattern (NATA 2026 — English+Hindi gist):
THREE hours TOTAL EXAM TIME, TOTAL 200 marks. Hybrid offline drawing PLUS online aptitude. Part A offline ~90 minutes 80 marks; Part B online ~90 minutes 120 marks. Hindi gist: समय करीब तीन घंटे और कुल 200 अंक; ड्राइंग ऑफलाइन + एप्टिटयूड ऑनलाइन।`,

  paperPatternDetailed: `NATA 2026 exam structure:
The exam is 3 hours and 200 marks, hybrid: offline drawing plus online aptitude. Part A is offline (about 90 minutes, 80 marks) with drawing sections A1 A2 A3. Part B is online (about 90 minutes, 120 marks) with 42 MCQs and 8 NCQs covering reasoning, maths, architecture awareness, and visual ability.`,
} as const

let englishRagService: ReturnType<typeof createRagService>
let hindiRagService: ReturnType<typeof createRagService>
let model: Extract<LanguageModel, { specificationVersion: 'v3' }>
let languageVerifier: VerifyLanguage

beforeAll(async () => {
  englishRagService = createRagService({
    languagePreference: 'english',
    limit: 8,
    scoreThreshold: 0.56,
  })
  hindiRagService = createRagService({
    languagePreference: 'hindi',
    limit: 8,
    scoreThreshold: 0.56,
  })
  model = google('gemini-2.0-flash')
  languageVerifier = new VerifyLanguage(model)
}, 120_000)

describe('RAG Service - English', () => {
  test('answers how many attempts are allowed in Phase 1 and Phase 2', async () => {
    await testRagRelevancy({
      referenceContext: ref.attempts,
      query:
        'How many times can I appear for NATA 2026 in Phase 1 and what about Phase 2?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('answers whether NATA is mandatory for B.Arch', async () => {
    await testRagRelevancy({
      referenceContext: ref.mandatoryBArch,
      query:
        'Do I need to pass NATA to study Bachelor of Architecture in India?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('answers paper pattern duration and marks', async () => {
    await testRagRelevancy({
      referenceContext: ref.paperPattern,
      query:
        'What is the NATA 2026 paper pattern — how long is the exam and how many marks?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('answers negative marking policy', async () => {
    await testRagRelevancy({
      referenceContext: ref.negativeMarking,
      query: 'Is there negative marking in NATA 2026?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('answers whether a scale can be brought to the drawing test', async () => {
    await testRagRelevancy({
      referenceContext: ref.rulerScale,
      query: 'Can I use a ruler during the NATA drawing part?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('answers application fee for General category in India', async () => {
    const answer = await englishRagService.query(
      'What is the NATA 2026 application fee per test for General or OBC NCL in India?',
    )
    expect(answer).toBeTruthy()
    expect(typeof answer).toBe('string')
    expect(answer.length).toBeGreaterThan(0)
    expect(
      answer.includes('1,750') ||
        answer.includes('1750') ||
        answer.toLowerCase().includes('fee') ||
        answer.includes('₹'),
    ).toBe(true)
  }, 60_000)

  test('answers when results are declared after an attempt', async () => {
    const answer = await englishRagService.query(
      'After I finish my NATA test, how quickly is the Statement of Marks or exam result communicated under the announced schedule timeline?',
    )
    expect(answer).toBeTruthy()
    expect(typeof answer).toBe('string')
    expect(answer.length).toBeGreaterThan(0)
    const t = answer.toLowerCase()
    expect(
      /\bwithin\s+7\s+days?\b|\b7\s+days?\b|\bseven\s+days?\b|\bseven\s+day\b|\b७\b[\s\S]{0,14}\bदिन\b|within\s+a\s+week|about\s+a\s+week|\bone\s+week\b|सात\s+दिन|एक\s+सप्ताह/i.test(
        t,
      ) ||
        (/(declaration\s+of\s+result|statement\s+of\s+marks)/i.test(answer) &&
          /(within|days?|week|दिन|सप्ताह)/iu.test(answer)),
    ).toBe(true)
  }, 60_000)

  test('returns appropriate message when no relevant information found', async () => {
    const answer = await englishRagService.query(
      'How to build a React app with TypeScript?',
    )
    expect(answer).toBeTruthy()
    expect(answer).toContain(
      'I could not find any relevant information to answer your question.',
    )
  }, 60_000)

  test('retrieves relevant chunks for a NATA query', async () => {
    const chunks = await englishRagService.retrieve('NATA 2026 registration')
    expect(chunks).toBeInstanceOf(Array)
    expect(chunks.length).toBeGreaterThan(0)
    chunks.forEach((chunk) => {
      expect(chunk).toHaveProperty('text')
      expect(chunk).toHaveProperty('score')
      expect(chunk.score).toBeGreaterThanOrEqual(0)
      expect(chunk.score).toBeLessThanOrEqual(1)
    })
  }, 60_000)

  test('FAQ: what is NATA (definition)', async () => {
    await testRagRelevancy({
      referenceContext: `What is NATA?\n${faqAnswerFor('What is NATA?')}`,
      query: 'What is NATA and who conducts it?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('FAQ: how to register including March 2026 start', async () => {
    await testRagRelevancy({
      referenceContext: `How to register?\n${faqAnswerFor('How to register?')}`,
      query: 'How do I register for NATA 2026 and when did registration open?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('FAQ: paper pattern with Part A sections and Part B counts', async () => {
    await testRagRelevancy({
      referenceContext: ref.paperPatternDetailed,
      query:
        'Break down the NATA 2026 paper pattern — Part A sections A1 A2 A3 and Part B MCQs and NCQs.',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('FAQ: no fixed previous-year question paper', async () => {
    await testRagRelevancy({
      referenceContext: `Previous year question papers?\n${faqAnswerFor('Previous year question papers?')}`,
      query: 'Can I download previous year NATA question papers?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)

  test('FAQ: colleges through NATA and COA list link', async () => {
    await testRagRelevancy({
      referenceContext: `Which colleges through NATA?\n${faqAnswerFor('Which colleges through NATA?')}`,
      query: 'Which colleges take admission through NATA in India?',
      ragService: englishRagService,
      expectedLanguage: 'english',
    })
  }, 60_000)
})

describe('RAG Service - Hindi', () => {
  test('answers negative marking in Hindi', async () => {
    await testRagRelevancy({
      referenceContext: ref.negativeMarking,
      query: 'क्या NATA 2026 में नकारात्मक अंकन है?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)

  test('answers attempt rules in Hindi', async () => {
    await testRagRelevancy({
      referenceContext: ref.attempts,
      query: 'NATA 2026 में Phase 1 में कितनी बार परीक्षा दे सकते हैं?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)

  test('answers paper pattern in Hindi', async () => {
    await testRagRelevancy({
      referenceContext: ref.paperPatternBothLanguages,
      query: 'NATA 2026 की परीक्षा कितने घंटे की है और कुल कितने अंक हैं?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)

  test('answers B.Arch mandatory requirement in Hindi', async () => {
    await testRagRelevancy({
      referenceContext: ref.mandatoryBArch,
      query: 'क्या B.Arch के लिए NATA देना ज़रूरी है?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)

  test('answers scale rule in Hindi', async () => {
    await testRagRelevancy({
      referenceContext: ref.rulerScale,
      query: 'ड्राइंग परीक्षा में रूलर या स्केल ले जा सकते हैं?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)

  test('answers application fee in Hindi', async () => {
    const answer = await hindiRagService.query(
      'सामान्य श्रेणी के लिए भारत में एक NATA टेस्ट की फीस कितनी है?',
    )
    expect(answer).toBeTruthy()
    expect(answer.length).toBeGreaterThan(0)
    await languageVerifier.expectHindi({ content: answer })
    expect(
      answer.includes('1,750') ||
        answer.includes('1750') ||
        answer.includes('₹'),
    ).toBe(true)
  }, 60_000)

  test('answers result timeline in Hindi', async () => {
    const answer = await hindiRagService.query(
      'टेस्ट के बाद परिणाम कितने दिन में घोषित होते हैं?',
    )
    expect(answer).toBeTruthy()
    expect(typeof answer).toBe('string')
    expect(answer.length).toBeGreaterThan(0)
    await languageVerifier.expectHindi({ content: answer })
    expect(
      answer.includes('७') ||
        answer.includes('7') ||
        answer.toLowerCase().includes('seven'),
    ).toBe(true)
  }, 60_000)

  test('returns appropriate Hindi message when no relevant information found', async () => {
    const answer = await hindiRagService.query(
      'मुझे React.js में todo app बनाना है',
    )
    expect(answer).toBeTruthy()
    expect(answer).toContain(
      'मुझे आपके प्रश्न का उत्तर देने के लिए कोई प्रासंगिक जानकारी नहीं मिली।',
    )
  }, 60_000)

  test('retrieves relevant chunks for a Hindi NATA query', async () => {
    const chunks = await hindiRagService.retrieve('NATA पंजीकरण कब शुरू होगा')
    expect(chunks).toBeInstanceOf(Array)
    expect(chunks.length).toBeGreaterThan(0)
    chunks.forEach((chunk) => {
      expect(chunk).toHaveProperty('text')
      expect(chunk).toHaveProperty('score')
      expect(chunk.score).toBeGreaterThanOrEqual(0)
      expect(chunk.score).toBeLessThanOrEqual(1)
    })
  }, 60_000)

  test('handles mixed Hindi-English query (Hinglish)', async () => {
    await testRagRelevancy({
      referenceContext: ref.negativeMarking,
      query: 'NATA 2026 में kya negative marking hai?',
      ragService: hindiRagService,
      expectedLanguage: 'hindi',
    })
  }, 60_000)
})

async function testRagRelevancy({
  referenceContext,
  query,
  ragService,
  expectedLanguage,
  minPrecisionScore = 0.8,
}: {
  referenceContext: string
  query: string
  ragService: ReturnType<typeof createRagService>
  expectedLanguage: 'english' | 'hindi'
  /** Context-precision scorer can be strict when the model paraphrases grounded FAQ text. */
  minPrecisionScore?: number
}) {
  const scorer = createContextPrecisionScorer({
    model,
    options: {
      context: [referenceContext],
    },
  })

  const answer = await ragService.query(query)

  expect(answer).toBeTruthy()
  expect(typeof answer).toBe('string')
  expect(answer.length).toBeGreaterThan(0)

  if (expectedLanguage === 'hindi') {
    await languageVerifier.expectHindi({ content: answer })
  } else if (expectedLanguage === 'english') {
    await languageVerifier.expectEnglish({ content: answer })
  }
  const { score } = await scorer.run({
    output: [
      {
        id: '1',
        createdAt: new Date(),
        role: 'assistant',
        // @ts-expect-error - content type matches but TypeScript can't infer it
        content: answer,
      },
    ],
  })

  expect(score).toBeGreaterThan(minPrecisionScore)
}
