'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { AlertTriangle, Check, ImageOff, RotateCcw, Send, ShieldAlert } from 'lucide-react'

import { ResidentSubNav } from '@/components/layout/ResidentSubNav'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import type { PresetPhotoId, TicketCategory } from '@/lib/sandbox/residentService'

const CATEGORIES: TicketCategory[] = ['lighting', 'plumbing', 'elevator', 'cleaning', 'other']

const PRESETS: ReadonlyArray<{ id: PresetPhotoId; src: string }> = [
  { id: 'lamp', src: '/presets/lamp.webp' },
  { id: 'leak', src: '/presets/leak.webp' },
  { id: 'elevator', src: '/presets/elevator.webp' },
  { id: 'trash', src: '/presets/trash.webp' },
]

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

export default function NewResidentTicketPage() {
  const locale = useLocale() as TelemetryLanguage
  const router = useRouter()
  const t = useTranslations('resident.ticketForm')
  const tBanner = useTranslations('banner')
  const { track } = useTelemetry('resident', locale)

  const [category, setCategory] = useState<TicketCategory>('lighting')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [presetPhotoId, setPresetPhotoId] = useState<PresetPhotoId | null>('lamp')
  const [website, setWebsite] = useState('') // Honeypot field

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [quotaExceeded, setQuotaExceeded] = useState(false)
  const [resetting, setResetting] = useState(false)

  const startedTrackedRef = useRef(false)
  // Stable Idempotency-Key per submission draft (EC-6 double-click / retry protection)
  const idempotencyKeyRef = useRef<string>(generateUuidV4())

  const markFormStarted = () => {
    if (!startedTrackedRef.current) {
      startedTrackedRef.current = true
      track('issue_form_started', 'resident')
    }
  }

  const handleResetQuota = async () => {
    setResetting(true)
    try {
      const res = await demoFetch('/api/demo/session/reset', { method: 'POST' })
      if (res.ok) {
        setQuotaExceeded(false)
        setErrorMsg(null)
        idempotencyKeyRef.current = generateUuidV4()
        window.dispatchEvent(new CustomEvent('demo-session-reset'))
      }
    } finally {
      setResetting(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setErrorMsg(null)
    setQuotaExceeded(false)
    setSubmitting(true)

    try {
      const res = await demoFetch('/api/demo/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          category,
          location: location.trim(),
          description: description.trim(),
          sourceLanguage: locale,
          presetPhotoId,
          website,
        }),
      })

      if (res.status === 201 || res.status === 200) {
        const data = (await res.json()) as { ticketToken: string }
        track('issue_form_completed', 'resident')
        idempotencyKeyRef.current = generateUuidV4()
        router.push(`/${locale}/resident/tickets/${data.ticketToken}`)
        return
      }

      if (res.status === 422) {
        setQuotaExceeded(true)
        return
      }

      if (res.status === 429) {
        setErrorMsg(t('errorRateLimit'))
        return
      }

      // Preserve user input on error (EC-6) and rotate key on 400 validation errors
      if (res.status === 400) {
        idempotencyKeyRef.current = generateUuidV4()
      }
      setErrorMsg(t('errorGeneric'))
    } catch {
      // Preserve form state + keep same Idempotency-Key for safe retry (EC-6)
      setErrorMsg(t('errorGeneric'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <ResidentSubNav />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
          {t('title')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t('subtitle')}</p>
      </div>

      {/* Explicit Zero-PII Warning (FR-06, NFR-07) */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <p className="font-bold">{t('zeroPiiWarningTitle')}</p>
          <p className="mt-0.5 text-amber-900/90">{t('zeroPiiWarningBody')}</p>
        </div>
      </div>

      {quotaExceeded && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C82829]" />
            <div>
              <p className="font-bold">{t('errorQuotaTitle')}</p>
              <p className="text-red-900">{t('errorQuotaBody')}</p>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={handleResetQuota} disabled={resetting}>
            <RotateCcw className="h-4 w-4" />
            {tBanner('resetDemo')}
          </Button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#B42318]"
        >
          {errorMsg}
        </div>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Honeypot field hidden from human users */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="ticket-website">Website</label>
            <input
              id="ticket-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ticket-category"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                {t('categoryLabel')}
              </label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => {
                  markFormStarted()
                  setCategory(e.target.value as TicketCategory)
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0D7A72] focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`categories.${cat}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-location"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                {t('locationLabel')} *
              </label>
              <input
                id="ticket-location"
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder={t('locationPlaceholder')}
                value={location}
                onFocus={markFormStarted}
                onChange={(e) => setLocation(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0D7A72] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-description"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              {t('descriptionLabel')} *
            </label>
            <textarea
              id="ticket-description"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              placeholder={t('descriptionPlaceholder')}
              value={description}
              onFocus={markFormStarted}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          {/* 4 Static WebP Preset Selector (FR-06, NFR-07 — zero binary uploads) */}
          <div>
            <p className="text-sm font-semibold text-slate-800">{t('presetPhotoLabel')}</p>
            <p className="mt-0.5 text-xs text-slate-500">{t('presetPhotoHint')}</p>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {PRESETS.map((preset) => {
                const selected = presetPhotoId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      markFormStarted()
                      setPresetPhotoId(preset.id)
                    }}
                    className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${
                      selected
                        ? 'border-[#0D7A72] ring-2 ring-[#0D7A72]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={t(`presets.${preset.id}`)}
                      className="h-24 w-full object-cover"
                    />
                    <div className="bg-white px-2 py-1.5 text-xs font-medium text-slate-800">
                      {t(`presets.${preset.id}`)}
                    </div>
                    {selected && (
                      <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#0D7A72] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => {
                  markFormStarted()
                  setPresetPhotoId(null)
                }}
                className={`flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl border-2 p-3 text-center text-xs font-medium transition ${
                  presetPhotoId === null
                    ? 'border-[#0D7A72] bg-teal-50/50 text-[#0B665F]'
                    : 'border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:border-slate-400'
                }`}
              >
                <ImageOff className="h-5 w-5" />
                {t('noPhoto')}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="secondary" size="lg" disabled={submitting}>
              <Send className="h-4 w-4" />
              {submitting ? t('submitting') : t('submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
