import type {
  AgentRecord,
  ClosingCostBreakdown,
  CommissionPayer,
  ComplianceIssue,
  OutboundFeedFormat,
  PropertyRecord,
  TenantRecord,
  Wave1Region,
} from '../types.js'

export interface CountryDisclosure {
  code: string
  label: string
  value: string
  qrUrl?: string
}

export interface CountryPack {
  readonly region: Wave1Region
  readonly countryName: { en: string; ru: string }
  readonly defaultCurrency: string
  readonly supportedCurrencies: readonly string[]
  readonly defaultAreaUnit: 'sqm' | 'sqft'
  readonly defaultRoomCountDisplayMode: 'bedrooms' | 'post_soviet_total_rooms'
  readonly defaultAutoExpireDays: { sale: number; rent: number }
  readonly supportedOutboundFeeds: readonly OutboundFeedFormat[]
  readonly requiresConsentGateForAnalytics: boolean

  validateAlways(args: {
    property: PropertyRecord
    tenant: TenantRecord
  }): ComplianceIssue[]

  validatePublish(args: {
    property: PropertyRecord
    tenant: TenantRecord
    agent?: AgentRecord | null
  }): ComplianceIssue[]

  buildRegistryVerifyUrl(args: {
    property: PropertyRecord
  }): { label: string; url: string } | null

  calculateClosingCosts(args: {
    priceAmount: number
    currency: string
    transactionType: 'sale' | 'rent'
    commissionPayer: CommissionPayer
    options?: Record<string, string | number | boolean>
  }): ClosingCostBreakdown

  getPublicDisclosures(args: {
    property?: PropertyRecord
    tenant: TenantRecord
    agent?: AgentRecord | null
  }): CountryDisclosure[]
}

const BANNED_UNIVERSAL_PATTERNS: Array<{ regex: RegExp; code: string; message: string; statuteRef: string }> = [
  {
    regex: /nominee\s+(company|structure|shareholder|land)/i,
    code: 'BANNED_NOMINEE_SCHEME',
    message: 'Promoting nominee company land ownership structures is strictly prohibited.',
    statuteRef: 'Thailand FBA Sec. 36 / Indonesia Law 6/2011',
  },
  {
    regex: /guaranteed\s+(spanish\s+|portuguese\s+)?golden\s+visa/i,
    code: 'BANNED_GUARANTEED_GOLDEN_VISA',
    message: 'Guaranteed Golden Visa or residency claims are prohibited; abolished programs must not be advertised.',
    statuteRef: 'Spain Organic Law 1/2025 / Portugal Lei 56/2023',
  },
  {
    regex: /\b(whites?\s+only|no\s+families|no\s+children|christian\s+neighborhood)\b/i,
    code: 'FAIR_HOUSING_VIOLATION',
    message: 'Discriminatory demographic language is strictly prohibited.',
    statuteRef: 'US Fair Housing Act 42 U.S.C. § 3604',
  },
]

export function isValidHttpsUrl(value?: string): boolean {
  if (!value) return false
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function validateUniversalCompliance(property: PropertyRecord): ComplianceIssue[] {
  const issues: ComplianceIssue[] = []
  const combinedText = [
    property.title.en,
    property.title.ru ?? '',
    property.description.en,
    property.description.ru ?? '',
  ].join(' ')

  for (const rule of BANNED_UNIVERSAL_PATTERNS) {
    if (rule.regex.test(combinedText)) {
      issues.push({
        field: 'description',
        code: rule.code,
        message: rule.message,
        statuteRef: rule.statuteRef,
      })
    }
  }

  if (property.trustAndCadastre.registryVerifyUrl && !isValidHttpsUrl(property.trustAndCadastre.registryVerifyUrl)) {
    issues.push({
      field: 'trustAndCadastre.registryVerifyUrl',
      code: 'INVALID_REGISTRY_URL',
      message: 'Official registry verification URL must use a valid https:// scheme.',
      statuteRef: 'Security Policy / Safe URL Binding',
    })
  }

  if (property.priceDisplayMode !== 'call_for_price' && (property.priceAmount === null || property.priceAmount <= 0)) {
    issues.push({
      field: 'priceAmount',
      code: 'INVALID_PRICE',
      message: 'Price amount must be greater than zero unless priceDisplayMode is call_for_price.',
      statuteRef: 'Listing Pricing Integrity',
    })
  }

  if (property.interiorAreaSqm <= 0) {
    issues.push({
      field: 'interiorAreaSqm',
      code: 'INVALID_AREA',
      message: 'Canonical interior area (m²) must be greater than zero.',
      statuteRef: 'RESO DD 2.0 Canonical Units',
    })
  }

  return issues
}

export function resolveEffectiveAutoExpireDays(args: {
  property: PropertyRecord
  tenant: TenantRecord
  pack: CountryPack
}): number {
  const tx = args.property.transactionType
  return (
    args.property.trustAndCadastre.autoExpireDays ??
    args.tenant.legalConfig.autoExpireDays[tx] ??
    args.pack.defaultAutoExpireDays[tx]
  )
}
