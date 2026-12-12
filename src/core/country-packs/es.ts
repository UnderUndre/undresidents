import type { ComplianceIssue } from '../types.js'
import type { CountryPack } from './types.js'

const SPAIN_ITP_RATES: Record<string, number> = {
  valencia: 0.1,
  madrid: 0.06,
  andalucia: 0.07,
  catalonia: 0.1,
}

export const esPack: CountryPack = {
  region: 'ES',
  countryName: { en: 'Spain', ru: 'Испания' },
  defaultCurrency: 'EUR',
  supportedCurrencies: ['EUR', 'USD', 'GBP'],
  defaultAreaUnit: 'sqm',
  defaultRoomCountDisplayMode: 'bedrooms',
  defaultAutoExpireDays: { sale: 45, rent: 45 },
  supportedOutboundFeeds: ['kyero-v3.9.1.xml', 'idealista.json'],
  requiresConsentGateForAnalytics: true,

  validateAlways({ property }) {
    const issues: ComplianceIssue[] = []
    if (property.transactionType === 'rent' && property.commissionAndRelocation.commissionPayer === 'tenant') {
      issues.push({
        field: 'commissionAndRelocation.commissionPayer',
        code: 'ES_TENANT_FEE_ILLEGAL',
        message: 'Charging brokerage fees to long-term residential tenants is prohibited in Spain.',
        statuteRef: 'Spain RDL 29/2026 / Ley 12/2023',
      })
    }

    const combinedText = `${property.title.en} ${property.description.en} ${property.description.ru ?? ''}`
    if (/\bNRUA\b/i.test(combinedText)) {
      issues.push({
        field: 'description',
        code: 'ES_ANNULLED_NRUA_REFERENCE',
        message: 'References to the judicially annulled NRUA registry are disallowed; use regional VUT/HUT/VFT codes.',
        statuteRef: 'Tribunal Supremo Sentencia 620/2026',
      })
    }

    return issues
  },

  validatePublish({ property }) {
    const issues: ComplianceIssue[] = []
    if (!property.complianceMeta.esEnergyCertRating) {
      issues.push({
        field: 'complianceMeta.esEnergyCertRating',
        code: 'ES_MISSING_CEE',
        message: 'Energy Efficiency Certificate (CEE) rating is mandatory for Spanish property listings.',
        statuteRef: 'Spain RD 390/2021 CEE',
      })
    }
    if (property.complianceMeta.esShortTermRental && !property.complianceMeta.esRegionalTouristCode?.trim()) {
      issues.push({
        field: 'complianceMeta.esRegionalTouristCode',
        code: 'ES_MISSING_TOURIST_CODE',
        message: 'Short-term rentals in Spain require a valid regional license code (VUT / HUT / VFT).',
        statuteRef: 'Regional Tourist Housing Regulation',
      })
    }
    return issues
  },

  buildRegistryVerifyUrl({ property }) {
    if (property.trustAndCadastre.registryVerifyUrl) {
      return { label: 'Request Nota Simple (Registradores)', url: property.trustAndCadastre.registryVerifyUrl }
    }
    return {
      label: 'Verify via Colegio de Registradores',
      url: 'https://sede.registradores.org/',
    }
  },

  calculateClosingCosts({ priceAmount, currency, transactionType, commissionPayer, options }) {
    if (transactionType === 'rent') {
      const fianza = priceAmount
      return {
        propertyPrice: priceAmount,
        currency,
        items: [
          { key: 'fianza', label: 'Statutory Security Deposit (Fianza)', amount: fianza, currency, rateDisplay: '1 mo' },
          { key: 'agency', label: 'Tenant Agency Fee (Paid by Landlord)', amount: 0, currency, rateDisplay: '€0 (RDL 29/2026)' },
        ],
        totalEstimatedFees: fianza,
        allInTotal: priceAmount + fianza,
        commissionPayer: 'landlord',
        safePaymentChecklist: [
          'Verify landlord owns the property via Nota Simple before paying fianza.',
          'Under Spanish law, agency commission on residential rentals is paid by the landlord.',
        ],
        disclaimer: 'Indicative Spanish rental onboarding figures.',
      }
    }

    const isNewBuild = Boolean(options?.isNewBuild)
    const region = String(options?.esAutonomousCommunity ?? 'valencia')
    const itpRate = SPAIN_ITP_RATES[region] ?? 0.1
    const notaryRegistry = Math.round(priceAmount * 0.01)
    const items = []

    if (isNewBuild) {
      items.push(
        { key: 'iva', label: 'Spanish VAT (IVA — New Build)', amount: Math.round(priceAmount * 0.1), currency, rateDisplay: '10.0%' },
        { key: 'ajd', label: 'Stamp Duty (AJD)', amount: Math.round(priceAmount * 0.015), currency, rateDisplay: '1.5%' },
      )
    } else {
      items.push({
        key: 'itp',
        label: `Transfer Tax ITP (${region.charAt(0).toUpperCase() + region.slice(1)})`,
        amount: Math.round(priceAmount * itpRate),
        currency,
        rateDisplay: `${Math.round(itpRate * 100)}%`,
      })
    }

    items.push({
      key: 'notary_reg',
      label: 'Notary, Registro & Gestoría (est.)',
      amount: notaryRegistry,
      currency,
      rateDisplay: '~1.0%',
    })

    const totalEstimatedFees = items.reduce((sum, item) => sum + item.amount, 0)
    return {
      propertyPrice: priceAmount,
      currency,
      items,
      totalEstimatedFees,
      allInTotal: priceAmount + totalEstimatedFees,
      commissionPayer,
      safePaymentChecklist: [
        'Obtain a fresh Nota Simple from Registradores before paying Contrato de Arras.',
        'Obtain NIE and Spanish bank account prior to Notary Escritura signing.',
        'Note: Spanish real-estate Golden Visa was abolished under Organic Law 1/2025.',
      ],
      disclaimer: 'Indicative Spanish regional ITP / IVA + AJD estimate; confirm autonomous community brackets with an abogado.',
    }
  },

  getPublicDisclosures({ property }) {
    const list = []
    if (property?.complianceMeta.esEnergyCertRating) {
      list.push({
        code: 'ES_CEE',
        label: 'Energy Certificate (CEE)',
        value: `Class ${property.complianceMeta.esEnergyCertRating}`,
      })
    }
    if (property?.complianceMeta.esRegionalTouristCode) {
      list.push({
        code: 'ES_VUT',
        label: 'Regional Tourist Code',
        value: property.complianceMeta.esRegionalTouristCode,
      })
    }
    return list
  },
}
