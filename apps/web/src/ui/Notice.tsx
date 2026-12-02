import type { ReactNode } from 'react'

/** Inline status or alert block. Alert is the inverted white block; no hue, no exclamation marks. */
export function Notice({
  tone = 'neutral',
  title,
  children,
  action,
}: {
  tone?: 'neutral' | 'success' | 'alert'
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div role={tone === 'alert' ? 'alert' : 'status'} className={`p-notice p-notice--${tone}`}>
      <div className="p-notice__content">
        {title && <span className="p-notice__title">{title}</span>}
        {children && <div className="p-notice__body p-body-sm">{children}</div>}
      </div>
      {action}
    </div>
  )
}
