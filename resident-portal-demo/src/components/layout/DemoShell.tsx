'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Building2, Globe, Home, RotateCcw, ShieldAlert, User } from 'lucide-react'

import { useTelemetry, type TelemetryLanguage } from '@/hooks/useTelemetry'
import { demoFetch } from '@/lib/client/demoFetch'

export interface DemoShellProps {
  locale: TelemetryLanguage
  children: ReactNode
}

export function DemoShell({ locale, children }: DemoShellProps) {
  const t = useTranslations('banner')
  const pathname = usePathname() || `/${locale}`
  const router = useRouter()
  const [resetting, setResetting] = useState(false)
  const [resetToast, setResetToast] = useState(false)

  const roleMode = pathname.includes('/management')
    ? 'management'
    : pathname.includes('/resident')
      ? 'resident'
      : 'landing'

  const { track } = useTelemetry(roleMode, locale)

  const switchLocale = (nextLocale: TelemetryLanguage) => {
    if (nextLocale === locale) return
    track('language_changed', roleMode)
    const stripped = pathname.replace(/^\/(ru|tr)(?=\/|$)/, '')
    const target = `/${nextLocale}${stripped}`
    router.push(target)
  }

  const handleResetDemo = async () => {
    if (resetting) return
    setResetting(true)
    try {
      const res = await demoFetch('/api/demo/session/reset', { method: 'POST' })
      if (res.ok) {
        setResetToast(true)
        window.dispatchEvent(new CustomEvent('demo-session-reset'))
        router.refresh()
        setTimeout(() => setResetToast(false), 3000)
      }
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FA] text-slate-900">
      {/* Non-removable DEMO disclaimer bar (FR-01, FR-12) */}
      <div
        role="region"
        aria-label="Demo disclaimer"
        className="border-b border-amber-300/70 bg-amber-50 text-amber-950"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-900 px-2 py-0.5 text-[11px] font-bold tracking-wider text-amber-50">
              <ShieldAlert className="h-3.5 w-3.5" />
              {t('demoBadge')}
            </span>
            <p className="leading-snug text-amber-950/90">{t('demoNotice')}</p>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:opacity-60"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
            {resetting ? t('resetting') : t('resetDemo')}
          </button>
        </div>
      </div>

      {/* Primary sticky navigation header with context-preserving RU <-> TR toggle */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href={`/${locale}`}
              className="flex items-center gap-2 text-base font-bold tracking-tight text-[#0F2942] hover:opacity-85"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2942] text-xs font-extrabold text-white">
                AR
              </span>
              <span>Akdeniz Residence</span>
            </Link>

            <nav aria-label="Mode switcher" className="hidden items-center gap-1 sm:flex">
              <Link
                href={`/${locale}`}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${
                  roleMode === 'landing'
                    ? 'bg-slate-100 text-[#0F2942]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Home className="h-4 w-4" />
                {t('home')}
              </Link>
              <Link
                href={`/${locale}/resident`}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${
                  roleMode === 'resident'
                    ? 'bg-[#0D7A72]/10 text-[#0B665F]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <User className="h-4 w-4" />
                {t('switchToResident')}
              </Link>
              <Link
                href={`/${locale}/management`}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${
                  roleMode === 'management'
                    ? 'bg-[#0F2942]/10 text-[#0F2942]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-4 w-4" />
                {t('switchToManagement')}
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Context-preserving RU <-> TR switcher (FR-02) */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            >
              <span className="px-2 text-slate-400" aria-hidden="true">
                <Globe className="h-4 w-4" />
              </span>
              <button
                type="button"
                onClick={() => switchLocale('ru')}
                aria-pressed={locale === 'ru'}
                className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition ${
                  locale === 'ru'
                    ? 'bg-[#0F2942] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                RU
              </button>
              <button
                type="button"
                onClick={() => switchLocale('tr')}
                aria-pressed={locale === 'tr'}
                className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition ${
                  locale === 'tr'
                    ? 'bg-[#0F2942] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                TR
              </button>
            </div>
          </div>
        </div>

        {/* Mobile quick role bar */}
        <div className="flex border-t border-slate-100 bg-slate-50/70 px-4 py-1.5 sm:hidden">
          <div className="flex w-full items-center justify-between gap-2 text-xs font-medium">
            <Link
              href={`/${locale}/resident`}
              className={`flex-1 rounded-md py-2 text-center ${
                roleMode === 'resident'
                  ? 'bg-[#0D7A72] font-semibold text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {t('switchToResident')}
            </Link>
            <Link
              href={`/${locale}/management`}
              className={`flex-1 rounded-md py-2 text-center ${
                roleMode === 'management'
                  ? 'bg-[#0F2942] font-semibold text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {t('switchToManagement')}
            </Link>
          </div>
        </div>
      </header>

      {resetToast && (
        <div
          role="status"
          className="border-b border-teal-200 bg-teal-50 px-4 py-2 text-center text-sm font-medium text-teal-900"
        >
          {t('resetSuccess')}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500">
          <span>Akdeniz Residence · Interactive Bilingual Demo (RU / TR)</span>
          <span>KVKK-Safe Sandbox · Zero Resident PII · 30m TTL</span>
        </div>
      </footer>
    </div>
  )
}
