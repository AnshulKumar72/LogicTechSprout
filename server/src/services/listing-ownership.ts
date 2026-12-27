import { Types } from 'mongoose'

export function listingOwnerScope(role: string, userId: string): Record<string, unknown> {
  return role === 'Recruiter' ? { createdBy: new Types.ObjectId(userId) } : {}
}

export function listingRecordFilter(
  role: string,
  userId: string,
  listingId: string,
): Record<string, unknown> {
  return { _id: listingId, ...listingOwnerScope(role, userId) }
}
