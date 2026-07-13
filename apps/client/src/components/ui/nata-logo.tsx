import { cn, type WithBasicProps } from '@/lib/utils'

export default function NataLogo({ className, style }: WithBasicProps) {
  return (
    <img
      className={cn('size-4 object-contain', className)}
      style={style}
      src="/images/nata-logo.png"
      alt="uttarakhand-logo"
    />
  )
}
