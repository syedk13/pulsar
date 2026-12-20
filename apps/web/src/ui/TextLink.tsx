import type { MouseEvent, ReactNode } from 'react'

/** Underlined inline link for navigation. */
export function TextLink({
  href,
  onLight = false,
  onClick,
  children,
}: {
  href: string
  onLight?: boolean
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
  children: ReactNode
}) {
  return (
    <a href={href} onClick={onClick} className={onLight ? 'p-link p-link--on-light' : 'p-link'}>
      {children}
    </a>
  )
}

/** An action that does not navigate (Retry, Sign out, Clear): a real button styled as a link. */
export function LinkButton({
  onClick,
  onLight = false,
  disabled = false,
  className,
  children,
}: {
  onClick: () => void
  onLight?: boolean
  /** In-flight actions: the button stays in place (focus is kept) but cannot fire again. */
  disabled?: boolean
  className?: string
  children: ReactNode
}) {
  const cls = ['p-link', onLight && 'p-link--on-light', className].filter(Boolean).join(' ')
  return (
    <button type="button" className={cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}
