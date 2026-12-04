'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CheckCircle2, Send, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'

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

export function PilotRequestForm() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('management.pilot')
  const { track } = useTelemetry('management', locale)

  const [pilotTier, setPilotTier] = useState<'PAID' | 'DISCUSS'>('PAID')
  const [companyOrComplexName, setCompanyOrComplexName] = useState('')
  const [city, setCity] = useState('')
  const [objectCount, setObjectCount] = useState('1')
  const [unitCount, setUnitCount] = useState('120')
  const [requiredLanguages, setRequiredLanguages] = useState('TR, RU')
  const [currentTool, setCurrentTool] = useState('')
  const [decisionMakerRole, setDecisionMakerRole] = useState('')
  const [hasDedicatedOperator, setHasDedicatedOperator] = useState(true)
  const [needsWhatsappBridge, setNeedsWhatsappBridge] = useState(false)
  const [primaryPain, setPrimaryPain] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactPhoneOrEmail, setContactPhoneOrEmail] = useState('')
  const [kvkkNoticeAccepted, setKvkkNoticeAccepted] = useState(false)
  const [website, setWebsite] = useState('') // Honeypot

  const [kvkkModalOpen, setKvkkModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)

  const startedRef = useRef(false)
  const idempotencyKeyRef = useRef(generateUuidV4())

  const markStarted = () => {
    if (!startedRef.current) {
      startedRef.current = true
      track('pilot_form_started', 'management')
    }
  }

  const handleTierSelect = (tier: 'PAID' | 'DISCUSS') => {
    markStarted()
    setPilotTier(tier)
    if (tier === 'PAID') {
      track('paid_pilot_selected', 'management')
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setErrorMsg(null)
    setSubmitting(true)

    try {
      const res = await demoFetch('/api/pilot-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          companyOrComplexName: companyOrComplexName.trim(),
          city: city.trim(),
          objectCount: Number(objectCount),
          unitCount: Number(unitCount),
          requiredLanguages: requiredLanguages.trim(),
          hasDedicatedOperator,
          currentTool: currentTool.trim(),
          needsWhatsappBridge,
          primaryPain: primaryPain.trim(),
          decisionMakerRole: decisionMakerRole.trim(),
          pilotTier,
          contactName: contactName.trim(),
          contactPhoneOrEmail: contactPhoneOrEmail.trim(),
          kvkkNoticeAccepted,
          kvkkNoticeVersion: 'v1.0-2026-12',
          website,
        }),
      })

      if (res.status === 201 || res.status === 200) {
        const data = (await res.json()) as { referenceId: string }
        track('pilot_form_completed', 'management')
        idempotencyKeyRef.current = generateUuidV4()
        setSubmittedRef(data.referenceId)
        return
      }

      if (res.status === 429) {
        setErrorMsg(t('errorRateLimit'))
        return
      }

      if (res.status === 400) {
        idempotencyKeyRef.current = generateUuidV4()
      }
      setErrorMsg(t('errorGeneric'))
    } catch {
      setErrorMsg(t('errorGeneric'))
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedRef) {
    return (
      <Card id="pilot-request-form" className="border-2 border-[#0D7A72] bg-teal-50/40 p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#0D7A72]" />
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-[#0F2942]">{t('successTitle')}</h2>
            <p className="text-sm font-semibold text-[#0B665F]">
              {t('successRefLabel')}: <span className="font-mono">{submittedRef}</span>
            </p>
            <p className="text-sm leading-relaxed text-slate-700">{t('successNextSteps')}</p>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card id="pilot-request-form" className="p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">{t('title')}</h2>
        <p className="mt-1.5 text-sm text-slate-600">{t('subtitle')}</p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#B42318]"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Honeypot */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="pilot-website">Website</label>
          <input
            id="pilot-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        {/* Pilot Tier selector: PAID vs DISCUSS (FR-10) */}
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-800">{t('tierLabel')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleTierSelect('PAID')}
              className={`rounded-xl border-2 p-4 text-left transition ${
                pilotTier === 'PAID'
                  ? 'border-[#0D7A72] bg-teal-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2942]">{t('tierPaidTitle')}</span>
                <Badge variant="teal">PAID</Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{t('tierPaidDesc')}</p>
            </button>

            <button
              type="button"
              onClick={() => handleTierSelect('DISCUSS')}
              className={`rounded-xl border-2 p-4 text-left transition ${
                pilotTier === 'DISCUSS'
                  ? 'border-[#0F2942] bg-slate-50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2942]">{t('tierDiscussTitle')}</span>
                <Badge variant="navy">DISCUSS</Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{t('tierDiscussDesc')}</p>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pilot-company" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('companyLabel')} *
            </label>
            <input
              id="pilot-company"
              type="text"
              required
              minLength={2}
              maxLength={120}
              placeholder={t('companyPlaceholder')}
              value={companyOrComplexName}
              onFocus={markStarted}
              onChange={(e) => setCompanyOrComplexName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-city" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('cityLabel')} *
            </label>
            <input
              id="pilot-city"
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder={t('cityPlaceholder')}
              value={city}
              onFocus={markStarted}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-objects" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('objectCountLabel')} *
            </label>
            <input
              id="pilot-objects"
              type="number"
              required
              min={1}
              max={500}
              value={objectCount}
              onFocus={markStarted}
              onChange={(e) => setObjectCount(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-units" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('unitCountLabel')} *
            </label>
            <input
              id="pilot-units"
              type="number"
              required
              min={1}
              max={50000}
              value={unitCount}
              onFocus={markStarted}
              onChange={(e) => setUnitCount(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-langs" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('languagesLabel')} *
            </label>
            <input
              id="pilot-langs"
              type="text"
              required
              minLength={2}
              maxLength={64}
              value={requiredLanguages}
              onFocus={markStarted}
              onChange={(e) => setRequiredLanguages(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-tool" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('currentToolLabel')} *
            </label>
            <input
              id="pilot-tool"
              type="text"
              required
              minLength={2}
              maxLength={120}
              placeholder={t('currentToolPlaceholder')}
              value={currentTool}
              onFocus={markStarted}
              onChange={(e) => setCurrentTool(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-role" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('roleLabel')} *
            </label>
            <input
              id="pilot-role"
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder={t('rolePlaceholder')}
              value={decisionMakerRole}
              onFocus={markStarted}
              onChange={(e) => setDecisionMakerRole(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pilot-contact-name" className="mb-1.5 block text-sm font-semibold text-slate-800">
              {t('contactNameLabel')} *
            </label>
            <input
              id="pilot-contact-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              placeholder={t('contactNamePlaceholder')}
              value={contactName}
              onFocus={markStarted}
              onChange={(e) => setContactName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pilot-contact-channel" className="mb-1.5 block text-sm font-semibold text-slate-800">
            {t('contactPhoneOrEmailLabel')} *
          </label>
          <input
            id="pilot-contact-channel"
            type="text"
            required
            minLength={5}
            maxLength={120}
            placeholder={t('contactPhoneOrEmailPlaceholder')}
            value={contactPhoneOrEmail}
            onFocus={markStarted}
            onChange={(e) => setContactPhoneOrEmail(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0D7A72] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="pilot-pain" className="mb-1.5 block text-sm font-semibold text-slate-800">
            {t('painLabel')}
          </label>
          <textarea
            id="pilot-pain"
            rows={3}
            maxLength={1000}
            placeholder={t('painPlaceholder')}
            value={primaryPain}
            onFocus={markStarted}
            onChange={(e) => setPrimaryPain(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#0D7A72] focus:outline-none"
          />
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={hasDedicatedOperator}
              onChange={(e) => {
                markStarted()
                setHasDedicatedOperator(e.target.checked)
              }}
              className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#0D7A72]"
            />
            <span>{t('hasOperatorLabel')}</span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={needsWhatsappBridge}
              onChange={(e) => {
                markStarted()
                setNeedsWhatsappBridge(e.target.checked)
              }}
              className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#0D7A72]"
            />
            <span>{t('needsWhatsappLabel')}</span>
          </label>
        </div>

        {/* Mandatory KVKK Aydınlatma Metni Checkbox (FR-10, KVKK Art. 10) */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              required
              checked={kvkkNoticeAccepted}
              onChange={(e) => {
                markStarted()
                setKvkkNoticeAccepted(e.target.checked)
              }}
              className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#0D7A72]"
            />
            <span>
              {t('kvkkCheckboxPrefix')}
              <button
                type="button"
                onClick={() => setKvkkModalOpen(true)}
                className="font-semibold text-[#0D7A72] underline hover:text-[#0A625B]"
              >
                {t('kvkkLinkText')}
              </button>
              {t('kvkkCheckboxSuffix')}
            </span>
          </label>
        </div>

        <Button type="submit" variant="primary" size="lg" disabled={submitting}>
          <Send className="h-4 w-4" />
          {submitting ? t('submitting') : t('submit')}
        </Button>
      </form>

      <Dialog open={kvkkModalOpen} onClose={() => setKvkkModalOpen(false)} title={t('kvkkModalTitle')}>
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D7A72]">
            <ShieldCheck className="h-4 w-4" />
            <span>KVKK Law No. 6698 · Art. 10 &amp; Art. 11</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-700">{t('kvkkModalBody')}</p>
        </div>
      </Dialog>
    </Card>
  )
}
