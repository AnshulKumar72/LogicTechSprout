import type { CSSProperties, ReactNode } from 'react'
import { Children } from 'react'
import { useCardInView, useCardTilt } from './useCardMotion'
import './cards.css'

export type CardProps = {
  children: ReactNode
  className?: string
  padding?: 'default' | 'compact' | 'none'
  radius?: 'standard' | 'compact'
  interactive?: boolean
  tilt?: boolean
  motion?: boolean
  staggerIndex?: number
  style?: CSSProperties
  ariaHidden?: boolean
}

export function Card({
  children,
  className = '',
  padding = 'default',
  radius = 'standard',
  interactive = true,
  tilt = false,
  motion = true,
  staggerIndex = 0,
  style,
  ariaHidden,
}: CardProps) {
  const { ref, isVisible } = useCardInView<HTMLElementTagNameMap['section']>(motion)
  const pointerHandlers = useCardTilt(tilt)
  const cardStyle = {
    ...(staggerIndex > 0 ? { '--card-delay': `${staggerIndex * 60}ms` } : {}),
    ...style,
  } as CSSProperties

  return (
    <section
      className={`ts-card ts-card--padding-${padding} ts-card--radius-${radius}${interactive ? ' ts-card--interactive' : ''}${tilt ? ' ts-card--tilt' : ''} ${className}`}
      aria-hidden={ariaHidden}
      data-card-entered={isVisible}
      data-card-motion={motion}
      ref={ref}
      style={cardStyle}
      {...(tilt ? pointerHandlers : {})}
    >
      {children}
    </section>
  )
}

export function CardMedia({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`ts-card__media ${className}`}>{children}</div>
}

export function CardBody({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`ts-card__body ${className}`}>{children}</div>
}

export function CardFooter({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`ts-card__footer ${className}`}>{children}</div>
}

export function CardBadge({
  children,
  tone = 'default',
  className = '',
}: {
  children: ReactNode
  tone?: 'default' | 'teal' | 'blue' | 'amber' | 'violet' | 'success' | 'danger'
  className?: string
}) {
  return <span className={`ts-card__badge ts-card__badge--${tone} ${className}`}>{children}</span>
}

export function CardMeter({
  value,
  label,
  valueLabel,
  className = '',
}: {
  value: number
  label?: string
  valueLabel?: string
  className?: string
}) {
  const normalized = Math.min(100, Math.max(0, value))
  return (
    <div
      aria-label={label ? `${label}: ${valueLabel ?? `${normalized}%`}` : undefined}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={normalized}
      className={`ts-card__meter ${className}`}
      role="progressbar"
    >
      {(label || valueLabel) && (
        <div className="ts-card__meter-label">
          {label && <span>{label}</span>}
          {valueLabel && <span>{valueLabel}</span>}
        </div>
      )}
      <span aria-hidden="true" className="ts-card__meter-track">
        <span className="ts-card__meter-fill" style={{ width: `${normalized}%` }} />
      </span>
    </div>
  )
}

export function CardTags({ tags, className = '' }: { tags: string[]; className?: string }) {
  if (!tags.length) return null
  return (
    <div className={`ts-card__tags ${className}`}>
      {tags.map((tag) => (
        <CardBadge key={tag} tone="teal">
          {tag}
        </CardBadge>
      ))}
    </div>
  )
}

export function CardGrid({
  children,
  min = 260,
  gap = 22,
  className = '',
}: {
  children: ReactNode
  min?: number
  gap?: number
  className?: string
}) {
  const items = Children.toArray(children)
  const gridStyle = {
    '--card-grid-min': `${Math.max(220, min)}px`,
    '--card-grid-gap': `${Math.max(0, gap)}px`,
  } as CSSProperties

  return (
    <div className={`ts-card-grid ${className}`} style={gridStyle}>
      {items.map((child, index) => (
        <div
          className="ts-card-grid__item"
          key={index}
          style={{ '--card-delay': `${index * 60}ms` } as CSSProperties}
        >
          {child}
        </div>
      ))}
    </div>
  )
}

export type CardSkeletonVariant =
  | 'default'
  | 'program'
  | 'feature'
  | 'stat'
  | 'testimonial'
  | 'educator'
  | 'blog'
  | 'pricing'
  | 'dashboard'
  | 'quiz'
  | 'certificate'
  | 'notice'
  | 'cta'

export function CardSkeleton({
  variant = 'default',
  className = '',
}: {
  variant?: CardSkeletonVariant
  className?: string
}) {
  const hasMedia = variant === 'program' || variant === 'blog' || variant === 'certificate'

  return (
    <div
      aria-hidden="true"
      className={`ts-card-skeleton ts-card-skeleton--${variant} ${className}`}
    >
      {hasMedia && (
        <span
          className={`ts-card-skeleton__banner${variant === 'program' ? '' : ' ts-card-skeleton__banner--media'}`}
        />
      )}
      {variant === 'educator' && <span className="ts-card-skeleton__avatar" />}
      {variant === 'testimonial' && <span className="ts-card-skeleton__quote" />}
      <span className="ts-card-skeleton__line ts-card-skeleton__line--title" />
      <span className="ts-card-skeleton__line" />
      <span className="ts-card-skeleton__line ts-card-skeleton__line--short" />
      {variant !== 'stat' && variant !== 'feature' && variant !== 'notice' && (
        <span className="ts-card-skeleton__line ts-card-skeleton__line--footer" />
      )}
    </div>
  )
}
