import { Briefcase, ArrowLeft } from 'lucide-react'
import type { AppLocale, AreaUnit, TenantProfile, Wave1Region } from '../core/types.js'
import type { TenantShowcase } from '../lib/api.js'
import { UI_COPY } from '../lib/format.js'
import type { ActiveSection } from './TopBar.js'

interface DemoSwitcherBarProps {
  tenants: TenantShowcase[]
  activeTenant: TenantShowcase
  activeProfile: TenantProfile
  locale: AppLocale
  currency: string
  areaUnit: AreaUnit
  activeSection: ActiveSection
  onSelectTenant: (slug: string) => void
  onSelectProfile: (profile: TenantProfile) => void
  onSelectLocale: (locale: AppLocale) => void
  onSelectCurrency: (currency: string) => void
  onSelectAreaUnit: (unit: AreaUnit) => void
  onNavigate: (section: ActiveSection) => void
}

const REGION_SHORT: Record<Wave1Region, { en: string; ru: string }> = {
  UAE: { en: 'UAE · Dubai', ru: 'ОАЭ · Дубай' },
  CY: { en: 'CY · Limassol', ru: 'Кипр · Лимасол' },
  ES: { en: 'ES · Costa Blanca', ru: 'Испания · Коста-Бланка' },
  AM: { en: 'AM · Yerevan', ru: 'Армения · Ереван' },
  TR: { en: 'TR · Istanbul', ru: 'Турция · Стамбул' },
  GE: { en: 'GE · Tbilisi', ru: 'Грузия · Тбилиси' },
}

export function DemoSwitcherBar({
  tenants,
  activeTenant,
  activeProfile,
  locale,
  currency,
  areaUnit,
  activeSection,
  onSelectTenant,
  onSelectProfile,
  onSelectLocale,
  onSelectCurrency,
  onSelectAreaUnit,
  onNavigate,
}: DemoSwitcherBarProps) {
  const copy = UI_COPY[locale]
  const isOpsOpen = activeSection === 'ops'

  const profiles: Array<{ id: TenantProfile; label: string }> = [
    { id: 'urban_agency', label: copy.profileUrban },
    { id: 'luxury', label: copy.profileLuxury },
    { id: 'solo_agent', label: copy.profileSolo },
  ]

  const mobileLinks: ActiveSection[] =
    activeProfile === 'solo_agent' ? ['catalog', 'calculator'] : ['catalog', 'calculator', 'vault']

  return (
    <div className="border-b border-[#E7E5E0] bg-[#F4F3EF]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-2 text-xs text-[#44403C]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="font-mono-num uppercase tracking-wider text-[#78716C]">
            {locale === 'ru' ? 'Профиль' : 'Profile'}
          </span>
          <div className="flex items-center gap-3">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProfile(p.id)}
                className={`transition-colors ${
                  activeProfile === p.id
                    ? 'font-semibold text-[#171717] underline decoration-[#171717] underline-offset-4'
                    : 'text-[#57534E] hover:text-[#171717]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <span className="hidden text-[#D6D3CD] sm:inline">|</span>

          <label className="flex items-center gap-2">
            <span className="font-mono-num uppercase tracking-wider text-[#78716C]">
              {locale === 'ru' ? 'Рынок' : 'Market'}
            </span>
            <select
              aria-label="Select Wave 1 Market"
              value={activeTenant.slug}
              onChange={(e) => onSelectTenant(e.target.value)}
              className="border border-[#D6D3CD] bg-white px-2.5 py-1 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
            >
              {tenants.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {REGION_SHORT[t.marketRegion][locale]} — {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            {(['en', 'ru'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onSelectLocale(lang)}
                className={`px-1.5 py-0.5 font-mono-num uppercase ${
                  locale === lang
                    ? 'bg-[#171717] text-white'
                    : 'text-[#57534E] hover:text-[#171717]'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <span className="text-[#D6D3CD]">·</span>

          <select
            aria-label="Display Currency"
            value={currency}
            onChange={(e) => onSelectCurrency(e.target.value)}
            className="bg-transparent font-mono-num text-xs font-medium text-[#171717] focus:outline-none"
          >
            {activeTenant.enabledCurrencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <span className="text-[#D6D3CD]">·</span>

          <div className="flex items-center gap-1.5">
            {(['sqm', 'sqft'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => onSelectAreaUnit(unit)}
                className={`font-mono-num ${
                  areaUnit === unit
                    ? 'font-semibold text-[#171717] underline underline-offset-4'
                    : 'text-[#57534E] hover:text-[#171717]'
                }`}
              >
                {unit === 'sqm' ? 'm²' : 'sq ft'}
              </button>
            ))}
          </div>

          <span className="hidden text-[#D6D3CD] sm:inline">|</span>

          <button
            type="button"
            onClick={() => onNavigate(isOpsOpen ? 'catalog' : 'ops')}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
              isOpsOpen
                ? 'border-[#171717] bg-[#171717] text-white hover:bg-[#2E2E2B]'
                : 'border-[#CFCBC2] bg-white text-[#292524] hover:border-[#171717]'
            }`}
          >
            {isOpsOpen ? (
              <>
                <ArrowLeft className="h-3 w-3" />
                {locale === 'ru' ? 'Назад на сайт' : 'Back to Site'}
              </>
            ) : (
              <>
                <Briefcase className="h-3 w-3" />
                {locale === 'ru' ? 'Кабинет агентства' : 'Agency Backoffice'}
              </>
            )}
          </button>
        </div>

        <div className="flex w-full items-center gap-4 border-t border-[#E7E5E0] pt-2 md:hidden">
          {mobileLinks.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onNavigate(sec)}
              className={`text-xs ${
                activeSection === sec ? 'font-semibold text-[#171717]' : 'text-[#57534E]'
              }`}
            >
              {sec === 'catalog'
                ? copy.navCatalog
                : sec === 'calculator'
                  ? copy.navCalculator
                  : copy.navVault}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
