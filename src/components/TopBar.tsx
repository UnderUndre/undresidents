import type { AppLocale, TenantProfile } from '../core/types.js'
import { UI_COPY } from '../lib/format.js'

export type ActiveSection = 'catalog' | 'calculator' | 'vault' | 'ops'

interface TopBarProps {
  brandName: string
  profile: TenantProfile
  locale: AppLocale
  activeSection: ActiveSection
  onNavigate: (section: ActiveSection) => void
  onPrimaryCta: () => void
}

export function TopBar({
  brandName,
  profile,
  locale,
  activeSection,
  onNavigate,
  onPrimaryCta,
}: TopBarProps) {
  const copy = UI_COPY[locale]
  const isLuxury = profile === 'luxury'

  const ctaLabel =
    profile === 'luxury'
      ? copy.ctaLuxury
      : profile === 'solo_agent'
        ? copy.ctaSolo
        : copy.ctaUrban

  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'catalog', label: copy.navCatalog },
    { id: 'calculator', label: copy.navCalculator },
    ...(profile === 'solo_agent' ? [] : [{ id: 'vault' as const, label: copy.navVault }]),
  ]

  return (
    <header
      className={`sticky top-0 z-40 border-b ${
        isLuxury
          ? 'border-[#E6E2DA] bg-[#FAFAF8]/95 backdrop-blur-sm'
          : 'border-[#E5E5E0] bg-white/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className={`shrink-0 text-left transition-opacity hover:opacity-80 ${
            isLuxury
              ? 'font-editorial text-xl font-medium tracking-tight text-[#171717]'
              : 'text-lg font-semibold tracking-tight text-[#171717]'
          }`}
        >
          {brandName}
        </button>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {navItems.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap text-sm transition-colors ${
                  active
                    ? 'font-medium text-[#171717] underline decoration-[#171717] decoration-[1.5px] underline-offset-8'
                    : 'text-[#52524E] hover:text-[#171717]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <button
          type="button"
          onClick={onPrimaryCta}
          className={`shrink-0 whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors ${
            isLuxury
              ? 'bg-[#1C1917] text-[#FAFAF8] hover:bg-[#292524]'
              : 'rounded-md bg-[#171717] text-white hover:bg-[#2E2E2B]'
          }`}
        >
          {ctaLabel}
        </button>
      </div>
    </header>
  )
}
