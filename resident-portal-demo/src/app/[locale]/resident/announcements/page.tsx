'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { AlertTriangle, Clock, Languages } from 'lucide-react'

import { ResidentSubNav } from '@/components/layout/ResidentSubNav'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'
import { resolveLocalizedField } from '@/lib/demo-i18n/simulator'
import type { AnnouncementDTO } from '@/lib/sandbox/residentService'

export default function ResidentAnnouncementsPage() {
  const locale = useLocale() as TelemetryLanguage
  const t = useTranslations('resident.announcements')
  const { track } = useTelemetry('resident', locale)

  const [items, setItems] = useState<AnnouncementDTO[]>([])
  const [expiredCount, setExpiredCount] = useState(0)
  const [includeExpired, setIncludeExpired] = useState(false)
  const [expandedOriginals, setExpandedOriginals] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)

  const loadAnnouncements = useCallback(async (withExpired: boolean) => {
    setLoading(true)
    try {
      const res = await demoFetch(
        `/api/demo/announcements${withExpired ? '?includeExpired=true' : ''}`,
        { cache: 'no-store' },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          items: AnnouncementDTO[]
          expiredCount: number
        }
        setItems(data.items || [])
        setExpiredCount(data.expiredCount || 0)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    track('announcement_opened', 'resident')
  }, [track])

  useEffect(() => {
    void loadAnnouncements(includeExpired)
    const onReset = () => void loadAnnouncements(includeExpired)
    window.addEventListener('demo-session-reset', onReset)
    return () => window.removeEventListener('demo-session-reset', onReset)
  }, [includeExpired, loadAnnouncements])

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'tr-TR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso))
    } catch {
      return iso
    }
  }

  return (
    <div className="space-y-6">
      <ResidentSubNav />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{t('subtitle')}</p>
        </div>

        {expiredCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIncludeExpired((prev) => !prev)}
          >
            <Clock className="h-4 w-4" />
            {includeExpired ? t('hideExpired') : `${t('showExpired')} (${expiredCount})`}
          </Button>
        )}
      </div>

      {!loading && items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-600">{t('empty')}</Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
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
            const isFallback = title.isFallbackToOriginal || body.isFallbackToOriginal
            const showOriginalToggle =
              !isFallback &&
              body.originalText.trim().length > 0 &&
              body.originalText.trim() !== body.text.trim()
            const isExpanded = Boolean(expandedOriginals[item.id])

            return (
              <Card
                key={item.id}
                className={`p-5 ${
                  item.isEmergency && !item.isExpired
                    ? 'border-l-4 border-l-[#C82829]'
                    : item.isExpired
                      ? 'opacity-75'
                      : ''
                }`}
              >
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  {item.isEmergency && (
                    <Badge variant="emergency">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {t('emergencyTag')}
                    </Badge>
                  )}
                  {item.isSessionRecord && <Badge variant="teal">{t('sessionTag')}</Badge>}
                  {item.isMachineTranslated && (
                    <Badge variant="amber">
                      <Languages className="h-3.5 w-3.5" />
                      {t('autoTranslatedBadge')}
                    </Badge>
                  )}
                  {item.isExpired && <Badge variant="neutral">{t('expiredBadge')}</Badge>}
                </div>

                <h2 className="text-lg font-bold text-slate-900">{title.text}</h2>

                {isFallback && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    {t('fallbackBanner')}
                  </div>
                )}

                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {body.text}
                </p>

                {showOriginalToggle && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOriginals((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      className="text-xs font-semibold text-[#0D7A72] hover:underline"
                    >
                      {isExpanded ? t('hideOriginal') : t('showOriginal')} (
                      {item.sourceLanguage.toUpperCase()})
                    </button>
                    {isExpanded && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                        <p className="font-semibold text-slate-800">{title.originalText}</p>
                        <p className="mt-1 whitespace-pre-line">{body.originalText}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    {t('publishedAt')}: {formatDate(item.publishedAt)}
                  </span>
                  <span>
                    {t('expiresAt')}: {formatDate(item.expiresAt)}
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
