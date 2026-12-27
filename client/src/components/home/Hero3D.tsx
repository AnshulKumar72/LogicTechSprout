import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Cloud,
  Code2,
  GraduationCap,
  Pause,
  Play,
  Rocket,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../cards'
import './Hero3D.css'

const DUR = 4500
const HEADLINE_WORDS = ['Learn.', 'Build.', 'Launch.'] as const

type Scene = {
  id: string
  chip: string
  activeWord: number
  description: string
  title: string
  icon: LucideIcon
}

const SCENES: Scene[] = [
  {
    id: 'courses',
    chip: 'Courses',
    activeWord: 0,
    description: 'Learn from experts through live classes, recorded lessons and quizzes.',
    title: 'Full-Stack Web Course',
    icon: GraduationCap,
  },
  {
    id: 'projects',
    chip: 'Projects',
    activeWord: 1,
    description: 'Build real projects and add them to your portfolio.',
    title: 'Your Project',
    icon: Code2,
  },
  {
    id: 'internships',
    chip: 'Internships',
    activeWord: 2,
    description: 'Join an internship, get mentor feedback and earn a certificate.',
    title: 'Internship Offer',
    icon: BriefcaseBusiness,
  },
  {
    id: 'jobs',
    chip: 'Jobs',
    activeWord: 2,
    description: 'Launch your career with job matches built from your skills.',
    title: 'Job Match',
    icon: Rocket,
  },
]

function Meter({
  label,
  value,
  displayValue,
  active,
}: {
  label: string
  value: number
  displayValue?: string
  active: boolean
}) {
  return (
    <div
      aria-label={`${label}: ${displayValue ?? `${value}%`}`}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={value}
      className="hero3d__meter"
      role="meter"
    >
      <div className="hero3d__meter-label">
        <span>{label}</span>
        <span>{displayValue ?? `${value}%`}</span>
      </div>
      <span aria-hidden="true" className="hero3d__meter-track">
        <span
          className={`hero3d__meter-fill${active ? ' hero3d__meter-fill--active' : ''}`}
          style={{ width: `${value}%` }}
        />
      </span>
    </div>
  )
}

