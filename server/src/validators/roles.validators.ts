import { z } from 'zod'

export const roleSchema = z.enum(['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'])

const permissionSchema = z
  .object({
    resource: z.string().trim().min(1).max(80),
    create: z.boolean(),
    read: z.boolean(),
    update: z.boolean(),
    delete: z.boolean(),
  })
  .strict()

export const updateRolePermissionsSchema = z
  .object({
    permissions: z.array(permissionSchema).max(100),
  })
  .strict()
  .superRefine(({ permissions }, context) => {
    const seen = new Set<string>()
    permissions.forEach((permission, index) => {
      if (seen.has(permission.resource)) {
        context.addIssue({
          code: 'custom',
          message: `Duplicate permission resource: ${permission.resource}`,
          path: ['permissions', index, 'resource'],
        })
      }
      seen.add(permission.resource)
    })
  })
