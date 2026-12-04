'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  PhoneCall,
  PlusCircle,
} from 'lucide-react'

import { ResidentSubNav } from '@/components/layout/ResidentSubNav'
import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import { resolveLocalizedField } from '@/lib/demo-i18n/simulator'
import type { AnnouncementDTO, DemoTicketDTO } from '@/lib/sandbox/residentService'

export default function ResidentHomePage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('resident.home')
  const tAnn = useTranslations('resident.announcements')
  const tStatus = useTranslations('resident.ticketStatus.statuses')
  const { track } = useTelemetry('resident', locale)

  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>([])
  const [emergencies, setEmergencies] = useState<AnnouncementDTO[]>([])
  const [tickets, setTickets] = useState<DemoTicketDTO[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [annRes, ticketRes] = await Promise.all([
        demoFetch('/api/demo/announcements', { cache: 'no-store' }),
        demoFetch('/api/demo/tickets', { cache: 'no-store' }),
      ])
      if (annRes.ok) {
        const data = (await annRes.json()) as {
          items: AnnouncementDTO[]
          activeEmergencies: AnnouncementDTO[]
        }
        setAnnouncements(data.items || [])
        setEmergencies(data.activeEmergencies || [])
      }
      if (ticketRes.ok) {
        const data = (await ticketRes.json()) as { items: DemoTicketDTO[] }
        setTickets((data.items || []).slice(0, 4))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
    const onReset = () => void loadData()
    window.addEventListener('demo-session-reset', onReset)
    return () => window.removeEventListener('demo-session-reset', onReset)
  }, [loadData])

  return (
    <div className="space-y-6">
      <ResidentSubNav />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
          {t('title')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 sm:text-base">{t('subtitle')}</p>
      </div>

      {/* Active Emergency Banner OR Calm Empty State (N=0, FR-03) */}
      {!loading && emergencies.length > 0 ? (
        <section aria-label={t('emergencyHeading')} className="space-y-3">
          {emergencies.map((item) => {
            const title = resolveLocalizedField({
              uiLocale: locale,
              sourceLanguage: item.sourceLanguage,
              textTr: item.titleTr,
              textRu: item.titleRu,
            })
            const body = resolveLocalizedField({
              uiLocale: locale,
              sourceLanguage: item.sourceLanguage,
              textTr: item.bodyTr,
              textRu: item.bodyRu,
            })
            return (
              <div
                key={item.id}
                role="alert"
                className="rounded-xl border-2 border-[#C82829] bg-red-50/90 p-5 text-red-950"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge variant="emergency">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {tAnn('emergencyTag')}
                  </Badge>
                  {item.isSessionRecord && <Badge variant="teal">{tAnn('sessionTag')}</Badge>}
                  {item.isMachineTranslated && (
                    <Badge variant="amber">{tAnn('autoTranslatedBadge')}</Badge>
                  )}
                </div>
                <h2 className="text-lg font-bold text-red-950">{title.text}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-red-900">{body.text}</p>
              </div>
            )
          })}
        </section>
      ) : (
        !loading && (
          <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-950">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0D7A72]" />
            <span>{t('noEmergencies')}</span>
          </div>
        )
      )}

      {/* Quick actions */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
          {t('quickActions')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link
            href={`/${locale}/resident/tickets/new`}
            className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#0D7A72] hover:shadow-sm"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D7A72] text-white">
              <PlusCircle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0D7A72]">
              {t('reportIssueTitle')}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{t('reportIssueDesc')}</p>
          </Link>

          <Link
            href={`/${locale}/resident/contacts`}
            onClick={() => track('contact_opened', 'resident')}
            className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#0F2942] hover:shadow-sm"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2942] text-white">
              <PhoneCall className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F2942]">
              {t('contactsTitle')}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{t('contactsDesc')}</p>
          </Link>

          <Link
            href={`/${locale}/resident/announcements`}
            onClick={() => track('announcement_opened', 'resident')}
            className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#0F2942] hover:shadow-sm"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2942]">
              <Bell className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F2942]">
              {t('announcementsTitle')}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{t('announcementsDesc')}</p>
          </Link>
        </div>
      </section>

      {/* Latest announcements & sample ticket tracking */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{t('latestAnnouncements')}</h2>
            <Link
              href={`/${locale}/resident/announcements`}
              onClick={() => track('announcement_opened', 'resident')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D7A72] hover:underline"
            >
              {t('viewAll')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 3).map((item) => {
              const title = resolveLocalizedField({
                uiLocale: locale,
                sourceLanguage: item.sourceLanguage,
                textTr: item.titleTr,
                textRu: item.titleRu,
              })
              return (
                <Link
                  key={item.id}
                  href={`/${locale}/resident/announcements`}
                  className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-300"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    {item.isEmergency && <Badge variant="emergency">{tAnn('emergencyTag')}</Badge>}
                    {item.isSessionRecord && <Badge variant="teal">{tAnn('sessionTag')}</Badge>}
                    {title.isFallbackToOriginal && (
                      <Badge variant="amber">{title.originalLanguage.toUpperCase()}</Badge>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{title.text}</p>
                </Link>
              )
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ClipboardList className="h-4 w-4 text-[#0D7A72]" />
              {t('recentTickets')}
            </h2>
          </div>
          <div className="space-y-2.5">
            {tickets.map((tk) => (
              <Link
                key={tk.ticketToken}
                href={`/${locale}/resident/tickets/${tk.ticketToken}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition hover:border-[#0D7A72]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{tk.location}</p>
                  <p className="truncate text-xs text-slate-500">
                    {locale === 'ru'
                      ? tk.descriptionRu || tk.descriptionTr
                      : tk.descriptionTr || tk.descriptionRu}
                  </p>
                </div>
                <Badge variant={tk.status === 'RESPONDED' ? 'teal' : 'navy'}>
                  {tStatus(tk.status)}
                </Badge>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Explicit 112 Emergency disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
        <strong className="text-[#C82829]">112:</strong> {t('emergency112')}
      </div>
    </div>
  )
}
