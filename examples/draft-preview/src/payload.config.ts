import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { slateEditor } from '@payloadcms/richtext-slate'
import { fileURLToPath } from 'node:url'
import path from 'path'
import { buildConfig } from 'payload'

import { Pages } from './collections/Pages'
import { Users } from './collections/Users'
import { MainMenu } from './globals/MainMenu'
import { seed } from './migrations/seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const envDbUrl = process.env.DATABASE_URL || ''
const sqliteUrl = /^(file:|libsql:|https?:|wss?:)/i.test(envDbUrl)
  ? envDbUrl
  : `file:${path.resolve(dirname, '../payload.db')}`

// eslint-disable-next-line no-restricted-exports
export default buildConfig({
  admin: {
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Pages, Users],
  cors: [process.env.NEXT_PUBLIC_SERVER_URL || ''].filter(Boolean),
  csrf: [process.env.NEXT_PUBLIC_SERVER_URL || ''].filter(Boolean),
  db: sqliteAdapter({
    client: {
      url: sqliteUrl,
    },
    push: true,
  }),
  editor: slateEditor({}),
  globals: [MainMenu],
  graphQL: {
    schemaOutputFile: path.resolve(dirname, 'generated-schema.graphql'),
  },
  onInit: async (payload) => {
    try {
      const existingUsers = await payload.find({
        collection: 'users',
        limit: 1,
      })

      if (existingUsers.totalDocs === 0) {
        await seed(payload)
      }
    } catch (err) {
      payload.logger.warn(`Auto-seed skipped: ${err instanceof Error ? err.message : String(err)}`)
    }
  },
  secret: process.env.PAYLOAD_SECRET || 'dev-payload-secret-change-in-production',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
