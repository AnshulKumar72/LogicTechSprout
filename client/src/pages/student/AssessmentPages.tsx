import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Flag,
  Trophy,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Button } from '../../components/ui'
import {
  Card,
  CardSkeleton,
  CertificateCard,
  NoticeCard,
  QuizCard,
} from '../../components/cards'
import {
  api,
  fetchData,
  fetchRecord,
  getApiError,
  submitData,
  updateData,
} from '../../services/publicApi'

type AssessmentType = 'AssessmentTest' | 'Quiz'
type QuestionView = { text: string; options: string[] }
type TestSummary = {
  id: string
  name: string
  scheduledAt: string
  duration: number
  status: string
  questionCount: number
  isAvailable: boolean
}
type QuizSummary = {
  id: string
  name: string
  timeLimit: number
  questionCount: number
  maxAttempts: number
  course?: { title: string } | null
}
type TargetDetails = {
  id: string
  name: string
  duration?: number
  timeLimit?: number
  scheduledAt?: string
  status?: string
  questionCount: number
  isAvailable?: boolean
  maxAttempts?: number
}
type AttemptSession = {
  completed: false
  attemptId: string
  targetType: AssessmentType
  targetId: string
  targetName: string
  durationMinutes: number
  startedAt: string
  expiresAt: string
  questions: QuestionView[]
  answers: number[]
}
type StartedAttempt =
  | AttemptSession
  | {
      completed: true
      attemptId?: string
      result?: { attempt: { _id: string } }
    }
type SubmissionResult = {
  attempt: { _id: string }
}
type AttemptResult = {
  attemptId: string
  targetType: AssessmentType
  targetId: string
  targetName: string
  score: number
  percentage: number
  correct: number
  incorrect: number
  total: number
  submittedAt: string
  passMark: number
  passed: boolean
  certificate: { certificateId: string; issuedAt: string } | null
  attemptsUsed: number
  maxAttempts: number
  canRetry: boolean
  questions: {
    text: string
    options: string[]
    selectedIndex: number
    correctIndex: number
    isCorrect: boolean
    explanation: string
  }[]
}

function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <header>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">{description}</p>
    </header>
  )
}

function LoadingCards({ label }: { label: string }) {
  return (
    <div aria-label={label} className="space-y-4">
      <CardSkeleton variant="quiz" />
      <CardSkeleton variant="quiz" />
      <CardSkeleton variant="quiz" />
    </div>
  )
}

function AssessmentError({ error }: { error: unknown }) {
  return (
    <NoticeCard
      description={`${getApiError(error)} Refresh the page to try again.`}
      icon={<CircleAlert aria-hidden="true" size={18} />}
      title="Unable to load assessment data"
      variant="error"
    />
  )
}

function formattedDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date to be announced'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function clockLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':')
}

export function StudentTestsPage() {
  const query = useQuery({
    queryKey: ['student-tests'],
    queryFn: () => fetchData<TestSummary[]>('/tests'),
    refetchInterval: 30_000,
  })

  if (query.isPending) return <LoadingCards label="Loading assessments" />
  if (query.isError) return <AssessmentError error={query.error} />

  return (
    <div className="space-y-6">
      <PageTitle
        description="Review upcoming assessments and resume any scheduled test when it opens."
        eyebrow="Assessments"
        title="Online Tests"
      />
      {query.data.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {query.data.map((test) => (
            <QuizCard
              actionLabel={test.isAvailable ? 'Start or resume test' : 'View schedule'}
              duration={`${test.duration} min`}
              href={`/test/${test.id}`}
              key={test.id}
              questionCount={test.questionCount}
              status={test.isAvailable ? 'Available' : 'Upcoming'}
              subtitle={`Scheduled ${formattedDate(test.scheduledAt)}`}
              title={test.name}
              headingAs="h2"
            />
          ))}
        </div>
      ) : (
        <NoticeCard
          description="Assigned tests will appear here when available."
          icon={<CalendarDays aria-hidden="true" size={30} />}
          title="No assessments are scheduled"
          variant="empty"
        />
      )}
    </div>
  )
}

