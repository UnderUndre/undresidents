/**
 * Phase 1 (Expand) Additive Migration + Reversible Down-Migration (Constitution Principle X)
 * Resolves analyze.md M1: explicit up() and down() rollback contract for idempotency_keys
 * and performance indexes on PostgreSQL 16.
 */

import type { MigrateDownArgs } from '@payloadcms/db-postgres'
import type { MigrateUpArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'

export interface SqlExecutor {
  execute: (statement: string) => Promise<unknown>
}

type MigrationArg = SqlExecutor | MigrateDownArgs | MigrateUpArgs

const runStatements = async (arg: MigrationArg, statements: readonly string[]): Promise<void> => {
  for (const stmt of statements) {
    if ('execute' in arg) {
      await arg.execute(stmt)
    } else {
      await arg.db.execute(sql.raw(stmt))
    }
  }
}

export const INITIAL_EXPAND_UP_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS idempotency_keys (
    key_hash VARCHAR(64) PRIMARY KEY,
    scope VARCHAR(128) NOT NULL,
    status_code INTEGER NOT NULL,
    response_json TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS idx_idempotency_expires ON idempotency_keys (expires_at);`,
]

export const INITIAL_EXPAND_DOWN_SQL: readonly string[] = [
  `DROP INDEX IF EXISTS idx_idempotency_expires;`,
  `DROP TABLE IF EXISTS idempotency_keys;`,
]

export async function up(arg: MigrationArg): Promise<void> {
  await runStatements(arg, INITIAL_EXPAND_UP_SQL)
}

export async function down(arg: MigrationArg): Promise<void> {
  await runStatements(arg, INITIAL_EXPAND_DOWN_SQL)
}
