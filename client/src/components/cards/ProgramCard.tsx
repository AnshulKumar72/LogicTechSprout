import { BriefcaseBusiness, CalendarDays, GraduationCap, Laptop, Heart, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import {
  Card,
  CardBadge,
  CardFooter,
  CardMedia,
  CardMeter,
  CardTags,
} from './Card'
import type { CardProps } from './Card'

export type ProgramKind = 'course' | 'internship' | 'job' | 'workshop'
export type ProgramCardProps = {
  kind: ProgramKind
  title: string
  href: string
  ctaLabel: string
  subtitle?: string
  description?: string
  tags?: string[]
  meta?: ReactNode[]
  price?: string
  note?: string
  status?: string
  image?: string
  imageAlt?: string
  meter?: { value: number; label?: string }
  headingAs?: 'h2' | 'h3' | 'h4'
  disabledLabel?: 'Full' | 'Closed'
  saved?: boolean
  onSave?: () => void
  secondaryAction?: ReactNode
  staggerIndex?: number
}

const kindIcons = {
  course: GraduationCap,
  internship: BriefcaseBusiness,
  job: Laptop,
  workshop: CalendarDays,
} satisfies Record<ProgramKind, typeof GraduationCap>

const kindTitles: Record<ProgramKind, string> = {
  course: 'Course',
  internship: 'Internship',
  job: 'Job',
  workshop: 'Workshop',
}

export function ProgramCard({
  kind,
  title,
  href,
  ctaLabel,
  subtitle,
  description,
  tags = [],
  meta = [],
  price,
  note,
  status,
  image,
  imageAlt = '',
  meter,
  headingAs: Heading = 'h3',
  disabledLabel,
  saved = false,
  onSave,
  secondaryAction,
  staggerIndex = 0,
}: ProgramCardProps) {
  const Icon = kindIcons[kind]
  const cardProps: Pick<CardProps, 'tilt' | 'staggerIndex'> = { tilt: true, staggerIndex }

  return (
    <Card
      className={`ts-program-card ts-program-card--${kind}`}
      padding="none"
      radius="standard"
      {...cardProps}
    >
      <CardMedia className="ts-program-card__banner">
        {image ? (
          <img alt={imageAlt} className="ts-program-card__image" loading="lazy" src={image} />
        ) : (
          <Icon aria-hidden="true" className="ts-program-card__icon" size={40} strokeWidth={1.7} />
        )}
        <CardBadge className="ts-program-card__kind" tone="default">
          {kindTitles[kind]}
        </CardBadge>
        {status && (
          <CardBadge className="ts-program-card__status" tone="default">
            {status}
          </CardBadge>
        )}
        {onSave && (
          <button
            aria-label={`${saved ? 'Unsave' : 'Save'} ${title}`}
            aria-pressed={saved}
            className="ts-program-card__save"
            onClick={onSave}
            type="button"
          >
            <Heart aria-hidden="true" fill={saved ? 'currentColor' : 'none'} size={17} />
          </button>
        )}
      </CardMedia>
      <div className="ts-program-card__body">
        <div className="ts-program-card__heading">
          <div className="ts-program-card__titles">
            <Heading className="ts-program-card__title">
              <Link className="ts-program-card__title-link" to={href}>
                {title}
              </Link>
            </Heading>
            {subtitle && <p className="ts-program-card__subtitle">{subtitle}</p>}
          </div>
          {kind === 'course' && meta[0] && (
            <span className="ts-program-card__rating">
              <Star aria-hidden="true" fill="currentColor" size={14} />
              {meta[0]}
            </span>
          )}
        </div>
        <CardTags tags={tags} />
        {description && <p className="ts-program-card__description">{description}</p>}
        {meta.length > 0 && (
          <div className="ts-program-card__meta">
            {meta.slice(kind === 'course' ? 1 : 0).map((item, index) => (
              <span key={index}>{item}</span>
            ))}
          </div>
        )}
        {meter && <CardMeter className="ts-program-card__meter" value={meter.value} label={meter.label} />}
        <CardFooter className="ts-program-card__footer">
          <span className="ts-program-card__price">
            {price ?? note}
            {price && note && <small>{note}</small>}
          </span>
          <div className="ts-program-card__actions">
            {secondaryAction}
            {disabledLabel ? (
              <span aria-disabled="true" className="ts-program-card__disabled">
                {disabledLabel}
              </span>
            ) : (
              <Link className="ts-program-card__action" to={href}>
                {ctaLabel}
              </Link>
            )}
          </div>
        </CardFooter>
      </div>
    </Card>
  )
}
