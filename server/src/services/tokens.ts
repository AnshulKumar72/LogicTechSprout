import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import type { UserDocument } from '../models/user.model.js'

export function createAccessToken(user: UserDocument) {
  return jwt.sign({ email: user.email, role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: '15m',
  })
}

export function createRefreshToken(user: UserDocument) {
  return jwt.sign({ email: user.email, role: user.role }, env.JWT_REFRESH_SECRET, {
    subject: user.id,
    expiresIn: '7d',
  })
}
