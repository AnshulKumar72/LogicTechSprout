import {
  Fragment,
  forwardRef,
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'
import { Moon, Sun, X } from 'lucide-react'
import { useTheme } from '../../context/useTheme'
import { Card as DesignCard } from '../cards'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type BadgeTone = 'purple' | 'green' | 'blue' | 'orange' | 'red' | 'gray'

export function CharacterReveal({
  text,
  className = '',
  delayMs = 0,
  staggerMs = 38,
  enabled = true,
}: {
  text: string
  className?: string
  delayMs?: number
  staggerMs?: number
  enabled?: boolean
}) {
  if (!enabled) return <span className={className}>{text}</span>

  return (
    <Fragment>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className={`dashboard-character-reveal ${className}`}>
        {Array.from(text).map((character, index) => (
          <span
            key={`${text}-${index}`}
            style={{ animationDelay: `${delayMs + index * staggerMs}ms` }}
          >
            {character === ' ' ? '\u00a0' : character}
          </span>
        ))}
      </span>
    </Fragment>
  )
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      aria-pressed={isDark}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-brand-border bg-white text-brand-dark transition-colors hover:bg-brand-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:border-slate-600 dark:bg-slate-800 dark:text-teal-200 dark:hover:bg-slate-700 ${className}`}
      onClick={toggleTheme}
      title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      type="button"
    >
      <span aria-hidden="true" className="relative grid h-[18px] w-[18px] place-items-center">
        <Moon
          className={`absolute transition-all duration-300 ease-out ${isDark ? '-rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'}`}
          size={18}
        />
        <Sun
          className={`absolute transition-all duration-300 ease-out ${isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-50 opacity-0'}`}
          size={18}
        />
      </span>
    </button>
  )
}

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-dark',
  secondary:
    'border border-brand-border bg-white text-brand-dark hover:border-brand hover:bg-brand-lavender',
  ghost: 'text-brand-dark hover:bg-brand-lavender',
  danger: 'bg-brand-danger text-white hover:bg-red-700',
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`ui-button-depth inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-px active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${buttonStyles[variant]} ${className}`}
      type={type}
      {...props}
    />
  )
}

const badgeStyles: Record<BadgeTone, string> = {
  purple: 'bg-violet-100 text-brand-dark',
  green: 'bg-green-100 text-green-800',
  blue: 'bg-blue-100 text-blue-800',
  orange: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-slate-100 text-slate-700',
}

export function Badge({ tone = 'purple', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-200 ${badgeStyles[tone]}`}
    >
      {children}
    </span>
  )
}

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }
>(function Input({ label, error, id, className = '', ...props }, ref) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <label className="block space-y-1.5 text-sm font-medium text-brand-ink" htmlFor={inputId}>
      <span>{label}</span>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`ui-input-depth min-h-11 w-full rounded-lg border bg-white px-3.5 py-2.5 font-normal text-brand-ink outline-none transition-colors duration-200 placeholder:text-brand-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15 ${error ? 'border-brand-danger' : 'border-brand-border'} ${className}`}
        {...props}
      />
      {error && (
        <span className="block text-xs font-medium text-brand-danger" id={errorId}>
          {error}
        </span>
      )}
    </label>
  )
})

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-brand-deep/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 shadow-soft sm:p-6"
        role="dialog"
      >
        <div className="sticky top-0 z-10 -mx-5 mb-5 flex items-center justify-between gap-4 bg-white px-5 pb-3 pt-1 sm:-mx-6 sm:px-6">
          <h2 className="text-lg font-bold text-brand-ink" id={titleId}>
            {title}
          </h2>
          <Button
            aria-label="Close dialog"
            className="h-10 min-h-10 w-10 shrink-0 rounded-full border border-brand-border bg-brand-lavender p-0 text-brand-dark hover:bg-violet-100"
            onClick={onClose}
            variant="ghost"
          >
            <X aria-hidden="true" size={17} />
          </Button>
        </div>
        {children}
      </section>
    </div>
  )
}

export type TableColumn<Row> = {
  key: string
  header: ReactNode
  render?: (row: Row) => ReactNode
}

export function Table<Row extends Record<string, unknown>>({
  columns,
  rows,
  rowKey,
  emptyMessage = 'There are no records to show yet.',
}: {
  columns: TableColumn<Row>[]
  rows: Row[]
  rowKey: keyof Row
  emptyMessage?: string
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-brand-border">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <thead className="bg-brand-lavender/70 text-xs uppercase tracking-wide text-brand-muted">
          <tr>
            {columns.map((column) => (
              <th className="px-4 py-3 font-semibold" key={column.key} scope="col">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-border bg-white">
          {rows.length ? (
            rows.map((row) => (
              <tr className="hover:bg-brand-lavender/40" key={String(row[rowKey])}>
                {columns.map((column) => (
                  <td className="px-4 py-3.5 text-brand-ink" key={column.key}>
                    {column.render ? column.render(row) : String(row[column.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="px-4 py-10 text-center text-brand-muted" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function Toggle({
  checked,
  onCheckedChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-slate-300'}`}
      onClick={() => onCheckedChange(!checked)}
      disabled={disabled}
      role="switch"
      type="button"
    >
      <span
        className={`mt-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`}
      />
    </button>
  )
}

export type TabItem = { key: string; label: string }

export function Tabs({
  items,
  activeKey,
  onChange,
}: {
  items: TabItem[]
  activeKey: string
  onChange: (key: string) => void
}) {
  return (
    <div
      aria-label="Page sections"
      className="flex flex-wrap gap-1 border-b border-brand-border"
      role="tablist"
    >
      {items.map((item) => (
        <button
          aria-selected={activeKey === item.key}
          className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${activeKey === item.key ? 'border-brand text-brand-dark' : 'border-transparent text-brand-muted hover:text-brand-ink'}`}
          key={item.key}
          onClick={() => onChange(item.key)}
          role="tab"
          type="button"
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`animate-pulse rounded-lg bg-brand-lavender ${className}`} />
  )
}

export function Toast({ title, message }: { title: string; message: string }) {
  return (
    <DesignCard className="gap-1" motion={false} padding="compact" radius="compact">
      <p className="text-sm font-bold text-brand-ink">{title}</p>
      <p className="mt-1 text-sm text-brand-muted">{message}</p>
    </DesignCard>
  )
}
