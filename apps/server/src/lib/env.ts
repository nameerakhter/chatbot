import 'dotenv/config'
import * as z from 'zod'

export const env = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
    PORT: z.coerce.number().optional().default(4000),
    QDRANT_URL: z.string().min(1, 'QDRANT_URL is required'),
    QDRANT_API_KEY: z.string().min(1, 'QDRANT_API_KEY is required'),
    QDRANT_COLLECTION_NAME: z
      .string()
      .min(1, 'QDRANT_COLLECTION_NAME is required'),
    EMBEDDING_DIMENSIONS: z.coerce
      .number()
      .positive('EMBEDDING_DIMENSIONS must be a positive number'),
    EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string(),
    DATABASE_URL: z.string(),
    CORS_ORIGIN: z.url(),
    REDIS_URL: z.string(),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().default(3600000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(25),
  })
  .parse(process.env)
