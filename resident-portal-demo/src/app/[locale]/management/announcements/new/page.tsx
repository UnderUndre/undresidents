'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { AlertTriangle, CheckCircle2, Eye, Languages, Megaphone, RotateCcw } from 'lucide-react'

import { ManagementSubNav } from '@/components/layout/ManagementSubNav'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import { simulateDemoTranslation } from '@/lib/demo-i18n/simulator'
import { MANAGEMENT_ANNOUNCEMENT_TEMPLATES } from '@/lib/demo-i18n/templates'
import type { DemoLanguage } from '@/lib/sandbox/residentService'

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export default function ManagementNewAnnouncementPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('management.announcementForm')
  const tBanner = useTranslations('banner')
  const { track } = useTelemetry('management', locale)

  const [sourceLanguage, setSourceLanguage] = useState<DemoLanguage>('tr')
  const [titleTr, setTitleTr] = useState('')
  const [titleRu, setTitleRu] = useState('')
  const [bodyTr, setBodyTr] = useState('')
  const [bodyRu, setBodyRu] = useState('')
  const [isMachineTranslated, setIsMachineTranslated] = useState(false)
  const [isEmergency, setIsEmergency] = useState(false)
  const [expiresInHours, setExpiresInHours] = useState('24')
  const [website, setWebsite] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [published, setPublished] = useState(false)
  const [quotaExceeded, setQuotaExceeded] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const idempotencyKeyRef = useRef(generateUuidV4())

  const applyTemplate = (tplId: string) => {
    const tpl = MANAGEMENT_ANNOUNCEMENT_TEMPLATES.find((i) => i.id === tplId)
    if (!tpl) return
    setSourceLanguage('tr')
    setTitleTr(tpl.titleTr || '')
    setTitleRu(tpl.titleRu || '')
    setBodyTr(tpl.bodyTr)
    setBodyRu(tpl.bodyRu)
    setIsEmergency(Boolean(tpl.isEmergency))
    setExpiresInHours(String(tpl.expiresInHours ?? 24))
    setIsMachineTranslated(false)
    setPublished(false)
  }

  const handleSimulate = () => {
    if (sourceLanguage === 'tr') {
      if (titleTr.trim()) {
        setTitleRu(simulateDemoTranslation(titleTr, 'tr', 'ru').translatedText)
      }
      if (bodyTr.trim()) {
        setBodyRu(simulateDemoTranslation(bodyTr, 'tr', 'ru').translatedText)
      }
      setIsMachineTranslated(true)
    } else {
      if (titleRu.trim()) {
        setTitleTr(simulateDemoTranslation(titleRu, 'ru', 'tr').translatedText)
      }
      if (bodyRu.trim()) {
        setBodyTr(simulateDemoTranslation(bodyRu, 'ru', 'tr').translatedText)
      }
      setIsMachineTranslated(true)
    }
  }

  const handleResetQuota = async () => {
    const res = await demoFetch('/api/demo/session/reset', { method: 'POST' })
    if (res.ok) {
      setQuotaExceeded(false)
      setErrorMsg(null)
      idempotencyKeyRef.current = generateUuidV4()
      window.dispatchEvent(new CustomEvent('demo-session-reset'))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setErrorMsg(null)
    setQuotaExceeded(false)
    setPublished(false)

    try {
      const res = await demoFetch('/api/demo/announcements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          titleTr: titleTr.trim(),
          titleRu: titleRu.trim(),
          bodyTr: bodyTr.trim(),
          bodyRu: bodyRu.trim(),
          sourceLanguage,
          isMachineTranslated,
          isEmergency,
          expiresInHours: Number(expiresInHours),
          website,
        }),
      })

      if (res.status === 201 || res.status === 200) {
        track('announcement_created', 'management')
        idempotencyKeyRef.current = generateUuidV4()
        setPublished(true)
        return
      }

      if (res.status === 422) {
        setQuotaExceeded(true)
        return
      }

      if (res.status === 400) {
        idempotencyKeyRef.current = generateUuidV4()
      }
      setErrorMsg('Validation or rate limit error. Check title (>=3), body (>=10), and expiresInHours (1..720).')
    } finally {
      setSubmitting(false)
    }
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

      {published && (
        <div className="flex flex-col gap-3 rounded-xl border-2 border-[#0D7A72] bg-teal-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-teal-950">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0D7A72]" />
            <div>
              <p className="font-bold">{t('successTitle')}</p>
              <p className="text-sm">{t('successBody')}</p>
            </div>
          </div>
          <Link
            href={`/${locale}/resident/announcements`}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg bg-[#0D7A72] px-4 text-sm font-semibold text-white"
          >
            <Eye className="h-4 w-4" />
            {t('viewAsResident')}
          </Link>
        </div>
      )}

      {quotaExceeded && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C82829]" />
            <div>
              <p className="font-bold">{t('quotaTitle')}</p>
              <p>{t('quotaBody')}</p>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={handleResetQuota}>
            <RotateCcw className="h-4 w-4" />
            {tBanner('resetDemo')}
          </Button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318]">
          {errorMsg}
        </div>
      )}

      <Card className="p-6">
        <div className="mb-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('templatesLabel')}
          </p>
          <div className="flex flex-wrap gap-2">
            {MANAGEMENT_ANNOUNCEMENT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-[#0D7A72] hover:bg-teal-50/50"
              >
                {locale === 'ru' ? tpl.labelRu : tpl.labelTr}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="hidden" aria-hidden="true">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ann-source-lang" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('sourceLangLabel')}
              </label>
              <select
                id="ann-source-lang"
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value as DemoLanguage)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="tr">Türkçe (TR)</option>
                <option value="ru">Русский (RU)</option>
              </select>
            </div>

            <div>
              <label htmlFor="ann-expires" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('expiresLabel')}
              </label>
              <input
                id="ann-expires"
                type="number"
                required
                min={1}
                max={720}
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ann-title-tr" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('titleTrLabel')} {sourceLanguage === 'tr' ? '*' : ''}
              </label>
              <input
                id="ann-title-tr"
                type="text"
                required={sourceLanguage === 'tr'}
                maxLength={150}
                value={titleTr}
                onChange={(e) => setTitleTr(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ann-title-ru" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('titleRuLabel')} {sourceLanguage === 'ru' ? '*' : ''}
              </label>
              <input
                id="ann-title-ru"
                type="text"
                required={sourceLanguage === 'ru'}
                maxLength={150}
                value={titleRu}
                onChange={(e) => setTitleRu(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ann-body-tr" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('bodyTrLabel')} {sourceLanguage === 'tr' ? '*' : ''}
              </label>
              <textarea
                id="ann-body-tr"
                rows={4}
                required={sourceLanguage === 'tr'}
                maxLength={2000}
                value={bodyTr}
                onChange={(e) => setBodyTr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ann-body-ru" className="mb-1 block text-sm font-semibold text-slate-800">
                {t('bodyRuLabel')} {sourceLanguage === 'ru' ? '*' : ''}
              </label>
              <textarea
                id="ann-body-ru"
                rows={4}
                required={sourceLanguage === 'ru'}
                maxLength={2000}
                value={bodyRu}
                onChange={(e) => setBodyRu(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" size="sm" onClick={handleSimulate}>
              <Languages className="h-4 w-4" />
              {t('simulateButton')}
            </Button>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={isEmergency}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="h-4 w-4 accent-[#C82829]"
              />
              {t('emergencyLabel')}
            </label>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" size="lg" disabled={submitting}>
              <Megaphone className="h-4 w-4" />
              {submitting ? t('submitting') : t('submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
