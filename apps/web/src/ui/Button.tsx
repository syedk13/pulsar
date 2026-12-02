import type { ReactNode } from 'react'

import { Icon } from './Icon'

export interface ButtonProps {
  variant?: 'ghost' | 'ghost-light' | 'filled-cool'
  size?: 'md' | 'sm'
  arrow?: boolean
  fullWidth?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  onClick?: () => void
  children: ReactNode
}

/** Ghost pill CTA. One per band; `filled-cool` and `ghost-light` are for light surfaces only. */
export function Button({
  variant = 'ghost',
  size = 'md',
  arrow = false,
  fullWidth = false,
  disabled = false,
  type = 'button',
  onClick,
  children,
}: ButtonProps) {
  const cls = ['p-button', `p-button--${variant}`, size === 'sm' && 'p-button--sm', fullWidth && 'p-button--full']
    .filter(Boolean)
    .join(' ')
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick}>
      {children}
      {arrow && <Icon name="arrow-right" size={14} />}
    </button>
  )
}
