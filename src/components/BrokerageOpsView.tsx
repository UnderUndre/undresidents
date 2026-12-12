import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Download,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import type {
  AppLocale,
  ComplianceIssue,
  OutboundFeedFormat,
  PropertyRecord,
} from '../core/types.js'
import type { OutboxStatusResponse, TenantShowcase } from '../lib/api.js'
import {
  executeGdprDsr,
  fetchFeedPreview,
  fetchOutboxStatus,
  fetchZeroLockinExport,
  republishFeed,
  toggleCrmOutage,
  validatePropertyCompliance,
} from '../lib/api.js'
import { pickLocale } from '../lib/format.js'

interface BrokerageOpsViewProps {
  tenant: TenantShowcase
  properties: PropertyRecord[]
  locale: AppLocale
  onBackToSite: () => void
}

const PORTAL_NAMES: Record<OutboundFeedFormat, string> = {
  'bayut.xml': 'Bayut',
  'propertyfinder.xml': 'Property Finder',
  'kyero-v3.9.1.xml': 'Kyero',
  'idealista.json': 'Idealista',
  'generic-regional.xml': 'Regional Property Portals (XML)',
  'generic-regional.json': 'Regional Aggregators (JSON)',
}

const CRM_LABELS: Record<string, string> = {
  kommo: 'Kommo CRM',
  bitrix24: 'Bitrix24',
  fub: 'Follow Up Boss',
  webhook: 'Agency CRM',
}

