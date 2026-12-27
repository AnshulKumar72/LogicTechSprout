import { SystemSetting } from '../models/index.js'

export type AuthPortal = 'Student' | 'Educator' | 'Recruiter'

export const authPortalSettingKeys: Record<AuthPortal, string> = {
  Student: 'studentPortalEnabled',
  Educator: 'educatorPortalEnabled',
  Recruiter: 'recruiterPortalEnabled',
}

export async function isAuthPortalEnabled(role: string) {
  const settingKey = Object.entries(authPortalSettingKeys).find(([portal]) => portal === role)?.[1]
  if (!settingKey) return true
  const setting = await SystemSetting.findOne({ key: settingKey }).lean()
  return setting?.value !== false
}
