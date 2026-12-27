export function assertSeedAllowed(nodeEnv: string) {
  if (nodeEnv === 'production') {
    throw new Error('Demo seeding is disabled in production.')
  }
}
