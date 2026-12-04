'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Eye, Languages, Save } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import { simulateDemoTranslation } from '@/lib/demo-i18n/simulator'
import { MANAGEMENT_REPLY_TEMPLATES } from '@/lib/demo-i18n/templates'
import type { DemoTicketDTO, TicketStatus } from '@/lib/sandbox/residentService'

export interface TicketReplyDrawerProps {
  ticket: DemoTicketDTO | null
  onClose: () => void
  onUpdated: (updated: DemoTicketDTO) => void
}

const ALLOWED_STATUSES: TicketStatus[] = ['RECEIVED', 'IN_PROGRESS', 'RESPONDED', 'CLOSED']

export function TicketReplyDrawer({ ticket, onClose, onUpdated }: TicketReplyDrawerProps) {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('management.tickets')
  const tStatus = useTranslations('resident.ticketStatus.statuses')
  const { track } = useTelemetry('management', locale)

  const [status, setStatus] = useState<TicketStatus>('IN_PROGRESS')
  const [replyTr, setReplyTr] = useState('')
  const [replyRu, setReplyRu] = useState('')
  const [isMachineTranslated, setIsMachineTranslated] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!ticket) return
    setStatus(ticket.status)
    setReplyTr(ticket.publicReplyTr || '')
    setReplyRu(ticket.publicReplyRu || '')
    setIsMachineTranslated(ticket.isReplyMachineTranslated)
    setFeedback(null)
    setErrorMsg(null)
  }, [ticket])

  if (!ticket) return null

  const handleApplyTemplate = (tplId: string) => {
    const tpl = MANAGEMENT_REPLY_TEMPLATES.find((item) => item.id === tplId)
    if (!tpl) return
    setReplyTr(tpl.bodyTr)
    setReplyRu(tpl.bodyRu)
    setIsMachineTranslated(false)
    if (status === 'RECEIVED') {
      setStatus('RESPONDED')
    }
  }

  const handleSimulate = (direction: 'tr-to-ru' | 'ru-to-tr') => {
    if (direction === 'tr-to-ru' && replyTr.trim()) {
      const sim = simulateDemoTranslation(replyTr, 'tr', 'ru')
      setReplyRu(sim.translatedText)
      setIsMachineTranslated(sim.isMachineTranslated)
    } else if (direction === 'ru-to-tr' && replyRu.trim()) {
      const sim = simulateDemoTranslation(replyRu, 'ru', 'tr')
      setReplyTr(sim.translatedText)
      setIsMachineTranslated(sim.isMachineTranslated)
    }
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    setFeedback(null)
    setErrorMsg(null)

    try {
      const res = await demoFetch(`/api/demo/tickets/${encodeURIComponent(ticket.ticketToken)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          publicReplyTr: replyTr.trim(),
          publicReplyRu: replyRu.trim(),
          isReplyMachineTranslated: isMachineTranslated,
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as { ticket: DemoTicketDTO }
        if (status !== ticket.status) {
          track('ticket_status_changed', 'management')
        }
        if (replyTr.trim() || replyRu.trim()) {
          track('ticket_replied', 'management')
        }
        onUpdated(data.ticket)
        setFeedback(t('savedSuccess'))
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string }
        setErrorMsg(err.error || `Error (${res.status})`)
      }
    } catch {
      setErrorMsg('Network error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={Boolean(ticket)} onClose={onClose} title={`${t('drawerTitle')} · ${ticket.location}`}>
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="navy">{ticket.sourceLanguage.toUpperCase()}</Badge>
            <Badge variant="teal">{tStatus(ticket.status)}</Badge>
          </div>
          <p className="text-slate-800">
            {locale === 'ru'
              ? ticket.descriptionRu || ticket.descriptionTr
              : ticket.descriptionTr || ticket.descriptionRu}
          </p>
        </div>

        <div>
          <label htmlFor="drawer-status" className="mb-1.5 block text-sm font-semibold text-slate-800">
            {t('statusLabel')}
          </label>
          <select
            id="drawer-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as TicketStatus)}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
          >
            {ALLOWED_STATUSES.map((st) => (
              <option key={st} value={st}>
                {tStatus(st)}
              </option>
            ))}
          </select>
        </div>

        {/* 3 pre-translated TR/RU reply templates (FR-02, FR-08) */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('templatesLabel')}
          </p>
          <div className="flex flex-wrap gap-2">
            {MANAGEMENT_REPLY_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl.id)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:border-[#0D7A72] hover:bg-teal-50/50"
              >
                {locale === 'ru' ? tpl.labelRu : tpl.labelTr}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="drawer-reply-tr" className="mb-1 block text-sm font-semibold text-slate-800">
            {t('replyTrLabel')}
          </label>
          <textarea
            id="drawer-reply-tr"
            rows={3}
            maxLength={2000}
            value={replyTr}
            onChange={(e) => setReplyTr(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-[#0D7A72] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleSimulate('tr-to-ru')}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7A72] hover:underline"
          >
            <Languages className="h-3.5 w-3.5" />
            {t('simulateTrToRu')}
          </button>
        </div>

        <div>
          <label htmlFor="drawer-reply-ru" className="mb-1 block text-sm font-semibold text-slate-800">
            {t('replyRuLabel')}
          </label>
          <textarea
            id="drawer-reply-ru"
            rows={3}
            maxLength={2000}
            value={replyRu}
            onChange={(e) => setReplyRu(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-[#0D7A72] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleSimulate('ru-to-tr')}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7A72] hover:underline"
          >
            <Languages className="h-3.5 w-3.5" />
            {t('simulateRuToTr')}
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B42318]">
            {errorMsg}
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900">
            {feedback}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <Link
            href={`/${locale}/resident/tickets/${ticket.ticketToken}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0D7A72] px-3 text-xs font-semibold text-[#0B665F] hover:bg-teal-50"
          >
            <Eye className="h-4 w-4" />
            {t('previewResident')}
          </Link>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {t('close')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? t('saving') : t('saveChanges')}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
