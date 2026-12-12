import type { ComplianceIssue } from '../types.js'
import type { CountryPack } from './types.js'

export const amPack: CountryPack = {
  region: 'AM',
  countryName: { en: 'Armenia', ru: 'Армения' },
  defaultCurrency: 'USD',
  supportedCurrencies: ['USD', 'AMD', 'EUR'],
  defaultAreaUnit: 'sqm',
  defaultRoomCountDisplayMode: 'post_soviet_total_rooms',
  defaultAutoExpireDays: { sale: 45, rent: 30 },
  supportedOutboundFeeds: ['generic-regional.xml', 'generic-regional.json'],
  requiresConsentGateForAnalytics: false,

  validateAlways() {
    return []
  },

  validatePublish({ property }) {
    const issues: ComplianceIssue[] = []
    if (!property.trustAndCadastre.cadastralCode?.trim()) {
      issues.push({
        field: 'trustAndCadastre.cadastralCode',
        code: 'AM_MISSING_CADASTRE',
        message: 'Armenia E-Cadastre certificate code is required before publishing.',
        statuteRef: 'Cadastre Committee of the Republic of Armenia',
      })
    }
    if (property.propertyType !== 'land' && (!property.totalRooms || property.totalRooms < 1)) {
      issues.push({
        field: 'totalRooms',
        code: 'AM_MISSING_TOTAL_ROOMS',
        message: 'Total room count (post-Soviet standard) is required for Armenia residential listings.',
        statuteRef: 'Armenia Market Listing Standard',
      })
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (property.trustAndCadastre.registryVerifyUrl) {
      return { label: 'Verify on Armenia E-Cadastre', url: property.trustAndCadastre.registryVerifyUrl }
    }
    if (property.trustAndCadastre.cadastralCode) {
      return { label: 'Verify on e-cadastre.am', url: 'https://www.e-cadastre.am/' }
    }
    return null
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer }) {
    if (transactionType === 'rent') {
      const deposit = priceAmount
      const agencyFee = commissionPayer === 'tenant' ? Math.round(priceAmount * 0.5) : 0
      const items = [
        { key: 'deposit', label: 'Security Deposit (1 month)', amount: deposit, currency, rateDisplay: '1 mo' },
      ]
      if (agencyFee > 0) {
        items.push({ key: 'agency', label: 'Brokerage Fee', amount: agencyFee, currency, rateDisplay: '50% of 1 mo' })
      }
      const totalEstimatedFees = items.reduce((sum, item) => sum + item.amount, 0)
      return {
        propertyPrice: priceAmount,
        currency,
        items,
        totalEstimatedFees,
        allInTotal: priceAmount + totalEstimatedFees,
        commissionPayer,
        safePaymentChecklist: [
          'Verify landlord ownership certificate via e-cadastre.am before paying deposit.',
          'Sign a notarized or state-registered tenancy contract if address registration is needed.',
        ],
        disclaimer: 'Indicative Armenia rental onboarding figures.',
      }
    }

    const isAmd = currency === 'AMD'
    const cadastreFee = isAmd ? 52_000 : 135
    const notaryFee = isAmd ? 85_000 : 220
    const annualTaxEst = Math.round(priceAmount * 0.0025)
    const items = [
      { key: 'cadastre', label: 'E-Cadastre State Registration (Standard)', amount: cadastreFee, currency },
      { key: 'notary', label: 'Notarial Sale Deed Certification', amount: notaryFee, currency },
      { key: 'annual_tax', label: 'Est. Annual Property Tax (reference)', amount: annualTaxEst, currency, rateDisplay: '~0.25%/yr' },
    ]
    const totalEstimatedFees = cadastreFee + notaryFee
    return {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'Settlements in Armenia above statutory cash thresholds must pass through Armenian bank accounts in AMD.',
        'Request a same-day Unified Statement from the Cadastre Committee checking liens and arrests.',
        'Never hand cash deposits directly to an unverified agent.',
      ],
      disclaimer: 'Indicative Armenia Cadastre & notary fees; AMD settlement follows CBA official exchange rate.',
    }
  },

  getPublicDisclosures({ property, tenant }) {
    const list = []
    if (tenant.compliancePackConfig.armeniaCertNo) {
      list.push({
        code: 'AM_CERT',
        label: 'Agency Registration',
        value: tenant.compliancePackConfig.armeniaCertNo,
      })
    }
    if (property?.trustAndCadastre.cadastralCode) {
      list.push({
        code: 'AM_CADASTRE',
        label: 'Cadastre Certificate Code',
        value: property.trustAndCadastre.cadastralCode,
      })
    }
    return list
  },
}
