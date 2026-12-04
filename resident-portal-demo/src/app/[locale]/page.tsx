'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowRight,
  Building2,
  Languages,
  QrCode,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'

import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'

export default function UnifiedLandingPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('landing')
  const { track } = useTelemetry('landing', locale)

  useEffect(() => {
    track('demo_opened', 'landing')
  }, [track])

  return (
    <div className="space-y-8">
      {/* Hero section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-10">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge variant="navy">{t('complexName')}</Badge>
          <Badge variant="teal">{t('eyebrow')}</Badge>
        </div>
        <h1 className="max-w-4xl text-2xl font-bold tracking-tight text-[#0F2942] sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
          {t('subtitle')}
        </p>

        {/* Dual role selection cards (FR-01: Unified QR entry) */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Link
            href={`/${locale}/resident`}
            className="group flex flex-col justify-between rounded-xl border-2 border-[#0D7A72]/25 bg-gradient-to-b from-teal-50/50 to-white p-6 transition hover:border-[#0D7A72] hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#0D7A72]"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <Badge variant="teal">{t('residentCard.badge')}</Badge>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D7A72]/10 text-[#0D7A72]">
                  <UserCheck className="h-5 w-5" />
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">{t('residentCard.title')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {t('residentCard.description')}
              </p>
            </div>
            <div className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0D7A72] px-4 py-2.5 text-sm font-semibold text-white transition group-hover:bg-[#0A625B]">
              {t('residentCard.cta')}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            href={`/${locale}/management`}
            onClick={() => track('management_mode_opened', 'management')}
            className="group flex flex-col justify-between rounded-xl border-2 border-[#0F2942]/20 bg-gradient-to-b from-slate-50 to-white p-6 transition hover:border-[#0F2942] hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#0F2942]"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <Badge variant="navy">{t('managementCard.badge')}</Badge>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2942]/10 text-[#0F2942]">
                  <Building2 className="h-5 w-5" />
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">{t('managementCard.title')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {t('managementCard.description')}
              </p>
            </div>
            <div className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F2942] px-4 py-2.5 text-sm font-semibold text-white transition group-hover:bg-[#163A5C]">
              {t('managementCard.cta')}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>
      </section>

      {/* Architectural highlights */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2942]">
            <QrCode className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">{t('highlights.noAuthTitle')}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {t('highlights.noAuthDesc')}
          </p>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-[#0D7A72]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">{t('highlights.zeroPiiTitle')}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {t('highlights.zeroPiiDesc')}
          </p>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F2942]">
            <Languages className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {t('highlights.bilingualTitle')}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {t('highlights.bilingualDesc')}
          </p>
        </Card>
      </section>
    </div>
  )
}
