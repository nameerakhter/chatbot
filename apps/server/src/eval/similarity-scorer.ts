import { generateText, type ModelMessage } from 'ai'
import { Output, type LanguageModel } from 'ai'
import * as z from 'zod'

export function createSimilarityScorer({ model }: { model: LanguageModel }) {
  return async ({
    output,
    groundTruth,
  }: {
    output: ModelMessage
    groundTruth: string
  }) => {
    let outputContent: string
    if (typeof output.content === 'string') {
      outputContent = output.content
    } else {
      outputContent = output.content
        .filter(
          (part): part is { type: 'text'; text: string } =>
            part.type === 'text',
        )
        .map((part) => part.text)
        .join('')
    }
    const response = await generateText({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are an evaluator that scores the similarity between two pieces of text. Check if they are similar in meaning.',
        },
        {
          role: 'user',
          content: `
Text 1: ${groundTruth}
Text 2: ${outputContent}
Are these two texts similar in meaning? Respond with a JSON object with a single field "matched" set to true or false.`.trim(),
        },
      ],
      output: Output.object({ schema: z.object({ matched: z.boolean() }) }),
    })
    return response.output.matched ? 1 : 0
  }
}
