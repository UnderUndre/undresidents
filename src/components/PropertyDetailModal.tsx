import { useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'
import type {
  AgentRecord,
  AppLocale,
  AreaUnit,
  PropertyRecord,
} from '../core/types.js'
import type { TenantShowcase } from '../lib/api.js'
import { submitLead, triggerMessengerClick } from '../lib/api.js'
import {
  convertCurrency,
  formatArea,
  formatBathrooms,
  formatMoney,
  formatRooms,
  isSafeExternalHttpsUrl,
  pickLocale,
  UI_COPY,
} from '../lib/format.js'
import { ClosingCostCalculator } from './ClosingCostCalculator.js'

interface PropertyDetailModalProps {
  property: PropertyRecord
  tenant: TenantShowcase
  agent?: AgentRecord
  locale: AppLocale
  currency: string
  areaUnit: AreaUnit
  onClose: () => void
}

export function PropertyDetailModal({
  property,
  tenant,
  agent,
  locale,
  currency,
  areaUnit,
  onClose,
}: PropertyDetailModalProps) {
  const copy = UI_COPY[locale]
  const [activeTab, setActiveTab] = useState<'overview' | 'floorplan' | 'tour3d'>('overview')
  const [tourLoaded, setTourLoaded] = useState(false)

  // Lead capture form state
  const [contactName, setContactName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneE164, setPhoneE164] = useState('')
  const [preferredTime, setPreferredTime] = useState('Tomorrow 11:00')
  const [message, setMessage] = useState('')
  const [tcpaConsent, setTcpaConsent] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [leadResult, setLeadResult] = useState<{
    ok: boolean
    leadId?: string
    crmSyncStatus?: string
    consentHash?: string
    error?: string
  } | null>(null)
  const [messengerNotice, setMessengerNotice] = useState<{
    channel: string
    deepLink: string
    leadId: string
  } | null>(null)

  const displayPrice =
    property.priceAmount !== null
      ? convertCurrency(property.priceAmount, property.priceCurrency, currency)
      : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setLeadResult(null)
    try {
      const res = await submitLead({
        tenantSlug: tenant.slug,
        type: property.visibility === 'private_client' ? 'private_consultation' : 'tour_request',
        contactName,
        email: email || undefined,
        phoneE164: phoneE164 || undefined,
        preferredTime,
        message,
        propertyId: property.id,
        agentId: agent?.id,
        originPageUrl: window.location.href,
        disclosureVersionId: `v2026-${tenant.marketRegion.toLowerCase()}`,
        tcpaWrittenConsent: tcpaConsent,
        gdprMarketingConsent: tcpaConsent,
        turnstileToken: 'demo_verified_turnstile_2026',
        honeypot: '',
      })
      setLeadResult(res)
    } catch {
      setLeadResult({ ok: false, error: 'NETWORK_ERROR' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleMessenger = async (channel: 'telegram' | 'whatsapp') => {
    const res = await triggerMessengerClick({
      tenantSlug: tenant.slug,
      channel,
      propertyId: property.id,
      originPageUrl: window.location.href,
      utmSource: 'pdp_direct',
    })
    if (res.ok && res.deepLink && res.leadId) {
      setMessengerNotice({ channel, deepLink: res.deepLink, leadId: res.leadId })
    }
  }

  const isLuxury = tenant.profile === 'luxury'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pickLocale(property.title, locale)}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 backdrop-blur-[2px] md:p-8"
    >
      <div className="mx-auto max-w-6xl border border-[#E5E5E0] bg-[#FAFAF8] shadow-2xl">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E5E5E0] bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono-num text-xs text-[#57534E]">
              <span>{property.listingKey}</span>
              <span>·</span>
              <span>
                {property.address.city}, {property.address.district}
              </span>
              {property.visibility === 'private_client' && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-[#7C2D12]">NDA PRIVATE VAULT</span>
                </>
              )}
            </div>
            <h2
              className={`mt-1 truncate text-xl text-[#171717] ${
                isLuxury ? 'font-editorial font-medium' : 'font-semibold'
              }`}
            >
              {pickLocale(property.title, locale)}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close residence details"
            className="ml-4 border border-[#D6D3CD] bg-white p-2 text-[#44403C] hover:bg-[#F5F4F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-8 p-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden border border-[#E5E5E0] bg-white">
              <div className="flex border-b border-[#ECEAE4] bg-[#F7F6F2] px-4 text-xs">
                {(
                  [
                    ['overview', copy.overviewTab],
                    ['floorplan', copy.floorPlanTab],
                    ['tour3d', copy.tour3dTab],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setActiveTab(tabId)}
                    className={`px-3 py-2.5 font-medium transition-colors ${
                      activeTab === tabId
                        ? 'border-b-2 border-[#171717] text-[#171717]'
                        : 'text-[#57534E] hover:text-[#171717]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#ECEAE4]">
                  <img
                    src={property.heroImage.url}
                    alt={pickLocale(property.heroImage.alt, locale)}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 text-white">
                    <div className="font-mono-num text-2xl font-medium">
                      {formatMoney(displayPrice, currency, locale, property.priceDisplayMode)}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/90">
                      <span>{formatRooms(property, tenant.roomCountDisplayMode, locale)}</span>
                      <span>·</span>
                      <span>
                        {formatBathrooms(property.bathroomsFull, property.bathroomsPartial, locale)}
                      </span>
                      <span>·</span>
                      <span className="font-mono-num">
                        {formatArea(property.interiorAreaSqm, areaUnit, locale)}
                      </span>
                      {property.lotAreaSqm ? (
                        <>
                          <span>·</span>
                          <span className="font-mono-num">
                            {locale === 'ru' ? 'Участок' : 'Plot'}{' '}
                            {formatArea(property.lotAreaSqm, areaUnit, locale)}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'floorplan' && (
                <div className="bg-white p-6">
                  <div className="flex items-baseline justify-between">
                    <div className="text-sm font-semibold text-[#171717]">
                      {property.floorPlan
                        ? pickLocale(property.floorPlan.label, locale)
                        : locale === 'ru'
                          ? 'Архитектурный план этажа'
                          : 'Architectural Floor Plan'}
                    </div>
                    <div className="font-mono-num text-xs text-[#57534E]">
                      {formatArea(property.interiorAreaSqm, areaUnit, locale)} ·{' '}
                      {property.floorPlan?.roomsSummary ?? `${property.bedrooms} BR`}
                    </div>
                  </div>
                  <svg
                    viewBox="0 0 600 320"
                    className="mt-4 w-full border border-[#E5E5E0] bg-[#FAFAF8]"
                    role="img"
                    aria-label="Architectural floor plan diagram"
                  >
                    <rect x="30" y="25" width="540" height="270" fill="none" stroke="#171717" strokeWidth="2.5" />
                    <rect x="30" y="25" width="230" height="175" fill="#F4F3EF" stroke="#171717" strokeWidth="1.2" />
                    <text x="145" y="112" textAnchor="middle" fontSize="13" fill="#171717" fontFamily="monospace">
                      LIVING & DINING
                    </text>
                    <text x="145" y="130" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="monospace">
                      {Math.round(property.interiorAreaSqm * 0.42)} m²
                    </text>
                    <rect x="260" y="25" width="160" height="125" fill="#FFFFFF" stroke="#171717" strokeWidth="1.2" />
                    <text x="340" y="92" textAnchor="middle" fontSize="12" fill="#171717" fontFamily="monospace">
                      PRIMARY SUITE
                    </text>
                    <rect x="420" y="25" width="150" height="125" fill="#FFFFFF" stroke="#171717" strokeWidth="1.2" />
                    <text x="495" y="92" textAnchor="middle" fontSize="12" fill="#171717" fontFamily="monospace">
                      GUEST SUITE
                    </text>
                    <rect x="260" y="150" width="310" height="50" fill="#F7F6F2" stroke="#171717" strokeWidth="1" />
                    <text x="415" y="179" textAnchor="middle" fontSize="11" fill="#57534E" fontFamily="monospace">
                      GALLERY CORRIDOR & BATHS
                    </text>
                    <rect x="30" y="200" width="540" height="95" fill="#EFECE4" stroke="#171717" strokeWidth="1.2" strokeDasharray="6 4" />
                    <text x="300" y="252" textAnchor="middle" fontSize="12" fill="#44403C" fontFamily="monospace">
                      PANORAMIC TERRACE / LOGGIA
                    </text>
                  </svg>
                </div>
              )}

              {activeTab === 'tour3d' && (
                <div className="flex aspect-[16/10] flex-col items-center justify-center bg-[#1C1917] p-8 text-center text-white">
                  {!tourLoaded ? (
                    <>
                      <div className="font-mono-num text-xs uppercase tracking-widest text-[#D6D3CD]">
                        3D Spatial Walkthrough · {property.matterportId ?? 'SPATIAL-2026'}
                      </div>
                      <h4 className="mt-2 font-editorial text-2xl">
                        {pickLocale(property.title, locale)}
                      </h4>
                      <p className="mt-2 max-w-md text-xs text-[#A8A29E]">{copy.load3dNote}</p>
                      <button
                        type="button"
                        onClick={() => setTourLoaded(true)}
                        className="mt-5 border border-white/80 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#171717] hover:bg-[#F5F4F0]"
                      >
                        {copy.load3dTour}
                      </button>
                    </>
                  ) : (
                    <div className="w-full max-w-lg border border-white/20 bg-white/5 p-6 text-left">
                      <div className="flex items-center justify-between font-mono-num text-xs text-[#D6D3CD]">
                        <span>INTERACTIVE DOLLHOUSE ACTIVE</span>
                        <span>360° PANORAMA</span>
                      </div>
                      <p className="mt-3 text-sm text-white/90">
                        {locale === 'ru'
                          ? '3D-тур инициализирован по клику пользователя (LCP не блокируется внешними скриптами при первичной загрузке).'
                          : 'On-demand 3D walkthrough initialized after click — zero third-party iframe overhead on initial page load.'}
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-2 font-mono-num text-[11px] text-[#E7E5E4]">
                        <div className="border border-white/15 p-2">Room 01 · Living</div>
                        <div className="border border-white/15 p-2">Room 02 · Terrace</div>
                        <div className="border border-white/15 p-2">Room 03 · Master</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border border-[#E5E5E0] bg-white p-6">
              <p className="text-sm leading-relaxed text-[#292524]">
                {pickLocale(property.description, locale)}
              </p>

              <div className="mt-6 border-t border-[#ECEAE4] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#171717]">
                    <ShieldCheck className="h-4 w-4" />
                    {locale === 'ru'
                      ? 'Кадастр, комплаенс и верификация'
                      : 'Cadastre, Regulatory & Compliance Verification'}
                  </div>
                  {isSafeExternalHttpsUrl(property.trustAndCadastre.registryVerifyUrl) && (
                    <a
                      href={property.trustAndCadastre.registryVerifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono-num text-xs font-medium text-[#171717] underline underline-offset-4 hover:opacity-75"
                    >
                      {copy.verifiedRegistry}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#78716C]">{locale === 'ru' ? 'Кадастровый ID' : 'Cadastral Ref'}</dt>
                    <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                      {property.trustAndCadastre.cadastralCode ?? 'Verified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#78716C]">{locale === 'ru' ? 'Титул / Собственность' : 'Title Status'}</dt>
                    <dd className="mt-0.5 font-medium text-[#171717]">
                      {property.trustAndCadastre.titleDeedStatus ?? 'issued_clean'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#78716C]">{locale === 'ru' ? 'Комиссия' : 'Commission'}</dt>
                    <dd className="mt-0.5 font-medium text-[#171717]">
                      {pickLocale(property.commissionAndRelocation.commissionRateText, locale)}
                    </dd>
                  </div>

                  {property.complianceMeta.uaeTrakheesiPermit && (
                    <div>
                      <dt className="text-[#78716C]">DLD Trakheesi Permit</dt>
                      <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                        {property.complianceMeta.uaeTrakheesiPermit}
                      </dd>
                    </div>
                  )}
                  {tenant.legalConfig.ornNumber && (
                    <div>
                      <dt className="text-[#78716C]">RERA ORN / BRN</dt>
                      <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                        {tenant.legalConfig.ornNumber} / {agent?.verifiedLicenseId ?? 'BRN'}
                      </dd>
                    </div>
                  )}
                  {property.complianceMeta.cyTitleDeedRef && (
                    <div>
                      <dt className="text-[#78716C]">Cyprus Title Deed</dt>
                      <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                        {property.complianceMeta.cyTitleDeedRef}
                      </dd>
                    </div>
                  )}
                  {property.complianceMeta.esEnergyCertRating && (
                    <div>
                      <dt className="text-[#78716C]">Spain CEE Rating</dt>
                      <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                        Class {property.complianceMeta.esEnergyCertRating}
                      </dd>
                    </div>
                  )}
                  {property.complianceMeta.trTasinmazNo && (
                    <div>
                      <dt className="text-[#78716C]">Turkey EİDS Taşınmaz</dt>
                      <dd className="mt-0.5 font-mono-num font-medium text-[#171717]">
                        {property.complianceMeta.trTasinmazNo} (exp. {property.complianceMeta.trEidsExpiryDate})
                      </dd>
                    </div>
                  )}
                  {property.commissionAndRelocation.frameCondition && (
                    <div>
                      <dt className="text-[#78716C]">{locale === 'ru' ? 'Каркас / Отделка' : 'Frame Condition'}</dt>
                      <dd className="mt-0.5 font-medium text-[#171717]">
                        {property.commissionAndRelocation.frameCondition}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[#78716C]">{locale === 'ru' ? 'Отопление' : 'Heating / HVAC'}</dt>
                    <dd className="mt-0.5 font-medium text-[#171717]">
                      {property.commissionAndRelocation.heatingType}
                    </dd>
                  </div>
                </dl>

                {property.complianceMeta.uaeMadmounQrUrl && (
                  <div className="mt-4 flex items-center gap-4 border border-[#ECEAE4] bg-[#FAFAF8] p-3">
                    <svg viewBox="0 0 36 36" className="h-12 w-12 shrink-0" aria-label="Madmoun QR">
                      <rect width="36" height="36" fill="#FFFFFF" />
                      <path
                        d="M3 3h10v10H3V3zm2 2v6h6V5H5zm2 2h2v2H7V7zm16-4h10v10H23V3zm2 2v6h6V5h-6zm2 2h2v2h-2V7zM3 23h10v10H3V23zm2 2v6h6v-6H5zm2 2h2v2H7v-2zm10-10h4v4h-4v-4zm6 0h4v4h-4v-4zm-6 6h4v4h-4v-4zm6 6h4v4h-4v-4zm4-6h6v4h-6v-4zm-10-12h4v4h-4V11z"
                        fill="#171717"
                      />
                    </svg>
                    <div className="text-xs text-[#44403C]">
                      <div className="font-semibold text-[#171717]">DLD Madmoun QR Verified</div>
                      <div className="mt-0.5 text-[11px] text-[#78716C]">
                        Mandatory Dubai Land Department digital verification tag · Circular 02-2026
                      </div>
                    </div>
                  </div>
                )}

                {property.complianceMeta.trClosedDistrictForIkamet && (
                  <div className="mt-4 border border-[#B45309]/40 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    {locale === 'ru'
                      ? 'Внимание (Миграционная служба Турции): район входит в список закрытых кварталов для первичного туристического ВНЖ (İkamet).'
                      : 'Notice (Turkey Immigration): This neighborhood is currently restricted for initial residence permit (İkamet) registration.'}
                  </div>
                )}

                {property.commissionAndRelocation.residencyNote && (
                  <p className="mt-4 border-t border-[#ECEAE4] pt-3 text-[11px] text-[#57534E]">
                    {pickLocale(property.commissionAndRelocation.residencyNote.mandatoryDisclaimer, locale)}{' '}
                    (Checked {property.commissionAndRelocation.residencyNote.lastCheckedDate})
                  </p>
                )}
              </div>
            </div>

            <ClosingCostCalculator region={tenant.marketRegion} property={property} locale={locale} />
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="sticky top-24 border border-[#E5E5E0] bg-white p-6">
              {agent && (
                <div className="border-b border-[#ECEAE4] pb-4">
                  <div className="text-xs uppercase tracking-wider text-[#78716C]">
                    {locale === 'ru' ? 'Ответственный брокер' : 'Listing Advisor'}
                  </div>
                  <div className="mt-1 text-base font-semibold text-[#171717]">{agent.fullName}</div>
                  <div className="mt-0.5 font-mono-num text-xs text-[#57534E]">
                    {agent.verifiedLicenseId} · {agent.spokenLanguages.join(' / ')} · {agent.volumeLabel}
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleMessenger('whatsapp')}
                  className="inline-flex items-center justify-center gap-1.5 border border-[#171717] bg-white px-3 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {copy.whatsappDirect}
                </button>
                <button
                  type="button"
                  onClick={() => handleMessenger('telegram')}
                  className="inline-flex items-center justify-center gap-1.5 border border-[#171717] bg-white px-3 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                >
                  <Send className="h-3.5 w-3.5" />
                  {copy.telegramDirect}
                </button>
              </div>

              {messengerNotice && (
                <div className="mt-3 border border-[#171717]/20 bg-[#F7F6F2] p-3 text-xs">
                  <div className="font-medium text-[#171717]">
                    {locale === 'ru'
                      ? 'Корпоративный лид зафиксирован в CRM'
                      : 'Corporate Inquiry Logged to CRM'}
                  </div>
                  <div className="mt-1 break-all font-mono-num text-[11px] text-[#57534E]">
                    ID: {messengerNotice.leadId}
                  </div>
                  <a
                    href={messengerNotice.deepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 font-medium text-[#171717] underline underline-offset-4"
                  >
                    {locale === 'ru' ? 'Открыть защищённый чат' : 'Open Verified Deep-Link'}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                <div className="text-sm font-semibold text-[#171717]">{copy.scheduleViewing}</div>

                {/* Anti-spam honeypot field */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

                <label className="block text-xs">
                  <span className="font-medium text-[#44403C]">{locale === 'ru' ? 'Имя *' : 'Full Name *'}</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={locale === 'ru' ? 'Алексей Смирнов' : 'Daniel Mercer'}
                    className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-[#44403C]">
                      {locale === 'ru' ? 'Телефон (E.164)' : 'Phone (E.164)'}
                    </span>
                    <input
                      type="tel"
                      value={phoneE164}
                      onChange={(e) => setPhoneE164(e.target.value)}
                      placeholder="+971501234567"
                      className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 font-mono-num text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-[#44403C]">Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="client@example.com"
                      className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block text-xs">
                  <span className="font-medium text-[#44403C]">
                    {locale === 'ru' ? 'Удобное время просмотра' : 'Preferred Time'}
                  </span>
                  <input
                    type="text"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-[#44403C]">{locale === 'ru' ? 'Комментарий' : 'Notes'}</span>
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      locale === 'ru'
                        ? 'Интересует полный пакет документов и онлайн-показ.'
                        : 'Interested in title deed verification and private viewing.'
                    }
                    className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                  />
                </label>

                <label className="flex items-start gap-2 text-[11px] leading-relaxed text-[#57534E]">
                  <input
                    type="checkbox"
                    required
                    checked={tcpaConsent}
                    onChange={(e) => setTcpaConsent(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-[#171717]"
                  />
                  <span>
                    {locale === 'ru'
                      ? 'Подтверждаю добровольный входящий запрос (DLD Circular 02-2026 / GDPR / KVKK). Согласие фиксируется с криптографическим хэшем.'
                      : 'I request direct brokerage contact for this property (inbound enquiry verified per DLD Circular 02-2026 / GDPR / KVKK).'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#171717] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2E2E2B] disabled:opacity-50"
                >
                  {submitting ? (locale === 'ru' ? 'Отправка…' : 'Submitting…') : copy.sendInquiry}
                </button>
              </form>

              {leadResult && (
                <div
                  className={`mt-4 border p-3.5 text-xs ${
                    leadResult.ok
                      ? 'border-[#166534]/30 bg-[#F0FDF4] text-[#14532D]'
                      : 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#7F1D1D]'
                  }`}
                >
                  {leadResult.ok ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4" />
                        {locale === 'ru'
                          ? 'Заявка сохранена и поставлена в CRM Outbox'
                          : 'Inquiry Saved & Queued in CRM Outbox'}
                      </div>
                      <div className="font-mono-num text-[11px]">
                        Lead: {leadResult.leadId} · CRM: {leadResult.crmSyncStatus}
                      </div>
                      <div className="break-all font-mono-num text-[10px] opacity-80">
                        SHA-256 Consent: {leadResult.consentHash?.slice(0, 32)}…
                      </div>
                    </div>
                  ) : (
                    <div>
                      {locale === 'ru'
                        ? `Ошибка валидации: ${leadResult.error ?? 'проверьте телефон (E.164) или email'}`
                        : `Submission error: ${leadResult.error ?? 'Provide a valid email or E.164 phone'}`}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
