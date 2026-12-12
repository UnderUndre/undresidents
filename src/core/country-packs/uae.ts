import type { ClosingCostBreakdown, ComplianceIssue } from '../types.js'
import { isValidHttpsUrl, type CountryDisclosure, type CountryPack } from './types.js'

export const uaePack: CountryPack = {
  region: 'UAE',
  countryName: { en: 'UAE (Dubai)', ru: 'ОАЭ (Дубай)' },
  defaultCurrency: 'AED',
  supportedCurrencies: ['AED', 'USD', 'EUR'],
  defaultAreaUnit: 'sqft',
  defaultRoomCountDisplayMode: 'bedrooms',
  defaultAutoExpireDays: { sale: 45, rent: 30 },
  supportedOutboundFeeds: ['bayut.xml', 'propertyfinder.xml'],
  requiresConsentGateForAnalytics: false,

  validateAlways() {
    return []
  },

  validatePublish({ property, tenant, agent }) {
    const issues: ComplianceIssue[] = []
    if (!property.complianceMeta.uaeTrakheesiPermit?.trim()) {
      issues.push({
        field: 'complianceMeta.uaeTrakheesiPermit',
        code: 'UAE_MISSING_TRAKHEESI',
        message: 'Dubai DLD Trakheesi Permit number is mandatory before publishing.',
        statuteRef: 'DLD Trakheesi Regulation',
      })
    }
    if (!isValidHttpsUrl(property.complianceMeta.uaeMadmounQrUrl)) {
      issues.push({
        field: 'complianceMeta.uaeMadmounQrUrl',
        code: 'UAE_MISSING_MADMOUN_QR',
        message: 'Valid HTTPS DLD Madmoun QR verification URL is required.',
        statuteRef: 'DLD Madmoun QR Mandate',
      })
    }
    if (!tenant.legalConfig.ornNumber?.trim()) {
      issues.push({
        field: 'tenant.legalConfig.ornNumber',
        code: 'UAE_MISSING_ORN',
        message: 'Agency ORN (Office Registration Number) must be configured in tenant legal settings.',
        statuteRef: 'RERA Dubai Brokerage Law',
      })
    }
    if (!agent?.verifiedLicenseId?.trim()) {
      issues.push({
        field: 'agent.verifiedLicenseId',
        code: 'UAE_MISSING_BRN',
        message: 'Assigned listing broker must hold a verified RERA BRN license ID.',
        statuteRef: 'RERA Dubai Broker Registration',
      })
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (isValidHttpsUrl(property.complianceMeta.uaeMadmounQrUrl)) {
      return {
        label: 'Verify DLD Trakheesi / Madmoun Permit',
        url: property.complianceMeta.uaeMadmounQrUrl!,
      }
    }
    return null
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer, options }) {
    if (transactionType === 'rent') {
      const ejari = 220
      const deposit = Math.round(priceAmount * 0.05)
      const agencyFee = Math.round(priceAmount * 0.05 * 1.05)
      const totalEstimatedFees = ejari + deposit + agencyFee
      return {
        propertyPrice: priceAmount,
        currency,
        items: [
          { key: 'ejari', label: 'Ejari Registration', amount: ejari, currency },
          { key: 'deposit', label: 'Refundable Security Deposit', amount: deposit, currency, rateDisplay: '5%' },
          { key: 'agency', label: 'Brokerage Fee (incl. 5% VAT)', amount: agencyFee, currency, rateDisplay: '5% + VAT' },
        ],
        totalEstimatedFees,
        allInTotal: priceAmount + totalEstimatedFees,
        commissionPayer,
        safePaymentChecklist: [
          'Pay rent exclusively to the Title Deed owner or DLD-registered trustee account.',
          'Register tenancy in Dubai REST / Ejari before key handover.',
          'All callbacks require verified inbound inquiry audit proof (DLD Circular 02-2026).',
        ],
        disclaimer: 'Estimated Dubai rental onboarding fees; verify exact Ejari & utility deposits (DEWA/Chiller).',
      }
    }

    const dldFee = Math.round(priceAmount * 0.04)
    const titleDeedFee = 250
    const mapFee = 250
    const trusteeBase = priceAmount >= 500_000 ? 4000 : 2000
    const trusteeFee = Math.round(trusteeBase * 1.05) // 5% VAT
    const hasMortgage = Boolean(options?.hasMortgage)
    const loanAmount = Number(options?.loanAmount ?? Math.round(priceAmount * 0.75))
    const mortgageRegFee = hasMortgage ? Math.round(loanAmount * 0.0025) + 290 : 0
    const agencyFee = commissionPayer === 'buyer' ? Math.round(priceAmount * 0.02 * 1.05) : 0

    const items = [
      { key: 'dld_transfer', label: 'DLD Transfer Fee', amount: dldFee, currency, rateDisplay: '4.0%' },
      { key: 'title_deed', label: 'Title Deed Issuance', amount: titleDeedFee, currency },
      { key: 'map_fee', label: 'Knowledge / Map Issuance', amount: mapFee, currency },
      {
        key: 'trustee',
        label: 'DLD Registration Trustee (+ 5% VAT)',
        amount: trusteeFee,
        currency,
        rateDisplay: priceAmount >= 500_000 ? 'AED 4,000 + VAT' : 'AED 2,000 + VAT',
      },
    ]

    if (hasMortgage) {
      items.push({
        key: 'mortgage_reg',
        label: 'DLD Mortgage Registration (0.25% + AED 290)',
        amount: mortgageRegFee,
        currency,
        rateDisplay: '0.25% + 290',
      })
    }

    if (agencyFee > 0) {
      items.push({
        key: 'agency_fee',
        label: 'Buyer Agency Commission (+ 5% VAT)',
        amount: agencyFee,
        currency,
        rateDisplay: '2% + VAT',
      })
    }

    const totalEstimatedFees = items.reduce((sum, item) => sum + item.amount, 0)
    const breakdown: ClosingCostBreakdown = {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'For off-plan, wire installments strictly to the DLD-approved Escrow Account (verify in Dubai REST).',
        'For resale, execute transfer via Manager Cheque at an official DLD Registration Trustee office.',
        'Never transfer booking deposits to personal agent bank accounts or via Telegram links.',
      ],
      disclaimer:
        'Indicative Dubai DLD closing costs. Agency bears sole legal responsibility for Trakheesi permit and escrow accuracy.',
    }
    return breakdown
  },

  getPublicDisclosures({ property, tenant, agent }) {
    const disclosures: CountryDisclosure[] = [
      { code: 'UAE_ORN', label: 'RERA ORN', value: tenant.legalConfig.ornNumber ?? 'Unconfigured' },
    ]
    if (agent?.verifiedLicenseId) {
      disclosures.push({ code: 'UAE_BRN', label: 'Broker BRN', value: agent.verifiedLicenseId })
    }
    if (property?.complianceMeta.uaeTrakheesiPermit) {
      disclosures.push({
        code: 'UAE_TRAKHEESI',
        label: 'DLD Trakheesi Permit',
        value: property.complianceMeta.uaeTrakheesiPermit,
        qrUrl: property.complianceMeta.uaeMadmounQrUrl,
      })
    }
    return disclosures
  },
}
