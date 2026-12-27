import { randomBytes } from 'node:crypto'
import type { Request, RequestHandler, Response } from 'express'
import { isValidObjectId, type HydratedDocument } from 'mongoose'
import { z } from 'zod'
import { AssessmentTest, Attempt, Certificate, Quiz } from '../models/index.js'
import type { AssessmentQuestion, QuizShape, TestShape } from '../models/assessment.model.js'

type TargetType = 'AssessmentTest' | 'Quiz'
type TargetDocument = HydratedDocument<TestShape> | HydratedDocument<QuizShape>

const startSchema = z
  .object({
    targetType: z.enum(['AssessmentTest', 'Quiz']),
    targetId: z.string().refine(isValidObjectId, 'Choose a valid assessment.'),
  })
  .strict()
const answerListSchema = z.array(z.number().int().min(-1).max(3)).max(500)
const saveSchema = z.object({ answers: answerListSchema }).strict()
const submitSchema = z.object({ answers: answerListSchema.optional() }).strict()

function respond(response: Response, data: unknown, message: string, status = 200) {
  response.status(status).json({ success: true, data, message })
}

function fail(response: Response, status: number, message: string) {
  response.status(status).json({ success: false, data: null, message })
}

function durationMinutes(target: TargetDocument) {
  return 'duration' in target ? target.duration : target.timeLimit
}

function passingScore(targetType: TargetType, target: TargetDocument) {
  return targetType === 'AssessmentTest' && 'passingScore' in target ? target.passingScore : 60
}

function isAssignedToStudent(target: TargetDocument, userId: string) {
  return !('assignedUsers' in target) || !target.assignedUsers.length ||
    target.assignedUsers.some((assignedUser) => String(assignedUser) === userId)
}

async function findTarget(targetType: TargetType, targetId: string) {
  return targetType === 'AssessmentTest'
    ? AssessmentTest.findById(targetId)
    : Quiz.findById(targetId)
}

function safeQuestions(questions: AssessmentQuestion[]) {
  return questions.map(({ text, options }) => ({ text, options }))
}

function normalizedAnswers(answers: number[] | undefined, total: number) {
  return Array.from({ length: total }, (_, index) => {
    const answer = answers?.[index]
    return Number.isInteger(answer) && answer !== undefined && answer >= 0 && answer <= 3
      ? answer
      : -1
  })
}

function requestParam(request: Request, key: string) {
  const value = request.params[key]
  return typeof value === 'string' ? value : (value?.[0] ?? '')
}

function attemptView(
  attemptId: string,
  targetType: TargetType,
  target: TargetDocument,
  startedAt: Date,
  answers: number[] | undefined,
) {
  const duration = durationMinutes(target)
  return {
    attemptId,
    targetType,
    targetId: String(target._id),
    targetName: target.name,
    durationMinutes: duration,
    startedAt,
    expiresAt: new Date(startedAt.getTime() + duration * 60_000),
    questions: safeQuestions(target.questions),
    answers: normalizedAnswers(answers, target.questions.length),
  }
}

async function issueQuizCertificate(userId: string, quizId: string) {
  const existing = await Certificate.findOne({
    user: userId,
    type: 'Quiz',
    referenceId: quizId,
    revokedAt: { $exists: false },
  }).sort({ issuedAt: -1 })
  if (existing) return existing

  const year = new Date().getFullYear()
  const certificateId = `TS-${year}-${randomBytes(4).toString('hex').toUpperCase()}`
  return Certificate.create({
    user: userId,
    type: 'Quiz',
    referenceId: quizId,
    certificateId,
    template: 'quiz-completion',
  })
}

