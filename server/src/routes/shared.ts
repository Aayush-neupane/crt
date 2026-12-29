import type { Context } from 'hono'
import type { AppEnv } from '../auth'
import type { Config } from '../config'
import type { Db } from '../db'
import { buildSnapshot } from '../snapshot'

export interface Deps {
  db: Db
  config: Config
}

export function snapshotResponse(
  c: Context<AppEnv>,
  db: Db,
  orgId: string,
  extra: Record<string, unknown> = {},
  status: 200 | 201 = 200,
) {
  const snapshot = buildSnapshot(db, orgId)
  return c.json({ data: { snapshot, ...extra } }, status)
}
