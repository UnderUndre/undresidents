import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

let cachedPayloadPromise: Promise<Payload> | null = null

export function getPayloadClient(): Promise<Payload> {
  if (!cachedPayloadPromise) {
    cachedPayloadPromise = getPayload({ config })
  }
  return cachedPayloadPromise
}
