import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ThemeContext, type Theme } from './theme-context'
const themeStorageKey = 'techsprout.theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const transitionTimeout = useRef<number | null>(null)
  const [theme, setTheme] = useState<Theme>(() => {
    return window.localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light'
  })

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  const toggleTheme = () => {
    const root = document.documentElement
    root.classList.add('theme-transitioning')
    if (transitionTimeout.current !== null) window.clearTimeout(transitionTimeout.current)
    transitionTimeout.current = window.setTimeout(() => {
      root.classList.remove('theme-transitioning')
      transitionTimeout.current = null
    }, 700)
    setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>
}
