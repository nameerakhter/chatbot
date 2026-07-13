import { clsx, type ClassValue } from 'clsx'
import { type ClientResponse } from 'hono/client'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { twMerge } from 'tailwind-merge'
import * as z from 'zod'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export async function getDataOrThrow<T>(
  api: Promise<ClientResponse<T, ContentfulStatusCode, 'json'>>,
): Promise<T> {
  const res = await api
  if (res.ok) {
    const data = await res.json()
    return data
  }
  let errorMessage
  try {
    const errorData = z
      .object({
        error: z.union([
          z.string(),
          z.object({ name: z.string(), message: z.string() }),
        ]),
      })
      .parse(await res.json())
    errorMessage =
      typeof errorData.error === 'string'
        ? errorData.error
        : errorData.error.message
  } catch {
    errorMessage = 'Something went wrong. Please try again'
  }
  throw new Error(errorMessage)
}

export type WithBasicProps<T = unknown> = T & {
  className?: string
  style?: React.CSSProperties
}

export function getTextFromMessageParts(
  parts?: Array<{ type?: string; text?: string }>,
): string {
  if (!parts?.length) {
    return ''
  }
  return parts
    .filter(
      (part): part is { type: 'text'; text: string } =>
        part.type === 'text' && typeof part.text === 'string',
    )
    .map((part) => part.text)
    .join('')
}

export function getErrorMessage(
  error: unknown,
  defaultErrorMessage = 'Something went wrong. Please try again later.',
): string {
  let errorMessage = defaultErrorMessage
  if (error instanceof z.ZodError) {
    errorMessage = z.treeifyError(error).errors.join(', ')
  } else if (error instanceof Error) {
    errorMessage = error.message
  }
  return errorMessage
}

export function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
