import { animate } from 'framer-motion'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  Star,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Card,
  CardBadge,
  CardBody,
  CardFooter,
  CardMedia,
  CardMeter,
  CardSkeleton,
  CardTags,
} from './Card'
import { useCardInView } from './useCardMotion'

type HeadingLevel = 'h2' | 'h3' | 'h4'

export type FeatureCardProps = {
  icon: ReactNode
  title: string
  description: string
  href?: string
  linkLabel?: string
  headingAs?: HeadingLevel
}

export function FeatureCard({
  icon,
  title,
  description,
  href,
  linkLabel = 'Learn more',
  headingAs: Heading = 'h3',
}: FeatureCardProps) {
  return (
    <Card className="ts-feature-card" padding="default">
      <span aria-hidden="true" className="ts-feature-card__icon">
        {icon}
      </span>
      <Heading className="ts-card__title">{title}</Heading>
      <p className="ts-card__description">{description}</p>
      {href && (
        <Link className="ts-card__text-link" to={href}>
          {linkLabel} <ArrowRight aria-hidden="true" size={15} />
        </Link>
      )}
    </Card>
  )
}

export type StatCardProps = {
  label: string
  value: number | string
  trend?: string
  icon?: ReactNode
  headingAs?: HeadingLevel
}

export function StatCard({ label, value, trend, icon, headingAs: Heading = 'h3' }: StatCardProps) {
  const { ref, isVisible } = useCardInView<HTMLDivElement>()
  const [count, setCount] = useState(typeof value === 'number' ? 0 : value)
  const animationRef = useRef<{ stop: () => void } | null>(null)

  useEffect(() => {
    animationRef.current?.stop()
    if (!isVisible || typeof value !== 'number') return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    animationRef.current = animate(0, value, {
      duration: reducedMotion ? 0 : 1.1,
      onUpdate: (current) => setCount(Math.round(current)),
    })
    return () => animationRef.current?.stop()
  }, [isVisible, value])

  return (
    <div className="ts-stat-card-observer" ref={ref}>
      <Card className="ts-stat-card" padding="default" radius="compact">
        <div className="ts-stat-card__top">
          {icon && <span aria-hidden="true" className="ts-stat-card__icon">{icon}</span>}
          <Heading className="ts-stat-card__value">{count}</Heading>
        </div>
        <p className="ts-stat-card__label">{label}</p>
        {trend && <p className="ts-stat-card__trend">{trend}</p>}
      </Card>
    </div>
  )
}

export type TestimonialCardProps = {
  quote: string
  name: string
  role: string
  companyOrCourse?: string
  avatar?: string
  rating?: number
  headingAs?: HeadingLevel
}

