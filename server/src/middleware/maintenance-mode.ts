import type { RequestHandler } from 'express'
import { SystemSetting } from '../models/system.model.js'

const availableDuringMaintenance = new Set([
  '/admin',
  '/roles',
  '/public/settings',
  '/auth/login',
  '/auth/logout',
  '/auth/me',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
])

export const maintenanceMode: RequestHandler = async (request, response, next) => {
  if (
    availableDuringMaintenance.has(request.path) ||
    request.path.startsWith('/admin/') ||
    request.path.startsWith('/roles/')
  ) {
    next()
    return
  }
  const setting = await SystemSetting.findOne({ key: 'maintenanceMode' }).lean()
  if (setting?.value === true) {
    response.status(503).json({
      success: false,
      data: null,
      message: 'TechSprout is temporarily unavailable for scheduled maintenance.',
    })
    return
  }
  next()
}
