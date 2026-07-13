import remarkGfm from 'remark-gfm'
import { Streamdown } from 'streamdown'

import { cn, type WithBasicProps } from '@/lib/utils'

type MarkdownRendererProps = WithBasicProps<{
  children: string
}>

export function MarkdownRenderer({
  children,
  className,
  style,
}: MarkdownRendererProps) {
  return (
    <div
      className={cn(
        'prose-sm prose-th:border-b prose-tr:not-last:border-b prose-ul:list-disc prose-ol:list-decimal prose-a:underline prose-a:decoration-primary prose-a:decoration-2 hover:prose-a:decoration-foreground prose-img:rounded-md prose-strong:font-medium',
        className,
      )}
      style={style}
    >
      <Streamdown remarkPlugins={[remarkGfm]}>{children}</Streamdown>
    </div>
  )
}
