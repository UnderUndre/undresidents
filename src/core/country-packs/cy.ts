import type { ComplianceIssue } from '../types.js'
import type { CountryPack } from './types.js'

function calcCyprusTransferFee(price: number, withExemption: boolean): number {
  let fee = 0
  if (price <= 85_000) {
    fee = price * 0.03
  } else if (price <= 170_000) {
    fee = 85_000 * 0.03 + (price - 85_000) * 0.05
  } else {
    fee = 85_000 * 0.03 + 85_000 * 0.05 + (price - 170_000) * 0.08
  }
  return Math.round(withExemption ? fee * 0.5 : fee)
}

function calcCyprusStampDuty(price: number): number {
  if (price <= 5_000) return 0
  if (price <= 170_000) return Math.round((price - 5_000) * 0.0015)
  return Math.min(20_000, Math.round(165_000 * 0.0015 + (price - 170_000) * 0.002))
}

export const cyPack: CountryPack = {
  region: 'CY',
  countryName: { en: 'Cyprus', ru: 'Кипр' },
  defaultCurrency: 'EUR',
  supportedCurrencies: ['EUR', 'USD', 'GBP'],
  defaultAreaUnit: 'sqm',
  defaultRoomCountDisplayMode: 'bedrooms',
  defaultAutoExpireDays: { sale: 45, rent: 45 },
  supportedOutboundFeeds: ['kyero-v3.9.1.xml'],
  requiresConsentGateForAnalytics: true,

  validateAlways() {
    return []
  },

  validatePublish({ property, tenant }) {
    const issues: ComplianceIssue[] = []
    if (!tenant.compliancePackConfig.cyprusLicenseNo?.trim()) {
      issues.push({
        field: 'tenant.compliancePackConfig.cyprusLicenseNo',
        code: 'CY_MISSING_AGENCY_LICENSE',
        message: 'Licensed Cyprus Real Estate Agent registration number is mandatory under Law 71(I)/2010.',
        statuteRef: 'Cyprus Law 71(I)/2010',
      })
    }
    if (property.transactionType === 'sale') {
      if (!property.trustAndCadastre.titleDeedStatus) {
        issues.push({
          field: 'trustAndCadastre.titleDeedStatus',
          code: 'CY_MISSING_TITLE_DEED_STATUS',
          message: 'Title Deed encumbrance status must be declared on all Cyprus sale listings.',
          statuteRef: 'Cyprus Department of Lands & Surveys',
        })
      }
      if (!property.complianceMeta.cyTitleDeedRef?.trim()) {
        issues.push({
          field: 'complianceMeta.cyTitleDeedRef',
          code: 'CY_MISSING_TITLE_DEED_REF',
          message: 'Title Deed / Contract of Sale reference is required before publishing.',
          statuteRef: 'Cyprus Law 71(I)/2010',
        })
      }
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (property.trustAndCadastre.registryVerifyUrl) {
      return { label: 'Verify on Cyprus DLS Portal', url: property.trustAndCadastre.registryVerifyUrl }
    }
    if (property.trustAndCadastre.cadastralCode) {
      return {
        label: 'Check Parcel on Cyprus DLS',
        url: 'https://portal.dls.moi.gov.cy/',
      }
    }
    return null
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer, options }) {
    if (transactionType === 'rent') {
      const deposit = priceAmount
      return {
        propertyPrice: priceAmount,
        currency,
        items: [
          { key: 'deposit', label: 'Security Deposit (1 month)', amount: deposit, currency, rateDisplay: '1 mo' },
          { key: 'stamp', label: 'Tenancy Stamp Duty (est.)', amount: 45, currency },
        ],
        totalEstimatedFees: deposit + 45,
        allInTotal: priceAmount + deposit + 45,
        commissionPayer,
        safePaymentChecklist: [
          'Verify landlord Title Deed ownership before wiring deposit.',
          'Sign a written stamped tenancy contract for immigration/bank proof of address.',
        ],
        disclaimer: 'Indicative Cyprus rental onboarding cost.',
      }
    }

    const vatRegime = String(options?.cyVatRegime ?? 'vat_5_eligible')
    const stampDuty = calcCyprusStampDuty(priceAmount)
    const legalFee = Math.round(priceAmount * 0.01)
    const items = []

    if (vatRegime === 'vat_5_eligible') {
      const reducedBase = Math.min(priceAmount, 350_000)
      const standardBase = Math.max(0, priceAmount - 350_000)
      const vatAmount = Math.round(reducedBase * 0.05 + standardBase * 0.19)
      items.push({
        key: 'vat_5',
        label: 'Cyprus VAT (5% primary residence up to €350k)',
        amount: vatAmount,
        currency,
        rateDisplay: standardBase > 0 ? '5% / 19%' : '5.0%',
      })
    } else if (vatRegime === 'vat_19_standard') {
      items.push({
        key: 'vat_19',
        label: 'Cyprus Standard VAT (New Build)',
        amount: Math.round(priceAmount * 0.19),
        currency,
        rateDisplay: '19.0%',
      })
    } else {
      items.push({
        key: 'transfer_fee',
        label: 'DLS Transfer Fee (50% Resale Exemption)',
        amount: calcCyprusTransferFee(priceAmount, true),
        currency,
        rateDisplay: '3%/5%/8% × 50%',
      })
    }

    items.push(
      { key: 'stamp_duty', label: 'Contract Stamp Duty', amount: stampDuty, currency },
      { key: 'legal_fee', label: 'Independent Conveyancing Lawyer (est.)', amount: legalFee, currency, rateDisplay: '~1.0%' },
    )

    const totalEstimatedFees = items.reduce((sum, item) => sum + item.amount, 0)
    return {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'Run an independent Land Registry (DLS) search for developer bank memos before signing.',
        'Deposit Contract of Sale at District Land Office within 6 months for Specific Performance.',
        'Verify Cyprus Council of Real Estate Agents license number under Law 71(I)/2010.',
      ],
      disclaimer:
        'Indicative Cyprus VAT / DLS Transfer Fee calculation. Confirm 5% reduced VAT eligibility (130 m² / €350k threshold) with a licensed tax advisor.',
    }
  },

  getPublicDisclosures({ property, tenant }) {
    const list = [
      {
        code: 'CY_LICENSE',
        label: 'Cyprus Licensed Estate Agent (Law 71(I)/2010)',
        value: tenant.compliancePackConfig.cyprusLicenseNo ?? 'Unconfigured',
      },
    ]
    if (property?.complianceMeta.cyTitleDeedRef) {
      list.push({
        code: 'CY_TITLE_REF',
        label: 'Title Deed / DLS Ref',
        value: property.complianceMeta.cyTitleDeedRef,
      })
    }
    return list
  },
}
