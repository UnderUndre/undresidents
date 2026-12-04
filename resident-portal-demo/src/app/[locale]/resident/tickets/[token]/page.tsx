'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Building2, CheckCircle2, Languages, MessageSquare } from 'lucide-react'

import { ResidentSubNav } from '@/components/layout/ResidentSubNav'
import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import { resolveLocalizedField } from '@/lib/demo-i18n/simulator'
import type { DemoTicketDTO, TicketStatus } from '@/lib/sandbox/residentService'

const STATUS_STEPS: readonly TicketStatus[] = ['RECEIVED', 'IN_PROGRESS', 'RESPONDED', 'CLOSED']

export default function ResidentTicketStatusPage() {
  const params = useParams<{ token: string }>()
  const token = params?.token || ''
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('resident.ticketStatus')
  const tForm = useTranslations('resident.ticketForm')
  const { track } = useTelemetry('resident', locale)

  const [ticket, setTicket] = useState<DemoTicketDTO | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showOriginalReply, setShowOriginalReply] = useState(false)

  const loadTicket = useCallback(async () => {
    setLoading(true)
    setNotFound(false)
    try {
      const res = await demoFetch(`/api/demo/tickets/${encodeURIComponent(token)}`, {
        cache: 'no-store',
      })
      if (res.status === 404) {
        setNotFound(true)
        setTicket(null)
        return
      }
      if (res.ok) {
        const data = (await res.json()) as { ticket: DemoTicketDTO }
        setTicket(data.ticket)
        const hasReply = Boolean(
          data.ticket.publicReplyTr.trim() || data.ticket.publicReplyRu.trim(),
        )
        track(hasReply ? 'ticket_status_opened_after_reply' : 'ticket_status_opened', 'resident')
      }
    } finally {
      setLoading(false)
    }
  }, [token, track])

  useEffect(() => {
    void loadTicket()
    const onReset = () => void loadTicket()
    window.addEventListener('demo-session-reset', onReset)
    return () => window.removeEventListener('demo-session-reset', onReset)
  }, [loadTicket])

  if (loading) {
    return (
      <div className="space-y-6">
        <ResidentSubNav />
        <Card className="p-8 text-center text-sm text-slate-500">...</Card>
      </div>
    )
  }

  if (notFound || !ticket) {
    return (
      <div className="space-y-6">
        <ResidentSubNav />
        <Card className="p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">{t('notFoundTitle')}</h1>
          <p className="mt-2 text-sm text-slate-600">{t('notFoundBody')}</p>
          <div className="mt-5">
            <Link
              href={`/${locale}/resident`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F2942] px-4 text-sm font-semibold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('backToPortal')}
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const currentIdx = Math.max(0, STATUS_STEPS.indexOf(ticket.status))
  const desc = resolveLocalizedField({
    uiLocale: locale,
    sourceLanguage: ticket.sourceLanguage,
    textTr: ticket.descriptionTr,
    textRu: ticket.descriptionRu,
  })
  const hasReply = Boolean(ticket.publicReplyTr.trim() || ticket.publicReplyRu.trim())
  const reply = resolveLocalizedField({
    uiLocale: locale,
    sourceLanguage: 'tr',
    textTr: ticket.publicReplyTr,
    textRu: ticket.publicReplyRu,
  })

  return (
    <div className="space-y-6">
      <ResidentSubNav />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">
            {t('tokenLabel')}: {ticket.ticketToken.slice(0, 12)}...
          </p>
        </div>

        <Link
          href={`/${locale}/management/tickets`}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#0F2942]/30 bg-white px-4 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
        >
          <Building2 className="h-4 w-4" />
          {t('openInManagement')}
        </Link>
      </div>

      {/* 4-Status Visual Stepper (FR-07) */}
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
          {t('stepperTitle')}
        </h2>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATUS_STEPS.map((step, idx) => {
            const done = idx <= currentIdx
            const active = idx === currentIdx
            return (
              <li
                key={step}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-sm font-semibold ${
                  active
                    ? 'border-[#0D7A72] bg-teal-50 text-[#0B665F]'
                    : done
                      ? 'border-slate-200 bg-slate-50 text-slate-800'
                      : 'border-slate-100 bg-white text-slate-400'
                }`}
              >
                <CheckCircle2
                  className={`h-5 w-5 shrink-0 ${
                    done ? 'text-[#0D7A72]' : 'text-slate-300'
                  }`}
                />
                <span>{t(`statuses.${step}`)}</span>
              </li>
            )
          })}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Ticket Details */}
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">{t('detailsTitle')}</h2>
            <Badge variant="navy">{tForm(`categories.${ticket.category}`)}</Badge>
          </div>
          <p className="text-sm font-semibold text-slate-800">{ticket.location}</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {desc.text}
          </p>

          {ticket.presetPhotoId && (
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <img
                src={`/presets/${ticket.presetPhotoId}.webp`}
                alt={tForm(`presets.${ticket.presetPhotoId}`)}
                className="h-44 w-full object-cover"
              />
            </div>
          )}
        </Card>

        {/* Management Public Reply */}
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-[#0D7A72]" />
              {t('replyTitle')}
            </h2>
            {hasReply && ticket.isReplyMachineTranslated && (
              <Badge variant="amber">
                <Languages className="h-3.5 w-3.5" />
                {t('autoTranslatedBadge')}
              </Badge>
            )}
          </div>

          {!hasReply ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
              {t('noReplyYet')}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-sm leading-relaxed text-slate-800">
                {reply.text}
              </div>

              {reply.originalText && reply.originalText !== reply.text && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowOriginalReply((prev) => !prev)}
                    className="text-xs font-semibold text-[#0D7A72] hover:underline"
                  >
                    {showOriginalReply ? t('hideOriginal') : t('showOriginal')} (TR)
                  </button>
                  {showOriginalReply && (
                    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      {reply.originalText}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