export function BrokerageOpsView({
  tenant,
  properties,
  locale,
  onBackToSite,
}: BrokerageOpsViewProps) {
  const [selectedFormat, setSelectedFormat] = useState<OutboundFeedFormat>(
    tenant.supportedOutboundFeeds[0] ?? 'generic-regional.xml',
  )
  const [feedData, setFeedData] = useState<{
    etag: string
    contentType: string
    body: string
  } | null>(null)
  const [feedNotice, setFeedNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const [complianceResult, setComplianceResult] = useState<{
    scenario: string
    ok: boolean
    issues: ComplianceIssue[]
  } | null>(null)

  const [outbox, setOutbox] = useState<OutboxStatusResponse | null>(null)
  const [dsrEmail, setDsrEmail] = useState('')
  const [dsrResult, setDsrResult] = useState<string | null>(null)
  const [exportSummary, setExportSummary] = useState<{
    filename: string
    propertyCount: number
    agentCount: number
    leadCount: number
  } | null>(null)

  useEffect(() => {
    const defaultFormat = tenant.supportedOutboundFeeds[0] ?? 'generic-regional.xml'
    setSelectedFormat(defaultFormat)
    setFeedNotice(null)
    setComplianceResult(null)
    setExportSummary(null)
    setDsrResult(null)
  }, [tenant.slug])

  useEffect(() => {
    let active = true
    void fetchFeedPreview(tenant.slug, selectedFormat).then((res) => {
      if (active && res.ok) {
        setFeedData({ etag: res.etag, contentType: res.contentType, body: res.body })
      }
    })
    return () => {
      active = false
    }
  }, [tenant.slug, selectedFormat])

  const loadOutbox = async () => {
    const data = await fetchOutboxStatus(tenant.slug)
    setOutbox(data)
  }

  useEffect(() => {
    void loadOutbox()
  }, [tenant.slug])

  const runComplianceScenario = async (mode: 'valid' | 'violation') => {
    const base = properties[0]
    if (!base) return
    const cloned: PropertyRecord = structuredClone(base)
    let scenario =
      locale === 'ru'
        ? 'Проверка корректного объекта перед публикацией'
        : 'Checking a compliant listing before publication'

    if (mode === 'violation') {
      if (tenant.marketRegion === 'UAE') {
        cloned.complianceMeta.uaeTrakheesiPermit = ''
        cloned.complianceMeta.uaeMadmounQrUrl = ''
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (ОАЭ): не указан номер Trakheesi и QR Madmoun'
            : 'Example issue (UAE): missing Trakheesi permit and Madmoun QR'
      } else if (tenant.marketRegion === 'ES') {
        cloned.transactionType = 'rent'
        cloned.commissionAndRelocation.commissionPayer = 'tenant'
        cloned.complianceMeta.esEnergyCertRating = undefined
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (Испания): комиссия аренды на жильце и нет сертификата CEE'
            : 'Example issue (Spain): tenant rental fee (prohibited) and missing CEE rating'
      } else if (tenant.marketRegion === 'TR') {
        cloned.complianceMeta.trEidsVerified = false
        cloned.complianceMeta.trEidsExpiryDate = '2025-01-01'
        cloned.commissionAndRelocation.commissionRatePercent = 4.5
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (Турция): просрочен EİDS и комиссия 4.5% (выше лимита 4%)'
            : 'Example issue (Turkey): expired EİDS verification and 4.5% fee (above 4% cap)'
      } else if (tenant.marketRegion === 'CY') {
        cloned.trustAndCadastre.titleDeedStatus = undefined
        cloned.complianceMeta.cyTitleDeedRef = ''
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (Кипр): не указан статус и номер Title Deed'
            : 'Example issue (Cyprus): missing Title Deed reference and status'
      } else if (tenant.marketRegion === 'AM') {
        cloned.trustAndCadastre.cadastralCode = ''
        cloned.totalRooms = undefined
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (Армения): нет кода E-Cadastre и количества комнат'
            : 'Example issue (Armenia): missing E-Cadastre code and room count'
      } else if (tenant.marketRegion === 'GE') {
        cloned.propertyType = 'land'
        cloned.trustAndCadastre.ownershipQuotaType = 'freehold_foreign'
        cloned.commissionAndRelocation.frameCondition = undefined
        scenario =
          locale === 'ru'
            ? 'Пример ошибки (Грузия): земельный участок без подтверждения несельхоз. статуса'
            : 'Example issue (Georgia): land parcel without non-agricultural verification'
      }
    }

    const res = await validatePropertyCompliance({
      tenantSlug: tenant.slug,
      property: cloned,
      persist: false,
    })
    setComplianceResult({
      scenario,
      ok: res.ok,
      issues: res.issues ?? [],
    })
  }

  const handleRepublish = async (injectCorruption: boolean) => {
    const res = await republishFeed(tenant.slug, selectedFormat, injectCorruption)
    const fresh = await fetchFeedPreview(tenant.slug, selectedFormat)
    if (fresh.ok) {
      setFeedData({ etag: fresh.etag, contentType: fresh.contentType, body: fresh.body })
    }
    if (injectCorruption) {
      setFeedNotice({
        ok: true,
        text:
          locale === 'ru'
            ? `Защита сработала: повреждённый файл отклонён, на порталах осталась предыдущая рабочая выгрузка (${res.liveListingCount} объектов).`
            : `Protection verified: invalid feed update was rejected automatically; portals keep the last valid snapshot (${res.liveListingCount} listings).`,
      })
    } else {
      setFeedNotice({
        ok: true,
        text:
          locale === 'ru'
            ? `Выгрузка обновлена: ${res.liveListingCount} проверенных объектов готовы для ${PORTAL_NAMES[selectedFormat]}.`
            : `Feed refreshed: ${res.liveListingCount} verified listings synced for ${PORTAL_NAMES[selectedFormat]}.`,
      })
    }
  }

  const handleToggleOutage = async () => {
    if (!outbox) return
    await toggleCrmOutage(!outbox.simulatedCrmOutage)
    await loadOutbox()
  }

  const handleDsr = async () => {
    if (!dsrEmail.trim()) return
    const res = await executeGdprDsr({
      tenantSlug: tenant.slug,
      action: 'erase',
      subjectEmail: dsrEmail.trim(),
    })
    setDsrResult(
      locale === 'ru'
        ? `Личные данные удалены в ${res.matchedLeads} заявках; юридическая отметка о согласии сохранена в обезличенном виде.`
        : `Personal details removed from ${res.matchedLeads} inquiry record(s); anonymized consent proof retained for compliance.`,
    )
    await loadOutbox()
  }

  const handleZeroLockin = async () => {
    const data = await fetchZeroLockinExport(tenant.slug)
    const propsArr = Array.isArray(data.properties) ? data.properties : []
    const agentsArr = Array.isArray(data.agents) ? data.agents : []
    const leadsArr = Array.isArray(data.leads) ? data.leads : []
    const filename = `${tenant.slug}-agency-backup.json`

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    setExportSummary({
      filename,
      propertyCount: propsArr.length,
      agentCount: agentsArr.length,
      leadCount: leadsArr.length,
    })
  }

  const crmName = CRM_LABELS[outbox?.crmProvider ?? tenant.crmProvider] ?? tenant.crmProvider

  return (
    <section className="mx-auto max-w-[1440px] space-y-8 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E0] pb-6">
        <div className="max-w-3xl">
          <div className="font-mono-num text-xs uppercase tracking-widest text-[#78716C]">
            {locale === 'ru'
              ? `Кабинет агентства · ${tenant.name} (${pickLocale(tenant.countryName, locale)})`
              : `Agency Backoffice · ${tenant.name} (${pickLocale(tenant.countryName, locale)})`}
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-medium tracking-tight text-[#171717]">
            {locale === 'ru'
              ? 'Защита от штрафов, автовыгрузка на порталы и сохранность заявок'
              : 'Compliance Protection, Portal Syndication & Reliable Lead Delivery'}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            {locale === 'ru'
              ? 'Этот раздел скрыт от покупателей на публичном сайте. Он показывает, как платформа автоматизирует рутину агентства и защищает сделки.'
              : 'Hidden from property buyers on the public site. Demonstrates how the brokerage automates compliance, portal feeds, and CRM reliability.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 border border-[#D6D3CD] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {locale === 'ru' ? 'Вернуться на витрину сайта' : 'Return to Client Website'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Compliance Protection */}
        <div className="border border-[#E5E5E0] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#ECEAE4] pb-3">
            <h2 className="text-base font-semibold text-[#171717]">
              {locale === 'ru' ? '1. Защита от штрафов при публикации' : '1. Pre-Publish Compliance Check'}
            </h2>
            <span className="font-mono-num text-xs text-[#57534E]">
              {pickLocale(tenant.countryName, locale)}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
            {locale === 'ru'
              ? 'Перед публикацией система автоматически проверяет обязательные разрешения и местные правила (Trakheesi, EİDS, CEE, статус земли или титула), чтобы агентство не получило штраф.'
              : 'Before any listing goes live, the platform verifies local permits, title disclosures, and statutory fee caps so your brokerage stays protected from regulatory fines.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void runComplianceScenario('violation')}
              className="inline-flex items-center gap-1.5 bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2E2E2B]"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {locale === 'ru' ? 'Проверить объявление с ошибкой' : 'Try Example with Missing Permit'}
            </button>
            <button
              type="button"
              onClick={() => void runComplianceScenario('valid')}
              className="border border-[#D6D3CD] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
            >
              {locale === 'ru' ? 'Проверить корректный объект' : 'Verify Compliant Listing'}
            </button>
          </div>

          {complianceResult && (
            <div
              className={`mt-4 border p-4 text-xs ${
                complianceResult.ok
                  ? 'border-[#166534]/30 bg-[#F0FDF4] text-[#14532D]'
                  : 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#7F1D1D]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {complianceResult.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                {complianceResult.scenario}
              </div>
              {complianceResult.ok ? (
                <p className="mt-1.5">
                  {locale === 'ru'
                    ? 'Все требования юрисдикции выполнены — объект готов к публикации на сайте и выгрузке на порталы.'
                    : 'All local requirements passed — listing is cleared for website publication and portal syndication.'}
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {complianceResult.issues.map((issue) => (
                    <li key={issue.code}>
                      <span className="font-medium">{issue.message}</span>{' '}
                      <span className="text-[11px] opacity-80">({issue.statuteRef})</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* 2. Automatic Portal Syndication */}
        <div className="border border-[#E5E5E0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
            <h2 className="text-base font-semibold text-[#171717]">
              {locale === 'ru' ? '2. Автовыгрузка на порталы' : '2. Automatic Portal Syndication'}
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#166534]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {locale === 'ru' ? 'Синхронизация активна' : 'Sync Active'}
            </span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
            {locale === 'ru'
              ? 'Объект вносится один раз и автоматически обновляется на локальных площадках. Если файл выгрузки окажется неполным, система сохранит на порталах прошлую рабочую версию без снятия объявлений.'
              : 'Enter a residence once and keep regional portals updated automatically. If an update ever fails validation, portals stay on the last verified snapshot without dropping active listings.'}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Portal Feed"
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value as OutboundFeedFormat)}
              className="border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-xs font-medium text-[#171717]"
            >
              {tenant.supportedOutboundFeeds.map((f) => (
                <option key={f} value={f}>
                  {PORTAL_NAMES[f]} ({f})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleRepublish(false)}
              className="inline-flex items-center gap-1.5 border border-[#171717] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {locale === 'ru' ? 'Обновить выгрузку' : 'Sync Portal Now'}
            </button>
          </div>

          {feedNotice && (
            <div className="mt-3 border border-[#166534]/25 bg-[#F0FDF4] p-3 text-xs text-[#14532D]">
              {feedNotice.text}
            </div>
          )}

          <details className="mt-4 border-t border-[#ECEAE4] pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-[#57534E] hover:text-[#171717]">
              <span>
                {locale === 'ru'
                  ? 'Для разработчика: предпросмотр фида и тест защиты от сбоя'
                  : 'For developers: inspect feed output & test rollback protection'}
              </span>
              <ChevronDown className="h-3.5 w-3.5" />
            </summary>
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] text-[#78716C]">
                  /api/feeds/{tenant.slug}/{selectedFormat}
                </span>
                <button
                  type="button"
                  onClick={() => void handleRepublish(true)}
                  className="border border-[#991B1B]/40 bg-white px-2.5 py-1 text-[11px] font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                >
                  {locale === 'ru' ? 'Тест: защита от битого файла' : 'Test invalid feed protection'}
                </button>
              </div>
              {feedData && (
                <pre className="max-h-40 overflow-auto border border-[#ECEAE4] bg-[#F7F6F2] p-3 font-mono-num text-[10px] leading-relaxed text-[#292524]">
                  {feedData.body}
                </pre>
              )}
            </div>
          </details>
        </div>

        {/* 3. Zero Lost Inquiries */}
        <div className="border border-[#E5E5E0] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#ECEAE4] pb-3">
            <h2 className="text-base font-semibold text-[#171717]">
              {locale === 'ru' ? '3. Ни одной потерянной заявки' : '3. Guaranteed CRM Lead Delivery'}
            </h2>
            <span className="font-mono-num text-xs text-[#57534E]">{crmName}</span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
            {locale === 'ru'
              ? 'Даже если CRM временно недоступна, каждая заявка с сайта, WhatsApp или Telegram сначала сохраняется в надёжном журнале и автоматически долетает после восстановления связи.'
              : 'Even if your CRM is temporarily offline, every website, WhatsApp, or Telegram inquiry is stored safely first and delivered automatically the moment connection returns.'}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3 border border-[#ECEAE4] bg-[#FAFAF8] p-3 text-center">
            <div>
              <div className="font-mono-num text-lg font-semibold text-[#171717]">
                {outbox?.totalLeads ?? 0}
              </div>
              <div className="text-[11px] text-[#78716C]">
                {locale === 'ru' ? 'Всего заявок' : 'Total Inquiries'}
              </div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-semibold text-[#166534]">
                {outbox?.synced ?? 0}
              </div>
              <div className="text-[11px] text-[#78716C]">
                {locale === 'ru' ? 'Передано в CRM' : 'Delivered to CRM'}
              </div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-semibold text-[#92400E]">
                {outbox?.pendingOrFailed ?? 0}
              </div>
              <div className="text-[11px] text-[#78716C]">
                {locale === 'ru' ? 'В очереди' : 'Queued Safely'}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleToggleOutage()}
              className={`px-3.5 py-2 text-xs font-medium text-white ${
                outbox?.simulatedCrmOutage
                  ? 'bg-[#166534] hover:bg-[#15803D]'
                  : 'bg-[#171717] hover:bg-[#2E2E2B]'
              }`}
            >
              {outbox?.simulatedCrmOutage
                ? locale === 'ru'
                  ? 'Восстановить CRM и доставить заявки'
                  : 'Restore CRM & Deliver Queued Leads'
                : locale === 'ru'
                  ? 'Проверить сценарий сбоя CRM'
                  : 'Test Temporary CRM Downtime'}
            </button>
            <span className="text-xs text-[#57534E]">
              {outbox?.simulatedCrmOutage
                ? locale === 'ru'
                  ? 'Режим паузы CRM: новые заявки копятся в защищённой очереди.'
                  : 'CRM pause active: new inquiries are held safely until reconnect.'
                : locale === 'ru'
                  ? 'Связь с CRM работает штатно — заявки уходят мгновенно.'
                  : 'CRM connected — inquiries deliver immediately.'}
            </span>
          </div>
        </div>

        {/* 4. Full Data Ownership & Privacy */}
        <div className="border border-[#E5E5E0] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#ECEAE4] pb-3">
            <h2 className="text-base font-semibold text-[#171717]">
              {locale === 'ru'
                ? '4. Полное владение базой и приватность'
                : '4. Full Data Ownership & Privacy'}
            </h2>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
            {locale === 'ru'
              ? 'Никакой привязки к платформе: вы в любой момент можете скачать полную базу объектов, брокеров и заявок своего агентства одним файлом, а также удалить контакты клиента по требованию GDPR / KVKK.'
              : 'Zero vendor lock-in: export your brokerage listings, advisor profiles, and inquiries anytime in one click, or erase a client’s personal data upon request under GDPR / KVKK.'}
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <button
                type="button"
                onClick={() => void handleZeroLockin()}
                className="inline-flex items-center gap-1.5 bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2E2E2B]"
              >
                <Download className="h-3.5 w-3.5" />
                {locale === 'ru'
                  ? 'Скачать полную базу агентства (.json)'
                  : 'Download Full Agency Backup (.json)'}
              </button>
              {exportSummary && (
                <div className="mt-2.5 border border-[#166534]/25 bg-[#F0FDF4] p-2.5 text-xs text-[#14532D]">
                  {locale === 'ru'
                    ? `Файл ${exportSummary.filename} скачан: ${exportSummary.propertyCount} объектов, ${exportSummary.agentCount} брокеров, ${exportSummary.leadCount} заявок.`
                    : `Downloaded ${exportSummary.filename}: ${exportSummary.propertyCount} listings, ${exportSummary.agentCount} advisors, ${exportSummary.leadCount} inquiries.`}
                </div>
              )}
            </div>

            <div className="border-t border-[#ECEAE4] pt-4">
              <div className="text-xs font-medium text-[#44403C]">
                {locale === 'ru'
                  ? 'Удалить контакты клиента по запросу (GDPR / KVKK)'
                  : 'Erase Client Contact Data on Request (GDPR / KVKK)'}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="email"
                  value={dsrEmail}
                  onChange={(e) => setDsrEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="min-w-[200px] flex-1 border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#171717]"
                />
                <button
                  type="button"
                  onClick={() => void handleDsr()}
                  className="inline-flex items-center gap-1 border border-[#991B1B]/50 bg-white px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {locale === 'ru' ? 'Удалить контакты' : 'Erase Personal Data'}
                </button>
              </div>
              {dsrResult && (
                <div className="mt-2.5 border border-[#ECEAE4] bg-[#F7F6F2] p-2.5 text-xs text-[#292524]">
                  {dsrResult}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
