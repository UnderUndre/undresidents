import type { AgentRecord, ComplianceIssue, PropertyRecord, TenantRecord, Wave1Region } from '../types.js'
import { amPack } from './am.js'
import { cyPack } from './cy.js'
import { esPack } from './es.js'
import { gePack } from './ge.js'
import { trPack } from './tr.js'
import { validateUniversalCompliance, type CountryPack } from './types.js'
import { uaePack } from './uae.js'

const WAVE1_PACKS: Record<Wave1Region, CountryPack> = {
  UAE: uaePack,
  CY: cyPack,
  ES: esPack,
  AM: amPack,
  TR: trPack,
  GE: gePack,
}

export const WAVE1_REGIONS: readonly Wave1Region[] = ['UAE', 'CY', 'ES', 'AM', 'TR', 'GE']

export function getCountryPack(region: Wave1Region): CountryPack {
  return WAVE1_PACKS[region]
}

export function validatePropertyCompliance(args: {
  property: PropertyRecord
  tenant: TenantRecord
  agent?: AgentRecord | null
}): { valid: boolean; issues: ComplianceIssue[] } {
  const pack = getCountryPack(args.tenant.marketRegion)
  const issues: ComplianceIssue[] = [
    ...validateUniversalCompliance(args.property),
    ...pack.validateAlways({ property: args.property, tenant: args.tenant }),
  ]

  if (args.property.status === 'active') {
    issues.push(
      ...pack.validatePublish({
        property: args.property,
        tenant: args.tenant,
        agent: args.agent,
      }),
    )
  }

  return { valid: issues.length === 0, issues }
}
