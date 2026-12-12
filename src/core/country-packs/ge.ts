import type { ComplianceIssue } from '../types.js'
import type { CountryPack } from './types.js'

export const gePack: CountryPack = {
  region: 'GE',
  countryName: { en: 'Georgia', ru: 'Грузия' },
  defaultCurrency: 'USD',
  supportedCurrencies: ['USD', 'GEL', 'EUR'],
  defaultAreaUnit: 'sqm',
  defaultRoomCountDisplayMode: 'post_soviet_total_rooms',
  defaultAutoExpireDays: { sale: 45, rent: 30 },
  supportedOutboundFeeds: ['generic-regional.xml', 'generic-regional.json'],
  requiresConsentGateForAnalytics: false,

  validateAlways({ property }) {
    const issues: ComplianceIssue[] = []
    if (
      (property.propertyType === 'land' || property.propertyType === 'villa') &&
      property.trustAndCadastre.ownershipQuotaType !== 'non_agricultural_verified'
    ) {
      issues.push({
        field: 'trustAndCadastre.ownershipQuotaType',
        code: 'GE_NON_AGRI_REQUIRED',
        message: 'Foreign-eligible land or house sales in Georgia require non_agricultural_verified land status.',
        statuteRef: 'Georgia Organic Law on Agricultural Land Ownership',
      })
    }
    return issues
  },

  validatePublish({ property }) {
    const issues: ComplianceIssue[] = []
    if (!property.trustAndCadastre.cadastralCode?.trim()) {
      issues.push({
        field: 'trustAndCadastre.cadastralCode',
        code: 'GE_MISSING_NAPR_CODE',
        message: 'NAPR Public Registry Cadastral Code is required before publishing in Georgia.',
        statuteRef: 'NAPR Public Registry Georgia',
      })
    }
    if (!property.commissionAndRelocation.frameCondition) {
      issues.push({
        field: 'commissionAndRelocation.frameCondition',
        code: 'GE_MISSING_FRAME_CONDITION',
        message: 'Shell / finish condition (black_frame, white_frame, green_frame, turnkey, renovated) must be declared.',
        statuteRef: 'Georgia Relocator Transparency Standard',
      })
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (property.trustAndCadastre.registryVerifyUrl) {
      return { label: 'Verify Extract on NAPR (napr.gov.ge)', url: property.trustAndCadastre.registryVerifyUrl }
    }
    if (property.trustAndCadastre.cadastralCode) {
      return {
        label: 'Check Cadastral Extract on napr.gov.ge',
        url: 'https://napr.gov.ge/',
      }
    }
    return null
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer }) {
    if (transactionType === 'rent') {
      const deposit = priceAmount
      return {
        propertyPrice: priceAmount,
        currency,
        items: [
          { key: 'deposit', label: 'Security Deposit (First & Last Month Policy)', amount: deposit, currency, rateDisplay: '1 mo' },
        ],
        totalEstimatedFees: deposit,
        allInTotal: priceAmount + deposit,
        commissionPayer,
        safePaymentChecklist: [
          'Verify landlord name matches the NAPR Public Registry extract before paying deposit.',
          'Sign a bilingual EN/KA or RU/KA contract.',
        ],
        disclaimer: 'Indicative Georgia rental onboarding figures.',
      }
    }

    const isGel = currency === 'GEL'
    const naprFee = isGel ? 200 : 75
    const notaryTranslation = isGel ? 350 : 130
    const items = [
      { key: 'transfer_tax', label: 'Property Purchase Transfer Tax', amount: 0, currency, rateDisplay: '0%' },
      { key: 'napr_reg', label: 'NAPR Public Registry Registration (150–200 GEL)', amount: naprFee, currency },
      { key: 'notary', label: 'Bilingual Contract & Sworn Translation', amount: notaryTranslation, currency },
    ]
    const totalEstimatedFees = naprFee + notaryTranslation
    return {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'Download a fresh same-day NAPR extract checking mortgages, tax liens, or seizure flags.',
        'For land/houses, verify non-agricultural land status on the NAPR extract before deposit.',
        'Execute purchase via Public Service Hall with bank transfer receipt (avoid cash handoffs).',
      ],
      disclaimer: 'Georgia charges 0% real estate transfer tax; residency threshold is $150,000+ (not guaranteed, subject to Ministry review).',
    }
  },

  getPublicDisclosures({ property }) {
    const list = []
    if (property?.trustAndCadastre.cadastralCode) {
      list.push({
        code: 'GE_NAPR',
        label: 'NAPR Cadastral Code',
        value: property.trustAndCadastre.cadastralCode,
      })
    }
    if (property?.commissionAndRelocation.frameCondition) {
      list.push({
        code: 'GE_FRAME',
        label: 'Delivery Condition',
        value: property.commissionAndRelocation.frameCondition.replace('_', ' '),
      })
    }
    return list
  },
}
