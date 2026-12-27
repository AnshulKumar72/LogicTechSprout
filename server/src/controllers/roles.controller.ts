import type { Request, Response } from 'express'
import { Types } from 'mongoose'
import { AuditLog, RolePermission } from '../models/index.js'
import { roleSchema } from '../validators/roles.validators.js'

export async function listRolePermissions(_request: Request, response: Response) {
  const roles = await RolePermission.find().sort({ role: 1 }).lean()
  response.json({ success: true, data: roles, message: 'Role permissions loaded.' })
}

export async function updateRolePermissions(request: Request, response: Response) {
  const roleResult = roleSchema.safeParse(request.params.role)
  if (!roleResult.success) {
    response
      .status(400)
      .json({ success: false, data: null, message: 'The requested role is invalid.' })
    return
  }

  const role = roleResult.data
  const { permissions } = request.body as {
    permissions: Array<{
      resource: string
      create: boolean
      read: boolean
      update: boolean
      delete: boolean
    }>
  }

  const updatedRole = await RolePermission.findOneAndUpdate(
    { role },
    { $set: { permissions } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!updatedRole) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'Role permissions were not found.' })
    return
  }

  if (request.auth) {
    await AuditLog.create({
      actor: new Types.ObjectId(request.auth.userId),
      action: 'ROLE_PERMISSIONS_UPDATED',
      resource: 'roles',
      details: { role, permissionCount: permissions.length },
    })
  }

  response.json({ success: true, data: updatedRole, message: 'Role permissions updated.' })
}
