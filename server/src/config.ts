import path from 'node:path'

export interface Config {
  nodeEnv: string
  port: number
  databasePath: string
  appOrigin: string
  allowedOrigins: string[]
  sessionDays: number
  cookieSecure: boolean
  bcryptRounds: number
  allowDemo: boolean
  demoPayments: boolean
  cbmsMode: 'demo' | 'http' | 'disabled'
  cbmsUrl: string
  cbmsApiKey: string
  webhookSecret: string
  serveStatic: boolean
  staticRoot: string
  demoRetentionHours: number
  adminEmails: string[]
  emailFrom: string
  resendApiKey: string
}

type EnvMap = Record<string, string | undefined>

export function loadConfig(env: EnvMap = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? 'development'
  const appOrigin = env.APP_ORIGIN ?? 'http://localhost:5174'
  const rawOrigins = env.ALLOWED_ORIGINS ?? appOrigin
  const allowedOrigins = rawOrigins
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  const dbPath = env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data', 'khatalaya.db')
  const cookieSecure =
    env.COOKIE_SECURE !== undefined
      ? env.COOKIE_SECURE === 'true'
      : appOrigin.startsWith('https://')
  const cbmsModeRaw = env.CBMS_MODE ?? 'demo'
  const cbmsMode = cbmsModeRaw === 'http' || cbmsModeRaw === 'disabled' ? cbmsModeRaw : 'demo'
  return {
    nodeEnv,
    port: Number(env.PORT ?? 8787),
    databasePath: dbPath,
    appOrigin,
    allowedOrigins,
    sessionDays: Number(env.SESSION_DAYS ?? 30),
    cookieSecure,
    bcryptRounds: Number(env.BCRYPT_ROUNDS ?? (nodeEnv === 'test' ? 4 : 12)),
    allowDemo: env.ALLOW_DEMO !== 'false',
    demoPayments: env.DEMO_PAYMENTS !== 'false',
    cbmsMode,
    cbmsUrl: env.CBMS_URL ?? '',
    cbmsApiKey: env.CBMS_API_KEY ?? '',
    webhookSecret: env.PAYMENT_WEBHOOK_SECRET ?? '',
    serveStatic: env.SERVE_STATIC !== 'false',
    staticRoot: env.STATIC_ROOT ?? path.resolve(process.cwd(), 'dist'),
    demoRetentionHours: Number(env.DEMO_RETENTION_HOURS ?? 24),
    adminEmails: (env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
    emailFrom: env.EMAIL_FROM ?? 'Khatalaya <hello@khatalaya.app>',
    resendApiKey: env.RESEND_API_KEY ?? '',
  }
}