export function StudentQuizzesPage() {
  const query = useQuery({
    queryKey: ['student-quizzes'],
    queryFn: () => fetchData<QuizSummary[]>('/quizzes'),
  })

  if (query.isPending) return <LoadingCards label="Loading quizzes" />
  if (query.isError) return <AssessmentError error={query.error} />

  return (
    <div className="space-y-6">
      <PageTitle
        description="Practice your course knowledge with published quizzes."
        eyebrow="Knowledge check"
        title="Available Quizzes"
      />
      {query.data.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {query.data.map((quiz) => (
            <QuizCard
              actionLabel="Take quiz"
              duration={`${quiz.timeLimit} min`}
              href={`/student/quizzes/${quiz.id}`}
              key={quiz.id}
              meta={[quiz.maxAttempts ? `${quiz.maxAttempts} attempt limit` : 'Retakes allowed']}
              questionCount={quiz.questionCount}
              status="Published"
              subtitle={quiz.course?.title ?? 'General knowledge quiz'}
              title={quiz.name}
              headingAs="h2"
            />
          ))}
        </div>
      ) : (
        <NoticeCard
          description="New quizzes will appear here when ready."
          icon={<BookOpenCheck aria-hidden="true" size={30} />}
          title="No quizzes are published yet"
          variant="empty"
        />
      )}
    </div>
  )
}

