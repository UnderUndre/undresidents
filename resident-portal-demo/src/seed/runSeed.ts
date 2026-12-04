import { getPayload } from 'payload'

import config from '../payload.config'
import { seedDemoData } from './seed'

async function main() {
  const payload = await getPayload({ config })
  await seedDemoData(payload)
  process.stdout.write(JSON.stringify({ event: 'seed_completed' }) + '\n')
  process.exit(0)
}

main().catch((err) => {
  process.stderr.write(
    JSON.stringify({ event: 'seed_failed', error: err instanceof Error ? err.message : String(err) }) + '\n',
  )
  process.exit(1)
})
