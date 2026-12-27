import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

export function useCardInView<T extends HTMLElement = HTMLElement>(enabled = true) {
  const ref = useRef<T | null>(null)
  const [isVisible, setIsVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setIsVisible(true)
        observer.disconnect()
      },
      { threshold: 0.08 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled])

  return { ref, isVisible }
}

export function useCardTilt(enabled: boolean) {
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (
      !enabled ||
      event.pointerType !== 'mouse' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    event.currentTarget.style.setProperty('--rx', `${-y * 14}deg`)
    event.currentTarget.style.setProperty('--ry', `${x * 14}deg`)
    event.currentTarget.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    event.currentTarget.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }

  const onPointerLeave = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty('--rx', '0deg')
    event.currentTarget.style.setProperty('--ry', '0deg')
  }

  return { onPointerMove, onPointerLeave }
}
