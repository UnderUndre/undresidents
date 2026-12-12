import type { AppLocale, Wave1Region } from '../core/types.js'

interface ConsentBannerProps {
  region: Wave1Region
  locale: AppLocale
  onChoice: (accepted: boolean) => void
}

export function ConsentBanner({ region, locale, onChoice }: ConsentBannerProps) {
  const lawLabel = region === 'TR' ? 'KVKK & GDPR' : 'GDPR / ePrivacy'
  return (
    <div
      role="region"
      aria-label="Privacy consent"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl border border-[#D6D3CD] bg-white px-5 py-3.5 shadow-lg"
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="text-xs leading-relaxed text-[#44403C]">
          <span className="font-mono-num font-medium text-[#171717]">{lawLabel}</span> ·{' '}
          {locale === 'ru'
            ? 'Аналитика и маркетинговые скрипты заблокированы до вашего явного согласия. Лиды передаются строго по вашему запросу.'
            : 'Analytics and tracking scripts remain blocked until explicit opt-in. Lead inquiries are processed strictly upon your request.'}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onChoice(false)}
            className="border border-[#D6D3CD] bg-white px-3 py-1.5 text-xs font-medium text-[#44403C] hover:bg-[#F5F4F0]"
          >
            {locale === 'ru' ? 'Только обязательные' : 'Essential Only'}
          </button>
          <button
            type="button"
            onClick={() => onChoice(true)}
            className="bg-[#171717] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2E2E2B]"
          >
            {locale === 'ru' ? 'Принять' : 'Accept Analytics'}
          </button>
        </div>
      </div>
    </div>
  )
}
