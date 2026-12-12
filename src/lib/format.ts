import type {
  AppLocale,
  AreaUnit,
  LocalizedText,
  PropertyRecord,
  RoomCountDisplayMode,
} from '../core/types.js'

const USD_RATES: Record<string, number> = {
  USD: 1,
  AED: 3.6725,
  EUR: 0.92,
  GBP: 0.79,
  AMD: 388,
  TRY: 36.2,
  GEL: 2.74,
}

export function convertCurrency(amount: number, fromCurrency: string, toCurrency: string): number {
  if (fromCurrency === toCurrency) return amount
  const fromRate = USD_RATES[fromCurrency] ?? 1
  const toRate = USD_RATES[toCurrency] ?? 1
  const inUsd = amount / fromRate
  return Math.round(inUsd * toRate)
}

export function formatMoney(
  amount: number | null,
  currency: string,
  locale: AppLocale = 'en',
  displayMode: 'exact' | 'from' | 'call_for_price' = 'exact',
): string {
  if (displayMode === 'call_for_price' || amount === null) {
    return locale === 'ru' ? 'Цена по запросу' : 'Price Upon Request'
  }
  const formatted = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
  if (displayMode === 'from') {
    return locale === 'ru' ? `от ${formatted}` : `From ${formatted}`
  }
  return formatted
}

export function formatArea(sqm: number, unit: AreaUnit, locale: AppLocale = 'en'): string {
  if (unit === 'sqft') {
    const sqft = Math.round(sqm * 10.7639)
    return `${sqft.toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US')} sq ft`
  }
  return `${Math.round(sqm).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US')} ${locale === 'ru' ? 'м²' : 'm²'}`
}

export function formatRooms(
  property: Pick<PropertyRecord, 'bedrooms' | 'totalRooms'>,
  mode: RoomCountDisplayMode,
  locale: AppLocale,
): string {
  if (mode === 'post_soviet_total_rooms') {
    const total = property.totalRooms ?? property.bedrooms + 1
    return locale === 'ru' ? `${total}-комн.` : `${total}-room`
  }
  if (property.bedrooms === 0) {
    return locale === 'ru' ? 'Студия' : 'Studio'
  }
  return locale === 'ru' ? `${property.bedrooms} сп.` : `${property.bedrooms} bd`
}

export function formatBathrooms(full: number, partial: number, locale: AppLocale): string {
  const total = partial > 0 ? `${full}.${partial}` : `${full}`
  return locale === 'ru' ? `${total} с/у` : `${total} ba`
}

export function pickLocale(text: LocalizedText | undefined, locale: AppLocale): string {
  if (!text) return ''
  if (locale === 'ru' && text.ru) return text.ru
  return text.en
}

export function isSafeExternalHttpsUrl(url?: string): boolean {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export const UI_COPY = {
  en: {
    navCatalog: 'Properties',
    navCalculator: 'Closing Costs',
    navVault: 'Private Vault',
    navOps: 'Brokerage Ops',
    ctaUrban: 'Schedule Tour',
    ctaLuxury: 'Private Consultation',
    ctaSolo: 'Call Advisor',
    profileUrban: 'Urban Brokerage',
    profileLuxury: 'Luxury Editorial',
    profileSolo: 'Solo Advisor',
    allTypes: 'All Types',
    forSale: 'Buy',
    forRent: 'Rent',
    allTransactions: 'All',
    anyBeds: 'Any Rooms',
    drawArea: 'Draw Area',
    clearArea: 'Clear Polygon',
    applyingPolygon: 'Polygon Active',
    registrationOk: 'Address Reg. OK',
    officialContract: 'Official Contract',
    viewDetails: 'View Residence',
    offMarketVault: 'Off-Market Private Vault',
    verifiedRegistry: 'Official Registry',
    closingCostsTitle: 'All-In Closing Cost Calculator',
    floorPlanTab: 'Floor Plan',
    tour3dTab: '3D Virtual Tour',
    overviewTab: 'Overview & Compliance',
    load3dTour: 'Load Interactive 3D Tour',
    load3dNote: 'Zero external iframes loaded until you click.',
    scheduleViewing: 'Request Private Viewing',
    sendInquiry: 'Submit Inquiry',
    whatsappDirect: 'WhatsApp',
    telegramDirect: 'Telegram Bot',
    consentDisclaimer:
      'All tax, registry, and compliance calculations are informational brokerage tools and do not constitute legal or tax advice.',
  },
  ru: {
    navCatalog: 'Каталог',
    navCalculator: 'Калькулятор сделки',
    navVault: 'Закрытый каталог',
    navOps: 'Комплаенс и фиды',
    ctaUrban: 'Записаться на просмотр',
    ctaLuxury: 'Приватная консультация',
    ctaSolo: 'Связаться с экспертом',
    profileUrban: 'Городское агентство',
    profileLuxury: 'Люкс / Бутик',
    profileSolo: 'Частный брокер',
    allTypes: 'Все типы',
    forSale: 'Покупка',
    forRent: 'Аренда',
    allTransactions: 'Все',
    anyBeds: 'Любые комнаты',
    drawArea: 'Обвести область',
    clearArea: 'Сбросить область',
    applyingPolygon: 'Фильтр по области',
    registrationOk: 'Регистрация / ВНЖ',
    officialContract: 'Офиц. договор',
    viewDetails: 'Открыть объект',
    offMarketVault: 'Закрытый Off-Market каталог',
    verifiedRegistry: 'Проверить в реестре',
    closingCostsTitle: 'Полный расчёт стоимости сделки (All-In)',
    floorPlanTab: 'Планировка',
    tour3dTab: '3D-тур',
    overviewTab: 'Обзор и проверка',
    load3dTour: 'Загрузить 3D-тур',
    load3dNote: 'Внешний плеер не загружается до клика (быстрая загрузка страницы).',
    scheduleViewing: 'Запросить просмотр',
    sendInquiry: 'Отправить заявку',
    whatsappDirect: 'WhatsApp',
    telegramDirect: 'Telegram-бот',
    consentDisclaimer:
      'Все расчёты налогов, сборов и проверок реестров носят информационный характер и не являются юридической или налоговой консультацией.',
  },
} as const
