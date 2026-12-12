import { useCallback, useEffect, useState } from 'react'

type DemoHealth = {
  url: string
  healthy: boolean
  status: number | null
  error: string | null
}

type DemoStatus = {
  core: DemoHealth
  resident: DemoHealth
}

type Locale = 'ru' | 'en'

type Copy = {
  title: string
  subtitle: string
  coreLabel: string
  coreTitle: string
  coreDescription: string
  coreBadges: string[]
  coreOpen: string
  residentLabel: string
  residentTitle: string
  residentDescription: string
  residentBadges: string[]
  residentOpenRu: string
  residentOpenTr: string
  residentManagementRu: string
  residentManagementTr: string
  statusOnline: string
  statusOffline: string
  statusChecking: string
  note: string
  footer: string
}

const COPY: Record<Locale, Copy> = {
  ru: {
    title: 'Выберите, что посмотреть',
    subtitle:
      'Одно демо показывает недвижимость в разных городах, другое помогает жильцу и управляющей компании решать бытовые вопросы. Оба открываются в браузере.',
    coreLabel: 'Недвижимость',
    coreTitle: 'Платформа недвижимости',
    coreDescription:
      'Ищите дома и квартиры в разных городах, сравнивайте цены, считайте расходы на сделку и отправляйте заявки. Подходит для покупателей и агентов.',
    coreBadges: ['Разные города', 'Сравнение цен', 'Расчёт сделки'],
    coreOpen: 'Открыть недвижимость',
    residentLabel: 'Жильё и управление',
    residentTitle: 'Портал жилья и управления',
    residentDescription:
      'Житель и управляющая компания видят заявку на ремонт или починку, отвечают друг другу и видят статус. Работает по-русски и по-турецки.',
    residentBadges: ['Русский / турецкий', 'Заявки', 'Статус'],
    residentOpenRu: 'Жителю · русский',
    residentOpenTr: 'Жителю · турецкий',
    residentManagementRu: 'Управляющая компания · русский',
    residentManagementTr: 'Управляющая компания · турецкий',
    statusOnline: 'работает',
    statusOffline: 'не работает',
    statusChecking: 'проверяю',
    note: 'Оба демо открываются в новых вкладках. Выберите то, что интересно, и посмотрите по очереди.',
    footer: 'UnderUndre · Better Under Undre · демо без реальных персональных данных',
  },
  en: {
    title: 'Choose what to try',
    subtitle:
      'One demo shows property listings in different cities, the other helps residents and building management with everyday repairs. Both open in your browser.',
    coreLabel: 'Real estate',
    coreTitle: 'Property platform',
    coreDescription:
      'Search homes and apartments in different cities, compare prices, estimate closing costs and send enquiries. Made for buyers and agents.',
    coreBadges: ['Different cities', 'Price comparison', 'Deal costs'],
    coreOpen: 'Explore real estate',
    residentLabel: 'Home & management',
    residentTitle: 'Resident and management portal',
    residentDescription:
      'Residents and building management can share repair requests, reply to each other and see the status. Available in Russian and Turkish.',
    residentBadges: ['Russian / Turkish', 'Requests', 'Status'],
    residentOpenRu: 'Resident · Russian',
    residentOpenTr: 'Resident · Turkish',
    residentManagementRu: 'Building management · Russian',
    residentManagementTr: 'Building management · Turkish',
    statusOnline: 'available',
    statusOffline: 'unavailable',
    statusChecking: 'checking',
    note: 'Both demos open in new tabs. Pick what interests you and try them one after another.',
    footer: 'UnderUndre · Better Under Undre · demos without real personal data',
  },
}

function StatusPill({ healthy, label }: { healthy: boolean | null; label: string }) {
  const tone =
    healthy === true
      ? 'border-teal-200 bg-teal-50 text-teal-950'
      : healthy === false
        ? 'border-red-200 bg-red-50 text-red-950'
        : 'border-[#D6D3CD] bg-stone-100 text-[#57534E]'

  const dot =
    healthy === true
      ? 'bg-[#0D7A72]'
      : healthy === false
        ? 'bg-[#C82829]'
        : 'bg-[#A8A29E]'

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${tone}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  )
}

type DemoCardProps = {
  label: string
  title: string
  description: string
  badges: string[]
  healthy: boolean | null
  statusLabel: string
  primaryLabel: string
  primaryHref: string
  secondaryLinks?: Array<{ label: string; href: string }>
}

