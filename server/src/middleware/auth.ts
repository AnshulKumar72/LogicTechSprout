import { createHash, timingSafeEqual } from 'node:crypto'
import type { RequestHandler } from 'express'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { env } from '../config/env.js'
import { RolePermission } from '../models/role.model.js'
import { User } from '../models/user.model.js'
import type { AuthClaims, UserRole } from '../types/auth.js'

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function safeCompare(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

export const authenticate: RequestHandler = (request, response, next) => {
  const authorization = request.header('authorization')
  const accessToken = authorization?.startsWith('Bearer ')
    ? authorization.slice(7)
    : request.cookies?.techsproutAccess
  if (!accessToken) {
    response
      .status(401)
      .json({ success: false, data: null, message: 'Authentication is required.' })
    return
  }

  let claims: AuthClaims | null
  try {
    claims = getTokenClaims(jwt.verify(accessToken, env.JWT_ACCESS_SECRET))
  } catch {
    response
      .status(401)
      .json({ success: false, data: null, message: 'The access token is invalid or expired.' })
    return
  }
  if (!claims) {
    response
      .status(401)
      .json({ success: false, data: null, message: 'The access token is invalid.' })
    return
  }

  void User.findById(claims.userId)
    .select('email role status emailVerified')
    .then((user) => {
      if (
        !user ||
        user.status !== 'Active' ||
        user.emailVerified === false ||
        user.email !== claims.email ||
        user.role !== claims.role
      ) {
        response
          .status(401)
          .json({ success: false, data: null, message: 'This session is no longer active.' })
        return
      }
      request.auth = claims
      next()
    })
    .catch(next)
}

export function authorizeRoles(...roles: UserRole[]): RequestHandler {
  return (request, response, next) => {
    if (!request.auth) {
      response
        .status(401)
        .json({ success: false, data: null, message: 'Authentication is required.' })
      return
    }
    if (!roles.includes(request.auth.role)) {
      response
        .status(403)
        .json({ success: false, data: null, message: 'You do not have access to this resource.' })
      return
    }
    next()
  }
}

export function requirePermission(
  resource: string,
  action: 'create' | 'read' | 'update' | 'delete',
): RequestHandler {
  return async (request, response, next) => {
    const role = request.auth?.role
    if (!role) {
      response
        .status(401)
        .json({ success: false, data: null, message: 'Authentication is required.' })
      return
    }
    if (role === 'SuperAdmin') {
      next()
      return
    }

    try {
      const rolePermission = await RolePermission.findOne({ role }).lean()
      const permission = rolePermission?.permissions.find((entry) => entry.resource === resource)
      if (!permission?.[action]) {
        response
          .status(403)
          .json({ success: false, data: null, message: 'You do not have this permission.' })
        return
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function refreshTokenMatches(storedHash: string | undefined, token: string) {
  return Boolean(storedHash && safeCompare(storedHash, hashToken(token)))
}

export { hashToken }

export function getTokenClaims(decoded: string | JwtPayload): AuthClaims | null {
  if (
    typeof decoded === 'string' ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.email !== 'string' ||
    !['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'].includes(String(decoded.role))
  ) {
    return null
  }

  return {
    userId: decoded.sub,
    email: decoded.email,
    role: decoded.role as UserRole,
  }
}