function ScenePanel({ index, active }: { index: number; active: boolean }) {
  const scene = SCENES[index]
  const PanelIcon = scene.icon

  return (
    <Card
      ariaHidden={!active}
      className={`hero3d__panel${active ? ' hero3d__panel--active' : ''}`}
      interactive={false}
      motion={false}
      padding="default"
      style={{ transform: `rotateY(${index * 90}deg) translateZ(240px)` }}
    >
      <header className="hero3d__panel-header">
        <span aria-hidden="true" className="hero3d__panel-icon">
          <PanelIcon size={21} strokeWidth={2} />
        </span>
        <div>
          <p className="hero3d__panel-eyebrow">TechSprout pathway</p>
          <h2>{scene.title}</h2>
        </div>
      </header>

      {index === 0 && (
        <>
          <div className="hero3d__meters">
            <Meter active={active} label="HTML & CSS" value={100} />
            <Meter active={active} label="JavaScript" value={82} />
            <Meter active={active} label="React" value={64} />
            <Meter active={active} displayValue="9/10" label="Quiz score" value={90} />
          </div>
          <p className="hero3d__panel-note">
            Live classes with mentors, plus quizzes after every module.
          </p>
        </>
      )}

      {index === 1 && (
        <div className="hero3d__code-card">
          <span className="hero3d__code-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <pre>
            <code>{"new Project({\n  name: 'portfolio'\n});\n\napp.build();"}</code>
          </pre>
          <div className="hero3d__build-status">
            <span><Check size={15} /> Build passed</span>
            <span><Check size={15} /> Live on the cloud</span>
          </div>
        </div>
      )}

      {index === 2 && (
        <div className="hero3d__internship">
          <p className="hero3d__duration">8 weeks</p>
          <p className="hero3d__role">Frontend Developer Intern, remote</p>
          <div className="hero3d__tags">
            {['Certificate', 'Mentor', 'Real tasks', 'Letter of recommendation'].map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </div>
      )}

      {index === 3 && (
        <div className="hero3d__job-matches">
          <p className="hero3d__match-count">3 new jobs</p>
          <div className="hero3d__meters">
            <Meter active={active} label="React Developer" value={94} />
            <Meter active={active} label="UI Engineer" value={88} />
            <Meter active={active} label="Web Intern" value={81} />
          </div>
        </div>
      )}
    </Card>
  )
}

export function Hero3D({
  showExplore,
  showEducator,
}: {
  showExplore: boolean
  showEducator: boolean
}) {
  const heroRef = useRef<HTMLElement | null>(null)
  const wasRunning = useRef(false)
  const copyTimeout = useRef<number | null>(null)
  const [sceneIndex, setSceneIndex] = useState(0)
  const [copyIndex, setCopyIndex] = useState(0)
  const [copyVisible, setCopyVisible] = useState(true)
  const [cycleId, setCycleId] = useState(0)
  const [hasAdvanced, setHasAdvanced] = useState(false)
  const [paused, setPaused] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [isInView, setIsInView] = useState(() => typeof IntersectionObserver === 'undefined')
  const [reducedMotion, setReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const isRunning = !paused && isVisible && isInView && !reducedMotion
  const activeScene = SCENES[sceneIndex]
  const durationStyle = { '--hero-duration': `${DUR}ms` } as CSSProperties
  const updateDescription = useCallback(
    (index: number) => {
      if (copyTimeout.current !== null) window.clearTimeout(copyTimeout.current)
      if (reducedMotion) {
        setCopyIndex(index)
        setCopyVisible(true)
        return
      }

      setCopyVisible(false)
      copyTimeout.current = window.setTimeout(() => {
        setCopyIndex(index)
        setCopyVisible(true)
        copyTimeout.current = null
      }, 175)
    },
    [reducedMotion],
  )

  useEffect(() => {
    const target = heroRef.current
    if (!target) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.2 },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const updateVisibility = () => setIsVisible(document.visibilityState === 'visible')
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotionPreference = () => {
      const shouldReduceMotion = motionPreference.matches
      setReducedMotion(shouldReduceMotion)
      if (shouldReduceMotion) {
        setSceneIndex(0)
        setCopyIndex(0)
        setCopyVisible(true)
        setHasAdvanced(false)
      }
    }
    motionPreference.addEventListener('change', updateMotionPreference)
    return () => motionPreference.removeEventListener('change', updateMotionPreference)
  }, [])

  useEffect(
    () => () => {
      if (copyTimeout.current !== null) window.clearTimeout(copyTimeout.current)
    },
    [],
  )

  useEffect(() => {
    if (isRunning && !wasRunning.current) {
      setCycleId((current) => current + 1)
    }
    wasRunning.current = isRunning
  }, [isRunning])

  useEffect(() => {
    if (!isRunning) return
    const interval = window.setInterval(() => {
      const nextScene = (sceneIndex + 1) % SCENES.length
      setSceneIndex(nextScene)
      updateDescription(nextScene)
      setHasAdvanced(true)
    }, DUR)
    return () => window.clearInterval(interval)
  }, [isRunning, sceneIndex, updateDescription])

  const jumpToScene = (index: number) => {
    setSceneIndex(index)
    updateDescription(index)
    setHasAdvanced(true)
    setCycleId((current) => current + 1)
  }

  return (
    <section
      aria-label="TechSprout learning pathways"
      className={`hero3d${isRunning ? ' hero3d--running' : ' hero3d--paused'}${reducedMotion ? ' hero3d--reduced-motion' : ''}`}
      ref={heroRef}
      style={durationStyle}
    >
      <div className="hero3d__inner">
        <div className="hero3d__copy">
          <p className="hero3d__eyebrow">
            <span aria-hidden="true" className="hero3d__eyebrow-dot" />
            {!hasAdvanced && sceneIndex === 0 ? 'Your next chapter starts here' : activeScene.chip}
          </p>
          <h1 aria-label="Learn. Build. Launch." className="hero3d__title">
            {HEADLINE_WORDS.map((word, index) => (
              <span
                aria-hidden="true"
                className={`hero3d__word${activeScene.activeWord === index ? ' hero3d__word--active' : ''}`}
                key={word}
              >
                {word}
              </span>
            ))}
          </h1>
          <p
            aria-live="polite"
            className={`hero3d__description${copyVisible ? ' hero3d__description--visible' : ''}`}
          >
            {SCENES[copyIndex].description}
          </p>
          <div className="hero3d__actions">
            {showExplore && (
              <Link className="hero3d__button hero3d__button--primary" to="/internships">
                Explore Programs <ArrowRight aria-hidden="true" size={17} />
              </Link>
            )}
            {showEducator && (
              <Link className="hero3d__button hero3d__button--secondary" to="/become-educator">
                Become an Educator
              </Link>
            )}
          </div>

          <div aria-label="Choose a story scene" className="hero3d__story-controls">
            <div className="hero3d__segments">
              {SCENES.map((scene, index) => (
                <button
                  aria-current={sceneIndex === index ? 'step' : undefined}
                  aria-label={`Show ${scene.chip} scene`}
                  aria-pressed={sceneIndex === index}
                  className="hero3d__segment"
                  key={scene.id}
                  onClick={() => jumpToScene(index)}
                  type="button"
                >
                  <span className="hero3d__segment-track">
                    <span
                      className={`hero3d__segment-fill${index < sceneIndex ? ' hero3d__segment-fill--complete' : ''}${sceneIndex === index ? ' hero3d__segment-fill--current' : ''}`}
                      key={`${sceneIndex}-${cycleId}-${index}`}
                    />
                  </span>
                </button>
              ))}
            </div>
            <button
              aria-label={paused ? 'Play animation' : 'Pause animation'}
              className="hero3d__play-toggle"
              onClick={() => setPaused((current) => !current)}
              type="button"
            >
              {paused ? <Play aria-hidden="true" size={14} /> : <Pause aria-hidden="true" size={14} />}
            </button>
          </div>
        </div>

        <div
          aria-label={`${activeScene.chip} preview`}
          className="hero3d__scene"
          role="group"
        >
          <div aria-hidden="true" className="hero3d__sphere" />
          <div aria-hidden="true" className="hero3d__ring" />
          <span aria-hidden="true" className="hero3d__float-pill hero3d__float-pill--build">
            <Code2 size={15} /> &lt;/&gt; Build
          </span>
          <span aria-hidden="true" className="hero3d__float-pill hero3d__float-pill--cloud">
            <Cloud size={15} /> Cloud
          </span>
          <span aria-hidden="true" className="hero3d__float-pill hero3d__float-pill--secure">
            <ShieldCheck size={15} /> Secure
          </span>
          <div
            className="hero3d__stage"
            style={{
              transform: `rotateX(-8deg) rotateY(${-90 * sceneIndex}deg) scale(var(--hero-stage-scale, 1))`,
            }}
          >
            {SCENES.map((scene, index) => (
              <ScenePanel active={index === sceneIndex} index={index} key={scene.id} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