function DemoCard({
  label,
  title,
  description,
  badges,
  healthy,
  statusLabel,
  primaryLabel,
  primaryHref,
  secondaryLinks,
}: DemoCardProps) {
  return (
    <article className="flex flex-col rounded-xl border border-[#D6D3CD] bg-white p-6 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mt-1 text-xs font-medium uppercase tracking-wider text-[#78716C]">{label}</div>
        </div>
        <StatusPill healthy={healthy} label={statusLabel} />
      </div>

      <h2 className="mt-4 font-editorial text-2xl font-medium leading-tight text-[#171717]">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{description}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {badges.map((badge) => (
          <span
            key={badge}
            className="rounded-full border border-[#E5E5E0] bg-[#FAFAF8] px-2.5 py-1 text-[11px] text-[#57534E]"
          >
            {badge}
          </span>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <div className="flex flex-wrap gap-3">
          <a
            href={primaryHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[#171717] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2E2E2B]"
          >
            {primaryLabel}
          </a>
          {secondaryLinks?.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-[#171717] bg-white px-4 py-2.5 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F5F4F0]"
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </article>
  )
}

export function DemosLauncher() {
  const [locale, setLocale] = useState<Locale>('ru')
  const [status, setStatus] = useState<DemoStatus | null>(null)
  const copy = COPY[locale]

  useEffect(() => {
    const previousTitle = document.title
    document.title = locale === 'ru' ? 'UnderUndre · Попробовать демо' : 'UnderUndre · Try the demos'
    return () => {
      document.title = previousTitle
    }
  }, [locale])

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/demos/status', { cache: 'no-store' })
      if (!response.ok) return
      setStatus((await response.json()) as DemoStatus)
    } catch {
      setStatus(null)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 8_000)
    return () => window.clearInterval(timer)
  }, [load])

  const coreHealthy = status?.core.healthy ?? null
  const residentHealthy = status?.resident.healthy ?? null
  const residentOrigin = status ? new URL(status.resident.url).origin : 'http://localhost:3000'

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#171717]">
      <header className="border-b border-[#E5E5E0] bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center bg-[#171717] text-sm font-bold text-white">UU</div>
            <div>
              <div className="text-sm font-semibold tracking-tight">UNDERUNDRE</div>
              <div className="font-mono-num text-[11px] uppercase tracking-wider text-[#78716C]">
                {locale === 'ru' ? 'Демо-центр · Better Under Undre' : 'Demo Center · Better Under Undre'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#D6D3CD] bg-[#FAFAF8] p-1">
            {(['ru', 'en'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLocale(option)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  locale === option
                    ? 'bg-[#171717] text-white'
                    : 'text-[#57534E] hover:bg-white'
                }`}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10 sm:py-14">
        <div className="max-w-3xl">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.2em] text-[#0D7A72]">
            {locale === 'ru' ? 'Два демо · выберите одно' : 'Two demos · choose one'}
          </div>
          <h1 className="mt-3 font-editorial text-4xl font-medium leading-[1.05] tracking-tight text-[#171717] sm:text-5xl">
            {copy.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#57534E]">{copy.subtitle}</p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <DemoCard
            label={copy.coreLabel}
            title={copy.coreTitle}
            description={copy.coreDescription}
            badges={copy.coreBadges}
            healthy={coreHealthy}
            statusLabel={coreHealthy === true ? copy.statusOnline : coreHealthy === false ? copy.statusOffline : copy.statusChecking}
            primaryLabel={copy.coreOpen}
            primaryHref="/core"
          />

          <DemoCard
            label={copy.residentLabel}
            title={copy.residentTitle}
            description={copy.residentDescription}
            badges={copy.residentBadges}
            healthy={residentHealthy}
            statusLabel={residentHealthy === true ? copy.statusOnline : residentHealthy === false ? copy.statusOffline : copy.statusChecking}
            primaryLabel={copy.residentOpenRu}
            primaryHref={`${residentOrigin}/ru/resident`}
            secondaryLinks={[
              { label: copy.residentManagementRu, href: `${residentOrigin}/ru/management` },
              { label: copy.residentOpenTr, href: `${residentOrigin}/tr/resident` },
              { label: copy.residentManagementTr, href: `${residentOrigin}/tr/management` },
            ]}
          />
        </div>

        <section className="mt-8 rounded-xl border border-[#D6D3CD] bg-white p-6">
          <p className="text-sm leading-relaxed text-[#57534E]">{copy.note}</p>
        </section>
      </main>

      <footer className="mt-10 border-t border-[#E5E5E0] bg-white">
        <div className="mx-auto max-w-6xl px-6 py-6 font-mono-num text-[11px] text-[#78716C]">
          {copy.footer}
        </div>
      </footer>
    </div>
  )
}