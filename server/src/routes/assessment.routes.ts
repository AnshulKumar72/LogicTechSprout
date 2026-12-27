import { Router } from 'express'
import {
  requireAssessmentNavigation,
  requireAttemptNavigation,
  requireNavigation,
} from '../config/navigation.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import {
  getStudentAttempt,
  getStudentAttemptResult,
  getStudentQuiz,
  getStudentTest,
  listStudentQuizzes,
  listStudentTests,
  saveStudentAttemptAnswers,
  startStudentAttempt,
  submitStudentAttempt,
} from '../controllers/assessment.controller.js'

const router = Router()
router.use('/tests', authenticate, authorizeRoles('Student'))
router.use('/quizzes', authenticate, authorizeRoles('Student'))
router.use('/attempts', authenticate, authorizeRoles('Student'))

router.get('/tests', requireNavigation('studentTests'), listStudentTests)
router.get('/tests/:id', requireNavigation('studentTests'), getStudentTest)
router.get('/quizzes', requireNavigation('studentQuizzes'), listStudentQuizzes)
router.get('/quizzes/:id', requireNavigation('studentQuizzes'), getStudentQuiz)
router.post('/attempts/start', requireAssessmentNavigation, startStudentAttempt)
router.patch('/attempts/:id/answers', requireAttemptNavigation, saveStudentAttemptAnswers)
router.get('/attempts/:id', requireAttemptNavigation, getStudentAttempt)
router.post('/attempts/:id/submit', requireAttemptNavigation, submitStudentAttempt)
router.get('/attempts/:id/result', requireAttemptNavigation, getStudentAttemptResult)

export default router
