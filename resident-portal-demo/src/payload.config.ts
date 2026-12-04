import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { fileURLToPath } from 'node:url'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { Announcements } from './collections/Announcements'
import { Contacts } from './collections/Contacts'
import { DemoTickets } from './collections/DemoTickets'
import { PilotRequests } from './collections/PilotRequests'
import { TelemetryEvents } from './collections/TelemetryEvents'
import { Users } from './collections/Users'
import { emitStructuredLog } from './lib/observability/metrics'
import { seedDemoData } from './seed/seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const databaseUri = (process.env.DATABASE_URI || '').trim()
const usePostgres = /^postgres(ql)?:\/\//i.test(databaseUri)

const dbAdapter = usePostgres
  ? postgresAdapter({
      pool: {
        connectionString: databaseUri,
      },
      push: process.env.NODE_ENV !== 'production',
    })
  : sqliteAdapter({
      client: {
        url: /^file:/i.test(databaseUri)
          ? databaseUri
          : `file:${path.resolve(dirname, '../payload.db')}`,
      },
      push: true,
    })

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Announcements, Contacts, DemoTickets, PilotRequests, TelemetryEvents],
  db: dbAdapter,
  graphQL: {
    disable: true,
  },
  onInit: async (payload) => {
    try {
      await seedDemoData(payload)
    } catch (err) {
      emitStructuredLog({
        level: 'warn',
        event: 'auto_seed_skipped',
        errorCode: err instanceof Error ? err.name : 'SEED_ERROR',
      })
    }
  },
  secret: process.env.PAYLOAD_SECRET || 'dev-resident-portal-secret-change-in-production',
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
