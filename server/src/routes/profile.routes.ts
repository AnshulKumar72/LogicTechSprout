import { Router } from 'express'
import { getStudentProfile, updateStudentProfile } from '../controllers/student.controller.js'
import { requireNavigation } from '../config/navigation.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'

const router = Router()
router.use(authenticate, authorizeRoles('Student'), requireNavigation('studentProfile'))
router.get('/', getStudentProfile)
router.put('/', updateStudentProfile)

export default router
