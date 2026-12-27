import { Router } from 'express'
import { requireNavigation } from '../config/navigation.js'
import { listRolePermissions, updateRolePermissions } from '../controllers/roles.controller.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/async-handler.js'
import { validateBody } from '../middleware/validate.js'
import { updateRolePermissionsSchema } from '../validators/roles.validators.js'

const router = Router()
const superAdminOnly = [authenticate, authorizeRoles('SuperAdmin')]

router.get(
  '/',
  ...superAdminOnly,
  requireNavigation('adminUsers'),
  asyncHandler(listRolePermissions),
)
router.put(
  '/:role',
  ...superAdminOnly,
  requireNavigation('adminUsers'),
  validateBody(updateRolePermissionsSchema),
  asyncHandler(updateRolePermissions),
)

export default router
