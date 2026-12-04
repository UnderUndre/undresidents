'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { AlertTriangle, Clock, PhoneCall } from 'lucide-react'

import { ResidentSubNav } from '@/components/layout/ResidentSubNav'
import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'

interface ContactItem {
  id: string
  category: 'emergency' | 'security' | 'management' | 'technical'
  nameTr: string
  nameRu: string
  phoneDisplay: string
  phoneHref: string
  hoursTr: string
  hoursRu: string
  isEmergency: boolean
}

const CATEGORY_ORDER: ContactItem['category'][] = [
  'emergency',
  'security',
  'management',
  'technical',
]

export default function ResidentContactsPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('resident.contacts')
  const { track } = useTelemetry('resident', locale)
  const [contacts, setContacts] = useState<ContactItem[]>([])

  useEffect(() => {
    track('contact_opened', 'resident')
    void demoFetch('/api/demo/contacts', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: ContactItem[] }) => setContacts(data.items || []))
  }, [track])

  return (
    <div className="space-y-6">
      <ResidentSubNav />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
          {t('title')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t('subtitle')}</p>
      </div>

      {/* Mandatory Turkey 112 Emergency Disclaimer (FR-04) */}
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-xl border-2 border-[#C82829] bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-bold text-[#B42318]">
            <AlertTriangle className="h-5 w-5" />
            <h2>{t('emergency112Title')}</h2>
          </div>
          <p className="text-sm leading-relaxed text-red-950">{t('emergency112Body')}</p>
        </div>
        <a
          href="tel:112"
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C82829] px-5 text-sm font-bold text-white transition hover:bg-[#A61E1F]"
        >
          <PhoneCall className="h-4 w-4" />
          112
        </a>
      </div>

      {/* Categorized contact list */}
      <div className="space-y-6">
        {CATEGORY_ORDER.map((category) => {
          const group = contacts.filter((c) => c.category === category)
          if (group.length === 0) return null

          return (
            <section key={category} className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                {t(`categories.${category}`)}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {group.map((contact) => {
                  const name = locale === 'ru' ? contact.nameRu : contact.nameTr
                  const hours = locale === 'ru' ? contact.hoursRu : contact.hoursTr
                  return (
                    <Card
                      key={contact.id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{name}</h3>
                          {contact.isEmergency && <Badge variant="emergency">24/7</Badge>}
                        </div>
                        <p className="font-mono text-sm font-semibold text-[#0F2942]">
                          {contact.phoneDisplay}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {hours}
                        </p>
                      </div>
                      <a
                        href={contact.phoneHref}
                        className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${
                          contact.isEmergency
                            ? 'bg-[#C82829] text-white hover:bg-[#A61E1F]'
                            : 'bg-[#0F2942] text-white hover:bg-[#163A5C]'
                        }`}
                      >
                        <PhoneCall className="h-4 w-4" />
                        {t('callNow')}
                      </a>
                    </Card>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
