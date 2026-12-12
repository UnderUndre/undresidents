import { z } from 'zod'

export type Wave1Region = 'UAE' | 'CY' | 'ES' | 'AM' | 'TR' | 'GE'
export type Wave2Region = 'TH' | 'ME' | 'RS' | 'UK' | 'US' | 'CA' | 'AU'
export type MarketRegion = Wave1Region | Wave2Region

export type TenantProfile = 'urban_agency' | 'luxury' | 'solo_agent'
export type AppLocale = 'en' | 'ru'
export type AreaUnit = 'sqm' | 'sqft'
export type RoomCountDisplayMode = 'bedrooms' | 'post_soviet_total_rooms'

export type PropertyStatus = 'active' | 'pending' | 'sold' | 'rented' | 'off_market' | 'expired'
export type PropertyVisibility = 'public' | 'private_client'
export type TransactionType = 'sale' | 'rent'
export type PropertyType =
  | 'apartment'
  | 'villa'
  | 'townhouse'
  | 'penthouse'
  | 'commercial'
  | 'land'
  | 'new_build'

export type TitleDeedStatus =
  | 'issued_clean'
  | 'off_plan_escrow'
  | 'mortgage_release_required'
  | 'leasehold_registered'
  | 'separate_title_pending'

export type OwnershipQuotaType =
  | 'freehold_foreign'
  | 'freehold_local_only'
  | 'leasehold_30yr'
  | 'non_agricultural_verified'

export type CommissionPayer =
  | 'seller'
  | 'buyer'
  | 'split_50_50'
  | 'landlord'
  | 'tenant'
  | 'developer_0_buyer'

export type FrameCondition =
  | 'black_frame'
  | 'white_frame'
  | 'green_frame'
  | 'turnkey'
  | 'renovated'

export type OutboundFeedFormat =
  | 'bayut.xml'
  | 'propertyfinder.xml'
  | 'kyero-v3.9.1.xml'
  | 'idealista.json'
  | 'generic-regional.xml'
  | 'generic-regional.json'

export interface LocalizedText {
  en: string
  ru?: string
}

export interface TenantRecord {
  id: string
  slug: string
  name: string
  domains: string[]
  profile: TenantProfile
  demoMode: boolean
  marketRegion: Wave1Region
  defaultLocale: AppLocale
  enabledLocales: AppLocale[]
  defaultCurrency: string
  enabledCurrencies: string[]
  areaUnit: AreaUnit
  roomCountDisplayMode: RoomCountDisplayMode
  legalConfig: {
    entityName: string
    entityRegNumber: string
    ornNumber?: string
    complianceToolDisclaimerText: string
    gbpCanonicalAddress: string
    gbpPhoneE164: string
    autoExpireDays: { sale: number; rent: number }
  }
  compliancePackConfig: {
    cyprusLicenseNo?: string
    yetkiBelgesiNo?: string
    armeniaCertNo?: string
    esAutonomousCommunity?: 'valencia' | 'madrid' | 'andalucia' | 'catalonia'
  }
  messengersConfig: {
    whatsappE164: string
    telegramBotUsername: string
    viberE164?: string
  }
  crmProvider: 'bitrix24' | 'kommo' | 'fub' | 'webhook'
}

export interface AgentRecord {
  id: string
  tenantId: string
  slug: string
  fullName: string
  rank: 'leadership' | 'associate' | 'solo'
  verifiedLicenseId: string
  dldRegisteredPhone?: string
  phoneE164: string
  whatsappE164: string
  telegramHandle: string
  spokenLanguages: string[]
  specializationDistrict: string
  closedDealsCount: number
  volumeLabel: string
  bio: LocalizedText
  isActive: boolean
}