async function finalizeAttempt(
  userId: string,
  targetType: TargetType,
  target: TargetDocument,
  attemptId: string,
  answers: number[] | undefined,
) {
  const finalAnswers = normalizedAnswers(answers, target.questions.length)
  const correct = target.questions.reduce(
    (count, question, index) => count + Number(finalAnswers[index] === question.correctIndex),
    0,
  )
  const total = target.questions.length
  const percentage = total ? Math.round((correct / total) * 100) : 0
  const passMark = passingScore(targetType, target)
  const submittedAt = new Date()
  const attempt = await Attempt.findOneAndUpdate(
    { _id: attemptId, user: userId, submittedAt: { $exists: false } },
    {
      $set: {
        answers: finalAnswers,
        score: correct,
        percentage,
        correct,
        incorrect: total - correct,
        total,
        submittedAt,
      },
    },
    { new: true },
  )
  const savedAttempt =
    attempt ?? (await Attempt.findOne({ _id: attemptId, user: userId }).lean())
  if (!savedAttempt) return null

  const passed = savedAttempt.percentage >= passMark
  const certificate =
    targetType === 'Quiz' && passed
      ? await issueQuizCertificate(userId, String(target._id))
      : null
  return {
    attempt: savedAttempt,
    passed,
    passMark,
    targetName: target.name,
    targetType,
    targetId: String(target._id),
    certificate: certificate
      ? { certificateId: certificate.certificateId, issuedAt: certificate.issuedAt }
      : null,
  }
}

async function getOwnedAttempt(attemptId: string, userId: string) {
  if (!isValidObjectId(attemptId)) return null
  return Attempt.findOne({ _id: attemptId, user: userId })
}

export const listStudentTests: RequestHandler = async (request, response) => {
  const tests = await AssessmentTest.find({
    status: { $ne: 'Completed' },
    $or: [{ assignedUsers: { $size: 0 } }, { assignedUsers: request.auth!.userId }],
  })
    .sort({ scheduledAt: 1 })
    .lean()
  respond(
    response,
    tests.map((test) => ({
      id: String(test._id),
      name: test.name,
      scheduledAt: test.scheduledAt,
      duration: test.duration,
      status: test.status,
      questionCount: test.questions.length,
      isAvailable: new Date(test.scheduledAt).getTime() <= Date.now(),
    })),
    'Available assessments loaded.',
  )
}

export const getStudentTest: RequestHandler = async (request, response) => {
  const test = isValidObjectId(request.params.id)
    ? await AssessmentTest.findById(request.params.id)
    : null
  if (!test || test.status === 'Completed' || !isAssignedToStudent(test, request.auth!.userId)) {
    fail(response, 404, 'Assessment not found.')
    return
  }
  respond(
    response,
    {
      id: String(test._id),
      name: test.name,
      scheduledAt: test.scheduledAt,
      duration: test.duration,
      status: test.status,
      questionCount: test.questions.length,
      isAvailable: test.scheduledAt.getTime() <= Date.now(),
    },
    'Assessment details loaded.',
  )
}

export const listStudentQuizzes: RequestHandler = async (_request, response) => {
  const quizzes = await Quiz.find({ status: 'Published' })
    .sort({ updatedAt: -1 })
    .populate({ path: 'course', select: 'title' })
    .lean()
  respond(
    response,
    quizzes.map((quiz) => ({
      id: String(quiz._id),
      name: quiz.name,
      timeLimit: quiz.timeLimit,
      questionCount: quiz.questions.length,
      maxAttempts: quiz.maxAttempts ?? 0,
      course: quiz.course,
    })),
    'Published quizzes loaded.',
  )
}

export const getStudentQuiz: RequestHandler = async (request, response) => {
  const quiz = isValidObjectId(request.params.id)
    ? await Quiz.findOne({ _id: request.params.id, status: 'Published' })
    : null
  if (!quiz) {
    fail(response, 404, 'Quiz not found.')
    return
  }
  respond(
    response,
    {
      id: String(quiz._id),
      name: quiz.name,
      timeLimit: quiz.timeLimit,
      questionCount: quiz.questions.length,
      maxAttempts: quiz.maxAttempts ?? 0,
    },
    'Quiz details loaded.',
  )
}