export function AssessmentPage({ targetType }: { targetType: AssessmentType }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<AttemptSession | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [reviewQuestions, setReviewQuestions] = useState<number[]>([])
  const [activeQuestion, setActiveQuestion] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const latestAnswers = useRef<number[]>([])
  const submitted = useRef(false)
  const endpoint = targetType === 'AssessmentTest' ? `/tests/${id}` : `/quizzes/${id}`
  const metadataQuery = useQuery({
    queryKey: [targetType, id],
    queryFn: () => fetchRecord<TargetDetails>(endpoint),
    enabled: Boolean(id),
    refetchInterval: session ? false : targetType === 'AssessmentTest' ? 30_000 : false,
  })

  const startAttempt = useMutation({
    mutationFn: () =>
      submitData<StartedAttempt>('/attempts/start', { targetType, targetId: id }),
    onSuccess: (response) => {
      const started = response.data
      if (started.completed === true) {
        const resultId = started.result?.attempt._id ?? started.attemptId
        if (resultId) navigate(`/results/${resultId}`, { replace: true })
        else toast.error('The completed attempt could not be opened.')
        return
      }
      submitted.current = false
      setSession(started)
      setAnswers(started.answers)
      latestAnswers.current = started.answers
      setReviewQuestions([])
      setActiveQuestion(0)
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  const submitAttempt = useMutation({
    mutationFn: async (finalAnswers: number[]) => {
      await saveQueue.current.catch(() => undefined)
      return submitData<SubmissionResult>(`/attempts/${session?.attemptId}/submit`, {
        answers: finalAnswers,
      })
    },
    onSuccess: (response) => {
      submitted.current = true
      navigate(`/results/${response.data.attempt._id}`, { replace: true })
    },
    onError: (error) => {
      submitted.current = false
      toast.error(getApiError(error))
    },
  })

  useEffect(() => {
    latestAnswers.current = answers
  }, [answers])

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => {
      if (submitted.current) return
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          const response = await updateData<{ completed: boolean; result?: SubmissionResult }>(
            `/attempts/${session.attemptId}/answers`,
            { answers },
          )
          if (response.data.completed) {
            submitted.current = true
            const resultId = response.data.result?.attempt._id
            if (resultId) navigate(`/results/${resultId}`, { replace: true })
            return
          }
        })
        .catch((error: unknown) => {
          toast.error(getApiError(error))
        })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [answers, navigate, session])

  useEffect(() => {
    if (!session) return
    const updateRemaining = () => {
      const seconds = Math.max(
        0,
        Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
      )
      setRemainingSeconds((previous) => (previous === seconds ? previous : seconds))
      if (seconds === 0 && !submitted.current && !submitAttempt.isPending) {
        submitted.current = true
        submitAttempt.mutate(latestAnswers.current)
      }
    }
    updateRemaining()
    const timer = window.setInterval(updateRemaining, 1000)
    return () => window.clearInterval(timer)
  }, [session, submitAttempt])

  useEffect(() => {
    if (!session) return
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    const warnOnTabSwitch = () => {
      if (document.visibilityState === 'hidden') {
        toast('Your timed assessment is still running.', { icon: '⏱️' })
      }
    }
    window.addEventListener('beforeunload', warnBeforeLeaving)
    document.addEventListener('visibilitychange', warnOnTabSwitch)
    return () => {
      window.removeEventListener('beforeunload', warnBeforeLeaving)
      document.removeEventListener('visibilitychange', warnOnTabSwitch)
    }
  }, [session])

  if (!id) {
    return (
      <AssessmentError error={new Error('The assessment link is missing its ID.')} />
    )
  }
  if (metadataQuery.isPending) return <LoadingCards label="Loading assessment details" />
  if (metadataQuery.isError) return <AssessmentError error={metadataQuery.error} />

  const metadata = metadataQuery.data
  const scheduledAt = metadata.scheduledAt
  const startLabel = targetType === 'AssessmentTest' ? 'Start Assessment' : 'Start Quiz'
  const currentQuestion = session?.questions[activeQuestion]
  const unanswered = answers.filter((answer) => answer < 0).length

  if (!session) {
    const available =
      targetType === 'Quiz' || metadata.isAvailable === true
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
          to={targetType === 'Quiz' ? '/student/quizzes' : '/student/tests'}
        >
          <ArrowLeft size={15} /> Back to {targetType === 'Quiz' ? 'quizzes' : 'tests'}
        </Link>
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-brand-deep via-brand-dark to-brand p-6 text-white sm:p-9">
            <Badge tone={available ? 'green' : 'blue'}>
              {available ? 'Ready when you are' : 'Upcoming assessment'}
            </Badge>
            <h1 className="mt-5 text-2xl font-bold sm:text-3xl">{metadata.name}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-violet-100/80">
              Work independently. Your answers are saved as you go, and the server submits your attempt when time expires.
            </p>
          </div>
          <div className="space-y-5 p-6 sm:p-8">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-brand-lavender/60 p-4">
                <p className="text-xs text-brand-muted">Questions</p>
                <p className="mt-1 font-bold text-brand-ink">{metadata.questionCount}</p>
              </div>
              <div className="rounded-xl bg-brand-lavender/60 p-4">
                <p className="text-xs text-brand-muted">Time limit</p>
                <p className="mt-1 font-bold text-brand-ink">
                  {metadata.duration ?? metadata.timeLimit} minutes
                </p>
              </div>
              <div className="rounded-xl bg-brand-lavender/60 p-4">
                <p className="text-xs text-brand-muted">Passing score</p>
                <p className="mt-1 font-bold text-brand-ink">
                  {targetType === 'AssessmentTest' ? 'Set by assessment' : '60%'}
                </p>
              </div>
            </div>
            {scheduledAt && (
              <p className="flex items-center gap-2 text-sm text-brand-muted">
                <CalendarDays aria-hidden="true" size={16} />
                Scheduled for {formattedDate(scheduledAt)}
              </p>
            )}
            {!available && (
              <NoticeCard
                description="This page checks availability automatically."
                title="This assessment opens at its scheduled time"
                variant="info"
              />
            )}
            {metadata.maxAttempts ? (
              <p className="text-xs text-brand-muted">Maximum attempts: {metadata.maxAttempts}</p>
            ) : null}
            <Button
              disabled={!available || startAttempt.isPending}
              onClick={() => startAttempt.mutate()}
            >
              {startAttempt.isPending ? 'Preparing assessment…' : startLabel}
              {!startAttempt.isPending && <ArrowRight aria-hidden="true" size={16} />}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden" padding="none" motion={false}>
        <header className="flex flex-col justify-between gap-4 bg-gradient-to-r from-brand-deep to-brand p-5 text-white sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-200">
              {targetType === 'AssessmentTest' ? 'Timed assessment' : 'Timed quiz'}
            </p>
            <h1 className="mt-2 text-xl font-bold sm:text-2xl">{session.targetName}</h1>
            <p className="mt-1 text-sm text-violet-100/75">
              {session.questions.length} questions · Answers autosave
            </p>
          </div>
          <div
            aria-label={`Time remaining ${clockLabel(remainingSeconds)}`}
            className={`flex items-center gap-2 self-start rounded-xl border px-4 py-3 font-mono text-lg font-bold sm:self-auto ${remainingSeconds <= 60 ? 'border-red-300/50 bg-red-500/20 text-red-100' : 'border-white/15 bg-white/10 text-white'}`}
            role="timer"
          >
            <Clock3 aria-hidden="true" size={18} />
            {clockLabel(remainingSeconds)}
          </div>
        </header>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-brand">
              Question {activeQuestion + 1} of {session.questions.length}
            </p>
            <Button
              onClick={() =>
                setReviewQuestions((current) =>
                  current.includes(activeQuestion)
                    ? current.filter((index) => index !== activeQuestion)
                    : [...current, activeQuestion],
                )
              }
              variant="secondary"
            >
              <Flag
                aria-hidden="true"
                className={reviewQuestions.includes(activeQuestion) ? 'fill-amber-400 text-amber-600' : ''}
                size={15}
              />
              {reviewQuestions.includes(activeQuestion) ? 'Marked for review' : 'Mark for review'}
            </Button>
          </div>
          <h2 className="mt-5 text-lg font-bold leading-7 text-brand-ink sm:text-xl">
            {currentQuestion?.text}
          </h2>
          <fieldset className="mt-6 space-y-3">
            <legend className="sr-only">Choose one answer</legend>
            {currentQuestion?.options.map((option, optionIndex) => (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${answers[activeQuestion] === optionIndex ? 'border-brand bg-violet-50 ring-1 ring-brand/20' : 'border-brand-border hover:bg-brand-lavender/40'}`}
                key={`${activeQuestion}-${optionIndex}`}
              >
                <input
                  checked={answers[activeQuestion] === optionIndex}
                  className="mt-1 h-4 w-4 border-brand-border text-brand focus:ring-brand"
                  name={`question-${activeQuestion}`}
                  onChange={() =>
                    setAnswers((current) =>
                      current.map((answer, index) => (index === activeQuestion ? optionIndex : answer)),
                    )
                  }
                  type="radio"
                />
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-lavender text-xs font-bold text-brand-dark">
                  {String.fromCharCode(65 + optionIndex)}
                </span>
                <span className="text-sm leading-6 text-brand-ink">{option}</span>
              </label>
            ))}
          </fieldset>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-brand-border pt-5">
            <Button
              disabled={activeQuestion === 0}
              onClick={() => setActiveQuestion((question) => Math.max(0, question - 1))}
              variant="secondary"
            >
              <ArrowLeft size={15} /> Previous
            </Button>
            {activeQuestion < session.questions.length - 1 ? (
              <Button
                onClick={() =>
                  setActiveQuestion((question) =>
                    Math.min(session.questions.length - 1, question + 1),
                  )
                }
              >
                Next <ArrowRight size={15} />
              </Button>
            ) : (
              <Button
                disabled={submitAttempt.isPending}
                onClick={() => {
                  if (unanswered && !window.confirm(`${unanswered} questions are unanswered. Submit anyway?`)) {
                    return
                  }
                  if (!submitted.current) {
                    submitted.current = true
                    submitAttempt.mutate([...answers])
                  }
                }}
              >
                {submitAttempt.isPending ? 'Submitting…' : 'Submit assessment'}
              </Button>
            )}
          </div>
        </Card>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="font-bold text-brand-ink">Question navigator</h2>
            <p className="mt-1 text-xs text-brand-muted">
              {answers.filter((answer) => answer >= 0).length} answered · {unanswered} unanswered
            </p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {session.questions.map((_question, index) => {
                const isMarked = reviewQuestions.includes(index)
                const isAnswered = answers[index] >= 0
                return (
                  <button
                    aria-current={activeQuestion === index ? 'step' : undefined}
                    aria-label={`Question ${index + 1}${isAnswered ? ', answered' : ', unanswered'}${isMarked ? ', marked for review' : ''}`}
                    className={`relative grid h-10 w-10 place-items-center rounded-lg border text-sm font-semibold ${activeQuestion === index ? 'border-brand bg-brand text-white' : isAnswered ? 'border-green-200 bg-green-50 text-green-800' : 'border-brand-border bg-white text-brand-muted'} ${isMarked ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                    key={index}
                    onClick={() => setActiveQuestion(index)}
                    type="button"
                  >
                    {index + 1}
                  </button>
                )
              })}
            </div>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold text-brand-ink">Autosave status</p>
            <p className="mt-2 flex items-center gap-2 text-xs text-brand-muted" role="status">
              <CheckCircle2 aria-hidden="true" className="text-brand-success" size={15} />
              Your answers are saved automatically.
            </p>
            <Button
              className="mt-4 w-full"
              disabled={submitAttempt.isPending}
              onClick={() => {
                if (!window.confirm('Submit this assessment now? You cannot change answers after submission.')) {
                  return
                }
                if (!submitted.current) {
                  submitted.current = true
                  submitAttempt.mutate([...answers])
                }
              }}
              variant="secondary"
            >
              Submit now
            </Button>
          </Card>
        </aside>
      </div>
    </div>
  )
}

export function AssessmentResultsPage() {
  const { attemptId = '' } = useParams()
  const [showDetails, setShowDetails] = useState(false)
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['assessment-result', attemptId],
    queryFn: () => fetchRecord<AttemptResult>(`/attempts/${attemptId}/result`),
    enabled: Boolean(attemptId),
  })
  const startAgain = useMutation({
    mutationFn: (result: AttemptResult) =>
      submitData<StartedAttempt>('/attempts/start', {
        targetType: result.targetType,
        targetId: result.targetId,
      }),
    onSuccess: (response, result) => {
      const started = response.data
      if (started.completed) {
        const newAttemptId = started.result?.attempt._id ?? started.attemptId
        if (newAttemptId) navigate(`/results/${newAttemptId}`)
        return
      }
      navigate(
        result.targetType === 'Quiz'
          ? `/student/quizzes/${result.targetId}`
          : `/test/${result.targetId}`,
      )
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  if (query.isPending) return <LoadingCards label="Loading quiz result" />
  if (query.isError) return <AssessmentError error={query.error} />
  const result = query.data

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="overflow-hidden">
        <div
          className={`px-6 py-9 text-center text-white sm:px-10 ${result.passed ? 'bg-gradient-to-br from-brand-deep via-brand-dark to-brand' : 'bg-gradient-to-br from-slate-800 to-slate-700'}`}
        >
          {result.passed ? (
            <Trophy aria-hidden="true" className="mx-auto text-amber-300" size={43} />
          ) : (
            <CircleAlert aria-hidden="true" className="mx-auto text-amber-200" size={43} />
          )}
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-violet-100/75">
            {result.targetType === 'Quiz' ? 'Quiz result' : 'Assessment result'}
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            {result.passed ? 'Congratulations!' : 'Assessment complete'}
          </h1>
          <p className="mt-2 text-sm text-white/80">{result.targetName}</p>
          <p className="mt-5 text-5xl font-extrabold tracking-tight sm:text-6xl">
            {result.percentage}%
          </p>
          <p className="mt-2 text-sm text-white/75">
            {result.passed
              ? `You passed the ${result.passMark}% requirement.`
              : `Passing score: ${result.passMark}%. Keep practicing and try again.`}
          </p>
        </div>
        <div className="grid divide-y divide-brand-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5 text-center">
            <p className="text-2xl font-bold text-green-700">{result.correct}</p>
            <p className="mt-1 text-xs font-medium text-brand-muted">Correct</p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl font-bold text-red-600">{result.incorrect}</p>
            <p className="mt-1 text-xs font-medium text-brand-muted">Incorrect</p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl font-bold text-brand-ink">{result.total}</p>
            <p className="mt-1 text-xs font-medium text-brand-muted">Total questions</p>
          </div>
        </div>
      </Card>

      {result.certificate && (
        <CertificateCard
          courseName={`${result.targetName} certificate`}
          credentialId={result.certificate.certificateId}
          downloadHref={`${api.defaults.baseURL}/certificates/${result.certificate.certificateId}/pdf`}
          headingAs="h2"
          issueDate={formattedDate(result.certificate.issuedAt)}
          status={{ label: 'Earned', tone: 'success' }}
          verifyHref={`/verify/${result.certificate.certificateId}`}
        />
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-brand-ink">Review your answers</h2>
            <p className="mt-1 text-sm text-brand-muted">
              Read each explanation to strengthen your understanding.
            </p>
          </div>
          <Button onClick={() => setShowDetails((visible) => !visible)} variant="secondary">
            {showDetails ? 'Hide Details' : 'View Details'}
          </Button>
        </div>
        {showDetails && (
          <div className="mt-5 space-y-4">
            {result.questions.map((question, index) => (
              <Card className="p-4 sm:p-5" key={index} padding="none" radius="compact">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-sm font-semibold leading-6 text-brand-ink">
                    Q{index + 1}. {question.text}
                  </h3>
                  <Badge tone={question.isCorrect ? 'green' : 'red'}>
                    {question.isCorrect ? 'Correct' : 'Incorrect'}
                  </Badge>
                </div>
                <p className="mt-3 text-sm text-brand-muted">
                  Your answer:{' '}
                  <span className="font-medium text-brand-ink">
                    {question.selectedIndex >= 0
                      ? question.options[question.selectedIndex]
                      : 'Not answered'}
                  </span>
                </p>
                {!question.isCorrect && (
                  <p className="mt-1 text-sm text-brand-muted">
                    Correct answer:{' '}
                    <span className="font-medium text-green-800">
                      {question.options[question.correctIndex]}
                    </span>
                  </p>
                )}
                {question.explanation && (
                  <p className="mt-3 rounded-lg bg-brand-lavender/60 p-3 text-sm leading-6 text-brand-dark">
                    {question.explanation}
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap justify-center gap-3">
        {result.canRetry ? (
          <Button
            disabled={startAgain.isPending}
            onClick={() => startAgain.mutate(result)}
          >
            {startAgain.isPending ? 'Preparing…' : 'Try Again'}
            <ArrowRight size={16} />
          </Button>
        ) : (
          <p className="self-center text-sm text-brand-muted">You have reached the attempt limit.</p>
        )}
        <Link
          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-lavender"
          to="/student"
        >
          Back to dashboard
        </Link>
      </div>
      <p className="text-center text-xs text-brand-muted">
        Submitted {formattedDate(result.submittedAt)} · Attempt {result.attemptsUsed}
        {result.maxAttempts ? ` of ${result.maxAttempts}` : ''}
      </p>
    </div>
  )
}