export interface PropertyRecord {
  id: string
  tenantId: string
  externalSource:
    | 'manual'
    | 'bayut'
    | 'propertyfinder'
    | 'kyero'
    | 'idealista'
    | 'generic_regional'
  externalId?: string
  listingKey: string
  slug: string
  title: LocalizedText
  description: LocalizedText
  status: PropertyStatus
  visibility: PropertyVisibility
  transactionType: TransactionType
  propertyType: PropertyType
  priceAmount: number | null
  priceCurrency: string
  priceDisplayMode: 'exact' | 'from' | 'call_for_price'
  bedrooms: number
  totalRooms?: number
  bathroomsFull: number
  bathroomsPartial: number
  interiorAreaSqm: number
  lotAreaSqm?: number
  location: { lng: number; lat: number }
  address: {
    countryCode: Wave1Region
    city: string
    district: string
    street: string
    hideStreetAddress?: boolean
  }
  heroImage: {
    url: string
    alt: LocalizedText
    width: number
    height: number
  }
  floorPlan?: {
    label: LocalizedText
    areaSqm: number
    roomsSummary: string
  }
  matterportId?: string
  lifestyleTags: string[]
  agentId: string
  trustAndCadastre: {
    cadastralCode?: string
    registryVerifyUrl?: string
    titleDeedStatus?: TitleDeedStatus
    ownershipQuotaType?: OwnershipQuotaType
    lastVerifiedAt: string
    autoExpireDays?: number
  }
  complianceMeta: {
    uaeTrakheesiPermit?: string
    uaeMadmounQrUrl?: string
    cyTitleDeedRef?: string
    cyVatRegime?: 'vat_5_eligible' | 'vat_19_standard' | 'resale_transfer_fee'
    esRegionalTouristCode?: string
    esEnergyCertRating?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'pending'
    esAutonomousCommunity?: 'valencia' | 'madrid' | 'andalucia' | 'catalonia'
    esShortTermRental?: boolean
    trTasinmazNo?: string
    trEidsVerified?: boolean
    trEidsExpiryDate?: string
    trTapuType?: 'kat_mulkiyeti' | 'kat_irtifaki' | 'arsa_tapusu'
    trIskanStatus?: 'issued' | 'pending'
    trClosedDistrictForIkamet?: boolean
  }
  commissionAndRelocation: {
    commissionPayer: CommissionPayer
    commissionRatePercent?: number
    commissionRateText: LocalizedText
    vatIncluded: boolean
    officialContractAvailable: boolean
    addressRegistrationSupported: boolean
    heatingType: string
    frameCondition?: FrameCondition
    residencyNote?: {
      eligibleFlag: boolean
      minThresholdAmount?: number
      lastCheckedDate: string
      mandatoryDisclaimer: LocalizedText
    }
  }
}

export interface ConsentArtifact {
  ip: string
  userAgent: string
  timestamp: string
  exactDisclosureTextHash: string
  tcpaWrittenConsent: boolean
  gdprMarketingConsent: boolean
  inboundEnquiryVerified: boolean
  originPageUrl: string
}

export interface LeadRecord {
  id: string
  tenantId: string
  type:
    | 'tour_request'
    | 'private_consultation'
    | 'valuation'
    | 'callback'
    | 'whatsapp_click'
    | 'telegram_click'
    | 'viber_click'
  contactName: string
  email?: string
  phoneE164?: string
  preferredTime?: string
  message?: string
  propertyId?: string
  agentId?: string
  utmParams?: Record<string, string>
  consentArtifact: ConsentArtifact
  crmSyncStatus: 'pending' | 'synced' | 'failed'
  crmExternalId?: string
  crmLastError?: string
  crmAttemptCount: number
  createdAt: string
  anonymizedAt?: string
}

export interface ComplianceIssue {
  field: string
  code: string
  message: string
  statuteRef: string
}

export interface ClosingCostLineItem {
  key: string
  label: string
  amount: number
  currency: string
  rateDisplay?: string
  note?: string
}

export interface ClosingCostBreakdown {
  propertyPrice: number
  currency: string
  items: ClosingCostLineItem[]
  totalEstimatedFees: number
  allInTotal: number
  commissionPayer: CommissionPayer
  safePaymentChecklist: string[]
  disclaimer: string
}

export const submitLeadSchema = z
  .object({
    tenantSlug: z.string().min(1).max(80),
    type: z.enum(['tour_request', 'private_consultation', 'valuation', 'callback']),
    contactName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name must be at most 120 characters'),
    email: z.string().trim().email('Invalid email format').optional().or(z.literal('')),
    phoneE164: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{6,14}$/, 'Phone must use E.164 format (e.g. +971501234567)')
      .optional()
      .or(z.literal('')),
    preferredTime: z.string().max(80).optional(),
    message: z.string().max(1500).optional(),
    propertyId: z.string().max(80).optional(),
    agentId: z.string().max(80).optional(),
    originPageUrl: z.string().min(1).max(500),
    utmParams: z.record(z.string(), z.string()).optional(),
    disclosureVersionId: z.string().min(1).max(60),
    tcpaWrittenConsent: z.boolean().default(false),
    gdprMarketingConsent: z.boolean().default(true),
    turnstileToken: z.string().min(1, 'Verification token is required'),
    honeypot: z.string().optional(),
  })
  .refine((data) => Boolean(data.email || data.phoneE164), {
    message: 'Either email or E.164 phone number is required',
    path: ['phoneE164'],
  })

export type SubmitLeadInput = z.infer<typeof submitLeadSchema>
