import type { CSSProperties, ReactNode } from 'react'

/** Full-width section band: eyebrow, uppercase display title, content, one CTA. */
export function Band({
  eyebrow,
  title,
  size = 'lg',
  tone = 'night',
  image,
  minHeight,
  align = 'start',
  headingLevel = 2,
  children,
  action,
}: {
  eyebrow?: ReactNode
  title?: ReactNode
  size?: 'xxl' | 'xl' | 'lg' | 'md'
  tone?: 'night' | 'soft' | 'none'
  /** Full-bleed graded photo URL. No scrim is applied; grade the image itself. */
  image?: string
  minHeight?: number | string
  align?: 'start' | 'center' | 'end'
  /** The first band on a screen uses 1 so the page keeps one h1. */
  headingLevel?: 1 | 2 | 3
  children?: ReactNode
  action?: ReactNode
}) {
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3'
  const cls = [
    'p-band',
    image ? 'p-band--image' : `p-band--${tone}`,
    align !== 'start' && `p-band--align-${align}`,
  ]
    .filter(Boolean)
    .join(' ')
  const style: CSSProperties = { minHeight }
  if (image) style.backgroundImage = `url(${JSON.stringify(image)})`
  return (
    <section className={cls} style={style}>
      <div className="p-band__inner">
        {(eyebrow || title) && (
          <div className="p-band__head">
            {eyebrow && <span className="p-band__eyebrow p-micro-cap">{eyebrow}</span>}
            {title && <Heading className={`p-band__title p-band__title--${size}`}>{title}</Heading>}
          </div>
        )}
        {children}
        {action && <div>{action}</div>}
      </div>
    </section>
  )
}