export function TestimonialCard({
  quote,
  name,
  role,
  companyOrCourse,
  avatar,
  rating,
  headingAs: Heading = 'h3',
}: TestimonialCardProps) {
  const [expanded, setExpanded] = useState(false)
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <Card className="ts-testimonial-card" padding="default">
      {typeof rating === 'number' && (
        <div aria-label={`${rating} out of 5 stars`} className="ts-testimonial-card__rating">
          {Array.from({ length: 5 }, (_, index) => (
            <Star
              aria-hidden="true"
              className={index < rating ? 'is-filled' : ''}
              fill={index < rating ? 'currentColor' : 'none'}
              key={index}
              size={15}
            />
          ))}
        </div>
      )}
      <blockquote className={`ts-testimonial-card__quote${expanded ? ' is-expanded' : ''}`}>
        “{quote}”
      </blockquote>
      {quote.length > 150 && (
        <button
          aria-expanded={expanded}
          className="ts-card__text-link ts-testimonial-card__expand"
          onClick={() => setExpanded((current) => !current)}
          type="button"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
      <CardFooter className="ts-testimonial-card__footer">
        {avatar ? (
          <img alt="" className="ts-testimonial-card__avatar" loading="lazy" src={avatar} />
        ) : (
          <span aria-hidden="true" className="ts-testimonial-card__avatar ts-testimonial-card__initials">
            {initials}
          </span>
        )}
        <div>
          <Heading className="ts-card__title">{name}</Heading>
          <p className="ts-card__meta">
            {role}
            {companyOrCourse ? ` · ${companyOrCourse}` : ''}
          </p>
        </div>
      </CardFooter>
    </Card>
  )
}

export type EducatorCardProps = {
  name: string
  expertise: string
  avatar?: string
  tags?: string[]
  courses?: number
  learners?: number
  rating?: number
  href?: string
  headingAs?: HeadingLevel
}

export function EducatorCard({
  name,
  expertise,
  avatar,
  tags = [],
  courses,
  learners,
  rating,
  href,
  headingAs: Heading = 'h3',
}: EducatorCardProps) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <Card className="ts-educator-card" padding="default" tilt>
      {avatar ? (
        <img alt={name} className="ts-educator-card__avatar" loading="lazy" src={avatar} />
      ) : (
        <span aria-hidden="true" className="ts-educator-card__avatar ts-educator-card__initials">
          {initials}
        </span>
      )}
      <Heading className="ts-card__title">{name}</Heading>
      <p className="ts-card__description">{expertise}</p>
      <CardTags tags={tags.slice(0, 3)} />
      {(courses !== undefined || learners !== undefined || rating !== undefined) && (
        <div className="ts-educator-card__stats">
          {courses !== undefined && <span>{courses} courses</span>}
          {learners !== undefined && <span>{learners.toLocaleString('en-IN')} learners</span>}
          {rating !== undefined && <span><Star fill="currentColor" size={13} /> {rating.toFixed(1)}</span>}
        </div>
      )}
      {href && (
        <CardFooter>
          <Link className="ts-card__button ts-card__button--secondary" to={href}>
            View profile
          </Link>
        </CardFooter>
      )}
    </Card>
  )
}

export type BlogCardProps = {
  category: string
  title: string
  excerpt: string
  author: string
  date: string
  readTime: string
  href: string
  image?: string
  imageAlt?: string
  headingAs?: HeadingLevel
}

export function BlogCard({
  category,
  title,
  excerpt,
  author,
  date,
  readTime,
  href,
  image,
  imageAlt = '',
  headingAs: Heading = 'h3',
}: BlogCardProps) {
  return (
    <Card className="ts-blog-card" padding="none">
      <CardMedia className="ts-blog-card__media">
        {image ? (
          <img alt={imageAlt} className="ts-blog-card__image" loading="lazy" src={image} />
        ) : (
          <span aria-hidden="true" className="ts-blog-card__fallback" />
        )}
        <CardBadge className="ts-blog-card__category" tone="default">{category}</CardBadge>
      </CardMedia>
      <CardBody className="ts-blog-card__body">
        <Heading className="ts-card__title">
          <Link className="ts-card__title-link" to={href}>{title}</Link>
        </Heading>
        <p className="ts-blog-card__excerpt">{excerpt}</p>
        <CardFooter className="ts-blog-card__footer">
          <span>{author}</span>
          <span>{date}</span>
          <span>{readTime}</span>
        </CardFooter>
      </CardBody>
    </Card>
  )
}

export type PricingCardProps = {
  name: string
  price: string
  billingNote: string
  features: string[]
  ctaLabel: string
  href: string
  recommended?: boolean
  headingAs?: HeadingLevel
}

export function PricingCard({
  name,
  price,
  billingNote,
  features,
  ctaLabel,
  href,
  recommended = false,
  headingAs: Heading = 'h3',
}: PricingCardProps) {
  return (
    <Card className={`ts-pricing-card${recommended ? ' is-recommended' : ''}`} padding="default" tilt>
      {recommended && <CardBadge className="ts-pricing-card__popular" tone="teal">Popular</CardBadge>}
      <Heading className="ts-card__title">{name}</Heading>
      <p className="ts-pricing-card__price">{price}</p>
      <p className="ts-card__meta">{billingNote}</p>
      <ul className="ts-pricing-card__features">
        {features.map((feature) => (
          <li key={feature}><Check aria-hidden="true" size={16} />{feature}</li>
        ))}
      </ul>
      <CardFooter>
        <Link className="ts-card__button ts-card__button--primary" to={href}>{ctaLabel}</Link>
      </CardFooter>
    </Card>
  )
}