export const startStudentAttempt: RequestHandler = async (request, response) => {
  const body = startSchema.parse(request.body)
  const target = await findTarget(body.targetType, body.targetId)
  if (!target || !target.questions.length) {
    fail(response, 404, 'This assessment is not available.')
    return
  }
  if (
    body.targetType === 'Quiz' &&
    target.status !== 'Published'
  ) {
    fail(response, 404, 'This quiz is not available.')
    return
  }
  if (
    body.targetType === 'AssessmentTest' &&
    (!isAssignedToStudent(target, request.auth!.userId) ||
      target.status === 'Completed')
  ) {
    fail(response, 404, 'This assessment is not available.')
    return
  }
  if (
    body.targetType === 'AssessmentTest' &&
    'scheduledAt' in target &&
    target.scheduledAt.getTime() > Date.now()
  ) {
    response.status(409).json({
      success: false,
      data: { scheduledAt: target.scheduledAt },
      message: 'This assessment has not opened yet.',
    })
    return
  }

  const userId = request.auth!.userId
  const active = await Attempt.findOne({
    user: userId,
    targetType: body.targetType,
    targetId: target._id,
    submittedAt: { $exists: false },
  }).sort({ startedAt: -1 })
  if (active) {
    const expiresAt = active.startedAt.getTime() + durationMinutes(target) * 60_000
    if (Date.now() >= expiresAt) {
      const result = await finalizeAttempt(
        userId,
        body.targetType,
        target,
        String(active._id),
        active.answers,
      )
      respond(response, { completed: true, result }, 'The expired attempt was submitted.')
      return
    }
    respond(
      response,
      {
        ...attemptView(String(active._id), body.targetType, target, active.startedAt, active.answers),
        completed: false,
      },
      'Your in-progress attempt was restored.',
    )
    return
  }

  const attemptsUsed = await Attempt.countDocuments({
    user: userId,
    targetType: body.targetType,
    targetId: target._id,
    submittedAt: { $exists: true },
  })
  const maxAttempts = target.maxAttempts ?? 0
  if (maxAttempts > 0 && attemptsUsed >= maxAttempts) {
    fail(response, 409, 'You have used all attempts allowed for this assessment.')
    return
  }

  const startedAt = new Date()
  const attempt = await Attempt.create({
    user: userId,
    targetType: body.targetType,
    targetId: target._id,
    answers: normalizedAnswers([], target.questions.length),
    total: target.questions.length,
    startedAt,
  })
  respond(
    response,
    {
      ...attemptView(String(attempt._id), body.targetType, target, startedAt, attempt.answers),
      completed: false,
    },
    'Assessment attempt started.',
    201,
  )
}

export const getStudentAttempt: RequestHandler = async (request, response) => {
  const attempt = await getOwnedAttempt(requestParam(request, 'id'), request.auth!.userId)
  if (!attempt) {
    fail(response, 404, 'Attempt not found.')
    return
  }
  const target = await findTarget(attempt.targetType, String(attempt.targetId))
  if (!target) {
    fail(response, 404, 'The assessment for this attempt no longer exists.')
    return
  }
  const expiresAt = attempt.startedAt.getTime() + durationMinutes(target) * 60_000
  if (!attempt.submittedAt && Date.now() >= expiresAt) {
    const result = await finalizeAttempt(
      request.auth!.userId,
      attempt.targetType,
      target,
      String(attempt._id),
      attempt.answers,
    )
    respond(response, { completed: true, result }, 'The expired attempt was submitted.')
    return
  }
  if (attempt.submittedAt) {
    respond(response, { completed: true, attemptId: String(attempt._id) }, 'Attempt is complete.')
    return
  }
  respond(
    response,
    {
      ...attemptView(
        String(attempt._id),
        attempt.targetType,
        target,
        attempt.startedAt,
        attempt.answers,
      ),
      completed: false,
    },
    'Attempt loaded.',
  )
}

