import 'dotenv/config'
import { serve } from '@hono/node-server'
import { createApp } from './app'
import { loadConfig } from './config'
import { openDb } from './db'
import { scheduleDemoCleanup } from './routes/auth'

const config = loadConfig()
const db = openDb(config.databasePath)
const app = createApp({ db, config })
const cleanupTimer = scheduleDemoCleanup(db, config)

const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: process.env.HOST ?? '0.0.0.0',
  },
  (info) => {
    console.log(`[khatalaya] API listening on http://localhost:${info.port} (${config.nodeEnv})`)
    if (config.serveStatic) console.log(`[khatalaya] serving static app from ${config.staticRoot}`)
  },
)

let shuttingDown = false
function shutdown(signal: string) {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`[khatalaya] ${signal} received, shutting down`)
  clearInterval(cleanupTimer)
  server.close(() => {
    try {
      db.close()
    } catch {
      // ignore
    }
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 5000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

export { server, db, config, app }
