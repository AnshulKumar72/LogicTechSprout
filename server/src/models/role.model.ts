import mongoose from 'mongoose'
import { model, Schema, type Model } from 'mongoose'
import type { UserRole } from '../types/auth.js'

export interface PermissionEntry {
  resource: string
  create: boolean
  read: boolean
  update: boolean
  delete: boolean
}

interface RolePermissionShape {
  role: UserRole
  permissions: PermissionEntry[]
}

const permissionSchema = new Schema<PermissionEntry>(
  {
    resource: { type: String, required: true },
    create: { type: Boolean, default: false },
    read: { type: Boolean, default: false },
    update: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
  },
  { _id: false },
)

const rolePermissionSchema = new Schema<RolePermissionShape>(
  {
    role: {
      type: String,
      enum: ['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'],
      unique: true,
      required: true,
    },
    permissions: { type: [permissionSchema], default: [] },
  },
  { timestamps: true },
)

export const RolePermission =
  (mongoose.models.RolePermission as Model<RolePermissionShape>) ??
  model<RolePermissionShape>('RolePermission', rolePermissionSchema)
