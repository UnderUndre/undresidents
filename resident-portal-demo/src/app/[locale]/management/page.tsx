'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowDown,
  ClipboardList,
  Megaphone,
  MessageCircleWarning,
  Sparkles,
} from 'lucide-react'

import { ManagementSubNav } from '@/components/layout/ManagementSubNav'
import { FakeDoorModal } from '@/components/management/FakeDoorModal'
import { PilotRequestForm } from '@/components/management/PilotRequestForm'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import type { AnnouncementDTO, DemoTicketDTO } from '@/lib/sandbox/residentService'

export default function ManagementOverviewPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('management.overview')
  const { track } = useTelemetry('management', locale)

  const [openTicketCount, setOpenTicketCount] = useState<number>(0)
  const [activeAnnouncementCount, setActiveAnnouncementCount] = useState<number>(0)
  const [fakeDoorOpen, setFakeDoorOpen] = useState(false)

  const loadSummary = useCallback(async () => {
    const [tRes, aRes] = await Promise.all([
      demoFetch('/api/demo/tickets', { cache: 'no-store' }),
      demoFetch('/api/demo/announcements', { cache: 'no-store' }),
    ])
    if (tRes.ok) {
      const data = (await tRes.json()) as { items: DemoTicketDTO[] }
      setOpenTicketCount((data.items || []).filter((i) => i.status !== 'CLOSED').length)
    }
    if (aRes.ok) {
      const data = (await aRes.json()) as { items: AnnouncementDTO[] }
      setActiveAnnouncementCount((data.items || []).length)
    }
  }, [])

  useEffect(() => {
    track('management_mode_opened', 'management')
    void loadSummary()
    const onReset = () => void loadSummary()
    window.addEventListener('demo-session-reset', onReset)
    return () => window.removeEventListener('demo-session-reset', onReset)
  }, [loadSummary, track])

  const scrollToPilotForm = () => {
    const el = document.getElementById('pilot-request-form')
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-8">
      <ManagementSubNav />

      {/* Above-the-fold Management Hero with immediate Pilot CTA (FR-10) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8">
        <Badge variant="navy">{t('eyebrow')}</Badge>
        <h1 className="mt-3 max-w-4xl text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
          {t('title')}
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          {t('subtitle')}
        </p>

        {/* Primary above-the-fold CTA bar */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="lg" onClick={scrollToPilotForm}>
            <Sparkles className="h-4 w-4" />
            {t('primaryCta')}
            <ArrowDown className="h-4 w-4" />
          </Button>

          <Link
            href={`/${locale}/management/tickets`}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F2942] px-5 text-sm font-semibold text-white transition hover:bg-[#163A5C]"
          >
            <ClipboardList className="h-4 w-4" />
            {t('openQueueCta')}
          </Link>

          <Link
            href={`/${locale}/management/announcements/new`}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Megaphone className="h-4 w-4" />
            {t('createAnnouncementCta')}
          </Link>
        </div>

        {/* Fake-door KVKK 2026/348 trigger (FR-09) */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-600">{t('workflowHint')}</p>
          <button
            type="button"
            onClick={() => {
              track('fake_door_clicked', 'management')
              setFakeDoorOpen(true)
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 transition hover:bg-amber-100"
          >
            <MessageCircleWarning className="h-4 w-4 text-amber-700" />
            {t('fakeDoorCta')}
          </button>
        </div>
      </section>

      {/* Lightweight operational counters */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('kpiOpenTickets')}
          </p>
          <p className="mt-2 text-3xl font-bold text-[#0F2942]">{openTicketCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('kpiActiveAnnouncements')}
          </p>
          <p className="mt-2 text-3xl font-bold text-[#0D7A72]">{activeAnnouncementCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('kpiLanguages')}
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">RU · TR</p>
        </Card>
      </section>

      {/* Embedded Pilot Request Form */}
      <PilotRequestForm />

      <FakeDoorModal
        open={fakeDoorOpen}
        onClose={() => setFakeDoorOpen(false)}
        onGoToPilotForm={scrollToPilotForm}
      />
    </div>
  )
}