export type DashboardCardProps = {
  title?: string
  value?: ReactNode
  icon?: ReactNode
  meter?: { value: number; label?: string }
  sparkline?: number[]
  action?: { label: string; href: string }
  loading?: boolean
  children?: ReactNode
  className?: string
  padding?: 'default' | 'compact' | 'none'
  headingAs?: HeadingLevel
}

export function DashboardCard({
  title,
  value,
  icon,
  meter,
  sparkline,
  action,
  loading = false,
  children,
  className = '',
  padding = 'compact',
  headingAs: Heading = 'h3',
}: DashboardCardProps) {
  if (loading) return <CardSkeleton className={`ts-dashboard-card ${className}`} variant="dashboard" />
  const points = sparkline?.length
    ? sparkline.map((point, index) => `${(index / Math.max(sparkline.length - 1, 1)) * 100},${30 - Math.max(0, Math.min(30, point))}`).join(' ')
    : undefined

  return (
    <Card className={`ts-dashboard-card ${className}`} padding={padding} radius="compact">
      {title && (
        <div className="ts-dashboard-card__heading">
          {icon && <span aria-hidden="true" className="ts-dashboard-card__icon">{icon}</span>}
          <Heading className="ts-card__title">{title}</Heading>
        </div>
      )}
      {value !== undefined && <p className="ts-dashboard-card__value">{value}</p>}
      {meter && <CardMeter label={meter.label} value={meter.value} />}
      {points && (
        <svg aria-hidden="true" className="ts-dashboard-card__sparkline" preserveAspectRatio="none" viewBox="0 0 100 30">
          <polyline fill="none" points={points} />
        </svg>
      )}
      {children}
      {action && (
        <Link className="ts-card__text-link" to={action.href}>
          {action.label} <ArrowRight aria-hidden="true" size={14} />
        </Link>
      )}
    </Card>
  )
}

export type QuizCardProps = {
  title: string
  questionCount: number
  duration: string
  difficulty?: string
  status?: string
  lastScore?: number
  subtitle?: string
  meta?: string[]
  href: string
  actionLabel?: string
  headingAs?: HeadingLevel
}

export function QuizCard({
  title,
  questionCount,
  duration,
  difficulty,
  status,
  lastScore,
  subtitle,
  meta = [],
  href,
  actionLabel,
  headingAs: Heading = 'h3',
}: QuizCardProps) {
  const tone =
    status === 'Completed'
      ? 'success'
      : status === 'In progress' || status === 'Upcoming'
        ? 'amber'
        : status === 'Available' || status === 'Published'
          ? 'blue'
          : 'default'
  return (
    <Card className="ts-quiz-card" padding="default">
      <div className="ts-quiz-card__top">
        <Heading className="ts-card__title">{title}</Heading>
        {status && <CardBadge tone={tone}>{status}</CardBadge>}
      </div>
      {subtitle && <p className="ts-card__meta">{subtitle}</p>}
      <p className="ts-card__meta">
        {[`${questionCount} questions`, duration, difficulty, ...meta].filter(Boolean).join(' · ')}
      </p>
      {lastScore !== undefined && <CardMeter label="Last score" value={lastScore} valueLabel={`${lastScore}%`} />}
      <CardFooter>
        <Link className="ts-card__button ts-card__button--primary" to={href}>
          {actionLabel ?? (status === 'Completed' ? 'Retake' : 'Start')}
        </Link>
      </CardFooter>
    </Card>
  )
}

