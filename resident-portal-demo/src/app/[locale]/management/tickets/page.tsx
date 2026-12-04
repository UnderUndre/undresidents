'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Eye, MessageSquareReply, RotateCcw } from 'lucide-react'

import { ManagementSubNav } from '@/components/layout/ManagementSubNav'
import { TicketReplyDrawer } from '@/components/management/TicketReplyDrawer'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import type { TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import type { DemoTicketDTO } from '@/lib/sandbox/residentService'

export default function ManagementTicketsPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('management.tickets')
  const tStatus = useTranslations('resident.ticketStatus.statuses')
  const tCat = useTranslations('resident.ticketForm.categories')

  const [tickets, setTickets] = useState<DemoTicketDTO[]>([])
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [languageFilter, setLanguageFilter] = useState('ALL')
  const [selectedTicket, setSelectedTicket] = useState<DemoTicketDTO | null>(null)
  const [loading, setLoading] = useState(true)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter)
      if (languageFilter !== 'ALL') params.set('language', languageFilter)
      const qs = params.toString()
      const res = await demoFetch(`/api/demo/tickets${qs ? `?${qs}` : ''}`, { cache: 'no-store' })
      if (res.ok) {
        const data = (await res.json()) as { items: DemoTicketDTO[] }
        setTickets(data.items || [])
      }
    } finally {
      setLoading(false)
    }
  }, [statusFilter, categoryFilter, languageFilter])

  useEffect(() => {
    void loadTickets()
    const onReset = () => void loadTickets()
    window.addEventListener('demo-session-reset', onReset)
    return () => window.removeEventListener('demo-session-reset', onReset)
  }, [loadTickets])

  const resetFilters = () => {
    setStatusFilter('ALL')
    setCategoryFilter('ALL')
    setLanguageFilter('ALL')
  }

  return (
    <div className="space-y-6">
      <ManagementSubNav />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
          {t('title')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t('subtitle')}</p>
      </div>

      {/* Filters bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="filter-status" className="mb-1 block text-xs font-semibold text-slate-600">
              {t('filterStatus')}
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="ALL">{t('all')}</option>
              <option value="RECEIVED">{tStatus('RECEIVED')}</option>
              <option value="IN_PROGRESS">{tStatus('IN_PROGRESS')}</option>
              <option value="RESPONDED">{tStatus('RESPONDED')}</option>
              <option value="CLOSED">{tStatus('CLOSED')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-semibold text-slate-600">
              {t('filterCategory')}
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="ALL">{t('all')}</option>
              <option value="lighting">{tCat('lighting')}</option>
              <option value="plumbing">{tCat('plumbing')}</option>
              <option value="elevator">{tCat('elevator')}</option>
              <option value="cleaning">{tCat('cleaning')}</option>
              <option value="other">{tCat('other')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-lang" className="mb-1 block text-xs font-semibold text-slate-600">
              {t('filterLanguage')}
            </label>
            <select
              id="filter-lang"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="ALL">{t('all')}</option>
              <option value="ru">RU</option>
              <option value="tr">TR</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button variant="outline" size="md" className="w-full" onClick={resetFilters}>
              <RotateCcw className="h-4 w-4" />
              {t('resetFilters')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Queue list or N=0 empty state */}
      {!loading && tickets.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-slate-600">{t('emptyFiltered')}</p>
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              {t('resetFilters')}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((tk) => (
            <Card key={tk.ticketToken} className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={tk.status === 'RESPONDED' ? 'teal' : 'navy'}>
                      {tStatus(tk.status)}
                    </Badge>
                    <Badge variant="neutral">{tCat(tk.category)}</Badge>
                    <Badge variant="amber">{tk.sourceLanguage.toUpperCase()}</Badge>
                    {tk.isSessionRecord && <Badge variant="teal">DEMO SESSION</Badge>}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{tk.location}</h2>
                  <p className="text-sm text-slate-700">
                    {locale === 'ru'
                      ? tk.descriptionRu || tk.descriptionTr
                      : tk.descriptionTr || tk.descriptionRu}
                  </p>
                  {(tk.publicReplyTr || tk.publicReplyRu) && (
                    <p className="rounded-lg bg-teal-50/70 px-3 py-2 text-xs text-teal-950">
                      <strong>Reply:</strong>{' '}
                      {locale === 'ru'
                        ? tk.publicReplyRu || tk.publicReplyTr
                        : tk.publicReplyTr || tk.publicReplyRu}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => setSelectedTicket(tk)}>
                    <MessageSquareReply className="h-4 w-4" />
                    {t('openDrawer')}
                  </Button>
                  <Link
                    href={`/${locale}/resident/tickets/${tk.ticketToken}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-4 w-4" />
                    {t('previewResident')}
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <TicketReplyDrawer
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        onUpdated={(updated) => {
          setTickets((prev) =>
            prev.map((item) => (item.ticketToken === updated.ticketToken ? updated : item)),
          )
          setSelectedTicket(updated)
        }}
      />
    </div>
  )
}
