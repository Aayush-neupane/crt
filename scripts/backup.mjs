import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const source = process.env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data', 'khatalaya.db')
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const dir = path.resolve(process.cwd(), 'backups')
mkdirSync(dir, { recursive: true })
const target = path.join(dir, `khatalaya-${stamp}.db`)

const db = new DatabaseSync(source)
try {
  const escaped = target.replace(/'/g, "''")
  db.exec(`VACUUM INTO '${escaped}'`)
  console.log(`Backup written to ${target}`)
} finally {
  db.close()
}