export type CertificateCardProps = {
  courseName: string
  issueDate: string
  credentialId: string
  preview?: string
  status?: { label: string; tone: 'success' | 'danger' }
  onCopy?: () => void
  downloadHref?: string
  verifyHref?: string
  onShare?: () => void
  headingAs?: HeadingLevel
}

export function CertificateCard({
  courseName,
  issueDate,
  credentialId,
  preview,
  status,
  onCopy,
  downloadHref,
  verifyHref,
  onShare,
  headingAs: Heading = 'h3',
}: CertificateCardProps) {
  return (
    <Card className="ts-certificate-card" padding="default">
      <CardMedia className="ts-certificate-card__preview">
        {preview ? <img alt={`${courseName} certificate preview`} loading="lazy" src={preview} /> : <span aria-hidden="true">Certificate</span>}
      </CardMedia>
      <div className="ts-certificate-card__heading">
        <Heading className="ts-card__title">{courseName}</Heading>
        {status && <CardBadge tone={status.tone}>{status.label}</CardBadge>}
      </div>
      <p className="ts-card__meta">Issued {issueDate}</p>
      <div className="ts-certificate-card__credential">
        <span>{credentialId}</span>
        {onCopy && (
          <button aria-label={`Copy credential ID ${credentialId}`} className="ts-card__icon-button" onClick={onCopy} type="button">
            <Copy aria-hidden="true" size={15} />
          </button>
        )}
      </div>
      <CardFooter className="ts-certificate-card__actions">
        {downloadHref && <a className="ts-card__button ts-card__button--primary" download href={downloadHref}><Download size={15} /> Download</a>}
        {verifyHref && <Link className="ts-card__button ts-card__button--secondary" to={verifyHref}>Verify</Link>}
        {onShare && <button className="ts-card__button ts-card__button--secondary" onClick={onShare} type="button"><Share2 size={15} /> Share</button>}
      </CardFooter>
    </Card>
  )
}

export type NoticeCardProps = {
  variant: 'empty' | 'error' | 'info' | 'success'
  title: string
  description: string
  icon?: ReactNode
  action?: { label: string; onClick: () => void }
  actionHref?: { label: string; href: string }
  headingAs?: HeadingLevel
}

export function NoticeCard({
  variant,
  title,
  description,
  icon,
  action,
  actionHref,
  headingAs: Heading = 'h3',
}: NoticeCardProps) {
  return (
    <Card className={`ts-notice-card ts-notice-card--${variant}`} padding="default">
      {icon && <span aria-hidden="true" className="ts-notice-card__icon">{icon}</span>}
      <Heading className="ts-card__title">{title}</Heading>
      <p className="ts-card__description">{description}</p>
      {action && (
        <button className="ts-card__button ts-card__button--secondary" onClick={action.onClick} type="button">
          {action.label}
        </button>
      )}
      {actionHref && (
        <Link className="ts-card__text-link" to={actionHref.href}>
          {actionHref.label} <ExternalLink aria-hidden="true" size={14} />
        </Link>
      )}
    </Card>
  )
}

export type CtaCardProps = {
  heading: string
  description: string
  primary: { label: string; href: string }
  secondary: { label: string; href: string }
  headingAs?: HeadingLevel
}

export function CtaCard({
  heading,
  description,
  primary,
  secondary,
  headingAs: Heading = 'h2',
}: CtaCardProps) {
  return (
    <Card className="ts-cta-card" interactive={false} motion={false} padding="none">
      <div className="ts-cta-card__copy">
        <Heading>{heading}</Heading>
        <p>{description}</p>
      </div>
      <div className="ts-cta-card__actions">
        <Link className="ts-cta-card__button ts-cta-card__button--primary" to={primary.href}>{primary.label}</Link>
        <Link className="ts-cta-card__button ts-cta-card__button--secondary" to={secondary.href}>{secondary.label}</Link>
      </div>
    </Card>
  )
}
