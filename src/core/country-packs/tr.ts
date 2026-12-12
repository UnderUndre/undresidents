import type { ComplianceIssue } from '../types.js'
import type { CountryPack } from './types.js'

export const trPack: CountryPack = {
  region: 'TR',
  countryName: { en: 'Turkey', ru: 'Турция' },
  defaultCurrency: 'USD',
  supportedCurrencies: ['USD', 'EUR', 'TRY'],
  defaultAreaUnit: 'sqm',
  defaultRoomCountDisplayMode: 'bedrooms',
  defaultAutoExpireDays: { sale: 45, rent: 30 },
  supportedOutboundFeeds: ['generic-regional.xml', 'generic-regional.json'],
  requiresConsentGateForAnalytics: true, // KVKK

  validateAlways({ property }) {
    const issues: ComplianceIssue[] = []
    if (
      property.transactionType === 'sale' &&
      property.commissionAndRelocation.commissionRatePercent !== undefined &&
      property.commissionAndRelocation.commissionRatePercent > 4.0
    ) {
      issues.push({
        field: 'commissionAndRelocation.commissionRatePercent',
        code: 'TR_COMMISSION_CAP_EXCEEDED',
        message: 'Turkey statutory real estate sale commission cannot exceed 4.0% (+ 20% KDV).',
        statuteRef: 'Taşınmaz Ticareti Hakkında Yönetmelik Art. 20',
      })
    }

    if (property.complianceMeta.trEidsExpiryDate) {
      const todayIso = new Date().toISOString().slice(0, 10)
      if (property.complianceMeta.trEidsExpiryDate < todayIso) {
        issues.push({
          field: 'complianceMeta.trEidsExpiryDate',
          code: 'TR_EIDS_EXPIRED',
          message: 'Turkey EİDS authorization expiry date is in the past.',
          statuteRef: 'Ticaret Bakanlığı EİDS v2.3',
        })
      }
    }

    return issues
  },

  validatePublish({ property, tenant }) {
    const issues: ComplianceIssue[] = []
    if (!tenant.compliancePackConfig.yetkiBelgesiNo?.trim()) {
      issues.push({
        field: 'tenant.compliancePackConfig.yetkiBelgesiNo',
        code: 'TR_MISSING_YETKI_BELGESI',
        message: 'Taşınmaz Ticareti Yetki Belgesi number is required for Turkish brokerages.',
        statuteRef: 'Taşınmaz Ticareti Yönetmeliği',
      })
    }
    if (!property.complianceMeta.trTasinmazNo?.trim()) {
      issues.push({
        field: 'complianceMeta.trTasinmazNo',
        code: 'TR_MISSING_TASINMAZ_NO',
        message: 'EİDS Taşınmaz Numarası is mandatory before publishing.',
        statuteRef: 'Ticaret Bakanlığı EİDS v2.3',
      })
    }
    if (property.complianceMeta.trEidsVerified !== true) {
      issues.push({
        field: 'complianceMeta.trEidsVerified',
        code: 'TR_EIDS_UNVERIFIED',
        message: 'Listing must hold verified EİDS (Elektronik İlan Doğrulama Sistemi) owner authorization.',
        statuteRef: 'Ticaret Bakanlığı EİDS v2.3',
      })
    }
    if (!property.complianceMeta.trTapuType) {
      issues.push({
        field: 'complianceMeta.trTapuType',
        code: 'TR_MISSING_TAPU_TYPE',
        message: 'Tapu type (Kat Mülkiyeti / Kat İrtifakı / Arsa Tapusu) must be declared.',
        statuteRef: 'TKGM Tapu Disclosure',
      })
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (property.trustAndCadastre.registryVerifyUrl) {
      return { label: 'Verify Parcel on TKGM Parsel Sorgu', url: property.trustAndCadastre.registryVerifyUrl }
    }
    return {
      label: 'Check Parcel on TKGM Parsel Sorgu',
      url: 'https://parselsorgu.tkgm.gov.tr/',
    }
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer }) {
    if (transactionType === 'rent') {
      const deposit = priceAmount
      const agencyFee = Math.round(priceAmount * 1.2) // 1 mo + 20% KDV cap
      return {
        propertyPrice: priceAmount,
        currency,
        items: [
          { key: 'deposit', label: 'Security Deposit (1 month)', amount: deposit, currency, rateDisplay: '1 mo' },
          { key: 'agency', label: 'Statutory Agency Cap (1 mo + 20% KDV)', amount: agencyFee, currency, rateDisplay: '1 mo + 20% KDV' },
        ],
        totalEstimatedFees: deposit + agencyFee,
        allInTotal: priceAmount + deposit + agencyFee,
        commissionPayer,
        safePaymentChecklist: [
          'Confirm neighborhood is not on the closed-district (kapalı mahalle) list before signing for Ikamet.',
          'Notarize lease agreement for Göç İdaresi residence permit submission.',
        ],
        disclaimer: 'Indicative Turkey rental onboarding figures; KVKK consent applies to analytics.',
      }
    }

    const tapuHarci = Math.round(priceAmount * 0.04)
    const donerSermaye = currency === 'TRY' ? 12_500 : 350
    const spkAppraisal = currency === 'TRY' ? 18_000 : 500
    const statutoryComm = Math.round(priceAmount * 0.02 * 1.2) // buyer side 2% + 20% KDV (4% total cap)

    const items = [
      { key: 'tapu_harci', label: 'Title Deed Transfer Tax (Tapu Harcı)', amount: tapuHarci, currency, rateDisplay: '4.0%' },
      { key: 'doner_sermaye', label: 'TKGM Döner Sermaye Fee', amount: donerSermaye, currency },
      { key: 'spk_appraisal', label: 'SPK Licensed Valuation & Sworn Translator', amount: spkAppraisal, currency },
      { key: 'agency_cap', label: 'Buyer Agency Share (Statutory Cap 4% total + 20% KDV)', amount: statutoryComm, currency, rateDisplay: '2% + 20% KDV' },
    ]
    const totalEstimatedFees = items.reduce((sum, item) => sum + item.amount, 0)
    return {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'Use Tapuda Güvenli Ödeme Sistemi (Takasbank / bank escrow) for Title Deed transfer.',
        'Foreign buyers require a DAB (Döviz Alım Belgesi) currency exchange certificate from a Turkish bank.',
        'Verify Kat Mülkiyeti & İskan (habitation certificate) and check closed-district Ikamet rules.',
      ],
      disclaimer:
        'Indicative Turkey closing costs. Statutory brokerage cap is 4% + 20% KDV on sales and 1 month + 20% KDV on rentals.',
    }
  },

  getPublicDisclosures({ property, tenant }) {
    const list = [
      {
        code: 'TR_YETKI',
        label: 'Yetki Belgesi No',
        value: tenant.compliancePackConfig.yetkiBelgesiNo ?? 'Unconfigured',
      },
    ]
    if (property?.complianceMeta.trTasinmazNo) {
      list.push({
        code: 'TR_EIDS',
        label: 'EİDS Verified Taşınmaz No',
        value: `${property.complianceMeta.trTasinmazNo} (Verified)`,
      })
    }
    if (property?.complianceMeta.trTapuType) {
      list.push({
        code: 'TR_TAPU',
        label: 'Tapu / İskan',
        value: `${property.complianceMeta.trTapuType} · İskan: ${property.complianceMeta.trIskanStatus ?? 'pending'}`,
      })
    }
    return list
  },
}
