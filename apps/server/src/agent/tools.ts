import { tool } from 'ai'
import { z } from 'zod'

import { createRagService } from '../app/rag'

export function createKnowledgeBaseTools(
  languagePreference: 'english' | 'hindi',
) {
  const rag = createRagService({ languagePreference })

  const searchKnowledgeBase = tool({
    description:
      'Search NATA 2026 knowledge (FAQ + nata.in–mirrored topics: schedules, fees, portals, brochure, contacts, president message). MUST run before answering any user question.',
    inputSchema: z.object({
      query: z.string().describe('the user question to search for'),
    }),
    execute: async ({ query }: { query: string }) => {
      const chunks = await rag.retrieve(query)
      return { context: chunks.map((c) => c.text).join('\n\n') }
    },
  })

  return { search_knowledge_base: searchKnowledgeBase }
}