export const saveStudentAttemptAnswers: RequestHandler = async (request, response) => {
  const { answers } = saveSchema.parse(request.body)
  const attempt = await getOwnedAttempt(requestParam(request, 'id'), request.auth!.userId)
  if (!attempt) {
    fail(response, 404, 'Attempt not found.')
    return
  }
  if (attempt.submittedAt) {
    fail(response, 409, 'This attempt has already been submitted.')
    return
  }
  const target = await findTarget(attempt.targetType, String(attempt.targetId))
  if (!target || answers.length !== target.questions.length) {
    fail(response, 400, 'Answers must include one entry per question.')
    return
  }
  const expiresAt = attempt.startedAt.getTime() + durationMinutes(target) * 60_000
  if (Date.now() >= expiresAt) {
    const result = await finalizeAttempt(
      request.auth!.userId,
      attempt.targetType,
      target,
      String(attempt._id),
      attempt.answers,
    )
    respond(response, { completed: true, result }, 'The expired attempt was submitted.')
    return
  }
  const savedAttempt = await Attempt.findOneAndUpdate(
    { _id: attempt._id, user: request.auth!.userId, submittedAt: { $exists: false } },
    { $set: { answers } },
    { new: true },
  )
  if (!savedAttempt) {
    fail(response, 409, 'This attempt has already been submitted.')
    return
  }
  respond(response, { completed: false, savedAt: new Date() }, 'Answers saved.')
}

export const submitStudentAttempt: RequestHandler = async (request, response) => {
  const body = submitSchema.parse(request.body)
  const attempt = await getOwnedAttempt(requestParam(request, 'id'), request.auth!.userId)
  if (!attempt) {
    fail(response, 404, 'Attempt not found.')
    return
  }
  const target = await findTarget(attempt.targetType, String(attempt.targetId))
  if (!target) {
    fail(response, 404, 'The assessment for this attempt no longer exists.')
    return
  }
  if (body.answers && body.answers.length !== target.questions.length) {
    fail(response, 400, 'Answers must include one entry per question.')
    return
  }
  const expiresAt = attempt.startedAt.getTime() + durationMinutes(target) * 60_000
  const isExpired = Date.now() >= expiresAt
  const result = await finalizeAttempt(
    request.auth!.userId,
    attempt.targetType,
    target,
    String(attempt._id),
    isExpired ? attempt.answers : (body.answers ?? attempt.answers),
  )
  if (!result) {
    fail(response, 404, 'Attempt not found.')
    return
  }
  respond(response, result, 'Your assessment has been scored.')
}

export const getStudentAttemptResult: RequestHandler = async (request, response) => {
  const attempt = await getOwnedAttempt(requestParam(request, 'id'), request.auth!.userId)
  if (!attempt) {
    fail(response, 404, 'Result not found.')
    return
  }
  const target = await findTarget(attempt.targetType, String(attempt.targetId))
  if (!target) {
    fail(response, 404, 'The assessment for this result no longer exists.')
    return
  }
  const expiresAt = attempt.startedAt.getTime() + durationMinutes(target) * 60_000
  if (!attempt.submittedAt && Date.now() < expiresAt) {
    fail(response, 409, 'This attempt is still in progress.')
    return
  }
  const result = await finalizeAttempt(
    request.auth!.userId,
    attempt.targetType,
    target,
    String(attempt._id),
    attempt.answers,
  )
  if (!result) {
    fail(response, 404, 'Result not found.')
    return
  }
  const details = target.questions.map((question, index) => ({
    text: question.text,
    options: question.options,
    selectedIndex: result.attempt.answers[index] ?? -1,
    correctIndex: question.correctIndex,
    isCorrect: result.attempt.answers[index] === question.correctIndex,
    explanation: question.explanation,
  }))
  const attemptsUsed = await Attempt.countDocuments({
    user: request.auth!.userId,
    targetType: attempt.targetType,
    targetId: attempt.targetId,
    submittedAt: { $exists: true },
  })
  const maxAttempts = target.maxAttempts ?? 0
  respond(
    response,
    {
      attemptId: String(result.attempt._id),
      targetType: result.targetType,
      targetId: result.targetId,
      targetName: result.targetName,
      score: result.attempt.score,
      percentage: result.attempt.percentage,
      correct: result.attempt.correct,
      incorrect: result.attempt.incorrect,
      total: result.attempt.total,
      submittedAt: result.attempt.submittedAt,
      passMark: result.passMark,
      passed: result.passed,
      certificate: result.certificate,
      attemptsUsed,
      maxAttempts,
      canRetry: maxAttempts === 0 || attemptsUsed < maxAttempts,
      questions: details,
    },
    'Assessment result loaded.',
  )
}
