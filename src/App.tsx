import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react'
import type {
  AppLocale,
  AreaUnit,
  PropertyRecord,
  TenantProfile,
} from './core/types.js'
import type { CatalogPin, PrivateClientProfile, TenantShowcase } from './lib/api.js'
import { fetchTenants, searchCatalog, triggerMessengerClick } from './lib/api.js'
import {
  convertCurrency,
  formatArea,
  formatBathrooms,
  formatMoney,
  formatRooms,
  pickLocale,
  UI_COPY,
} from './lib/format.js'
import { BrokerageOpsView } from './components/BrokerageOpsView.js'
import { ClosingCostCalculator } from './components/ClosingCostCalculator.js'
import { ConsentBanner } from './components/ConsentBanner.js'
import { DemoSwitcherBar } from './components/DemoSwitcherBar.js'
import { PrivateVaultView } from './components/PrivateVaultView.js'
import { PropertyDetailModal } from './components/PropertyDetailModal.js'
import { TopBar, type ActiveSection } from './components/TopBar.js'
import { DemosLauncher } from './components/DemosLauncher.js'

const InteractiveMap = lazy(() => import('./components/InteractiveMap.js'))

function App() {
  const [tenants, setTenants] = useState<TenantShowcase[]>([])
  const [activeTenantSlug, setActiveTenantSlug] = useState<string>('dubai-meridian')
  const [activeProfile, setActiveProfile] = useState<TenantProfile>('urban_agency')
  const [locale, setLocale] = useState<AppLocale>('en')
  const [currency, setCurrency] = useState<string>('AED')
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('sqm')
  const [activeSection, setActiveSection] = useState<ActiveSection>('catalog')

  // Filters (max 4 primary horizontal controls in Urban Brokerage profile)
  const [txFilter, setTxFilter] = useState<'all' | 'sale' | 'rent'>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [bedroomsMin, setBedroomsMin] = useState<number>(0)
  const [relocationOnly, setRelocationOnly] = useState<boolean>(false)
  const [activePolygon, setActivePolygon] = useState<Array<[number, number]> | null>(null)
  const [activeBbox, setActiveBbox] = useState<string | null>(null)
  const [luxuryMapOpen, setLuxuryMapOpen] = useState<boolean>(false)

  // Catalog state
  const [properties, setProperties] = useState<PropertyRecord[]>([])
  const [pins, setPins] = useState<CatalogPin[]>([])
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true)
  const [selectedProperty, setSelectedProperty] = useState<PropertyRecord | null>(null)
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(null)

  // VOW Private Vault Auth (STRICTLY in React memory, never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [authClient, setAuthClient] = useState<PrivateClientProfile | null>(null)

  // Consent banner per GDPR/KVKK jurisdiction
  const [consentDismissed, setConsentDismissed] = useState<Record<string, boolean>>({})

  // Solo advisor direct messenger feedback
  const [soloDirectNotice, setSoloDirectNotice] = useState<string | null>(null)

  useEffect(() => {
    void fetchTenants().then((res) => {
      setTenants(res.tenants)
      const first = res.tenants[0]
      if (first) {
        setActiveTenantSlug(first.slug)
        setActiveProfile(first.profile)
        setCurrency(first.defaultCurrency)
        setAreaUnit(first.areaUnit)
      }
    })
  }, [])

  const activeTenant = useMemo(
    () => tenants.find((t) => t.slug === activeTenantSlug) ?? tenants[0] ?? null,
    [tenants, activeTenantSlug],
  )

  const handleSelectTenant = (slug: string) => {
    const next = tenants.find((t) => t.slug === slug)
    if (!next) return
    setActiveTenantSlug(next.slug)
    setActiveProfile(next.profile)
    setCurrency(next.defaultCurrency)
    setAreaUnit(next.areaUnit)
    setActivePolygon(null)
    setActiveBbox(null)
    setLuxuryMapOpen(false)
    setSelectedProperty(null)
    setAuthToken(null)
    setAuthClient(null)
    setSoloDirectNotice(null)
  }

  const loadCatalog = useCallback(async () => {
    if (!activeTenant) return
    setLoadingCatalog(true)
    try {
      const res = await searchCatalog({
        tenantSlug: activeTenant.slug,
        tx: txFilter,
        propertyType: typeFilter,
        bedroomsMin,
        addressRegistrationSupported: relocationOnly,
        bbox: activeBbox ?? undefined,
        polygon: activePolygon ?? undefined,
        authToken,
      })
      setProperties(res.items)
      setPins(res.pins)
    } finally {
      setLoadingCatalog(false)
    }
  }, [activeTenant, txFilter, typeFilter, bedroomsMin, relocationOnly, activeBbox, activePolygon, authToken])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  const copy = UI_COPY[locale]

  if (!activeTenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAF8] text-sm text-[#57534E]">
        Loading multi-market platform…
      </div>
    )
  }

  const primaryAgent = activeTenant.agents[0]
  const publicProperties = properties.filter((p) => p.visibility === 'public')
  const privateProperties = properties.filter((p) => p.visibility === 'private_client')
  const heroProperty = publicProperties[0] ?? properties[0]

  const handlePrimaryCta = () => {
    if (activeProfile === 'luxury') {
      setActiveSection('vault')
      return
    }
    if (heroProperty) {
      setSelectedProperty(heroProperty)
    }
  }

  const handleSoloMessenger = async (channel: 'whatsapp' | 'telegram') => {
    const res = await triggerMessengerClick({
      tenantSlug: activeTenant.slug,
      channel,
      propertyId: heroProperty?.id,
      originPageUrl: window.location.href,
      utmSource: 'solo_hero',
    })
    if (res.ok && res.leadId) {
      setSoloDirectNotice(
        locale === 'ru'
          ? `Обращение (${channel.toUpperCase()}) зафиксировано в CRM · ID ${res.leadId}`
          : `${channel.toUpperCase()} inquiry recorded in CRM · ID ${res.leadId}`,
      )
    }
  }

  const renderPropertyCard = (prop: PropertyRecord, variant: 'compact' | 'editorial') => {
    const converted =
      prop.priceAmount !== null ? convertCurrency(prop.priceAmount, prop.priceCurrency, currency) : null
    const isHovered = hoveredPropertyId === prop.id

    return (
      <article
        key={prop.id}
        onMouseEnter={() => setHoveredPropertyId(prop.id)}
        onMouseLeave={() => setHoveredPropertyId(null)}
        onClick={() => setSelectedProperty(prop)}
        className={`group cursor-pointer border bg-white transition-colors ${
          isHovered ? 'border-[#171717]' : 'border-[#E5E5E0] hover:border-[#171717]'
        }`}
      >
        <div
          className={`relative overflow-hidden bg-[#ECEAE4] ${
            variant === 'editorial' ? 'aspect-[16/10]' : 'aspect-[16/10]'
          }`}
        >
          <img
            src={prop.heroImage.url}
            alt={pickLocale(prop.heroImage.alt, locale)}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          {prop.visibility === 'private_client' && (
            <div className="absolute left-3 top-3 bg-[#171717]/90 px-2.5 py-1 font-mono-num text-[10px] uppercase tracking-wider text-white">
              NDA Vault
            </div>
          )}
        </div>

        <div className={variant === 'editorial' ? 'p-6' : 'p-4'}>
          <div className="flex items-baseline justify-between gap-3">
            <div className="font-mono-num text-lg font-medium text-[#171717]">
              {formatMoney(converted, currency, locale, prop.priceDisplayMode)}
            </div>
            <span className="font-mono-num text-[11px] uppercase tracking-wider text-[#78716C]">
              {prop.transactionType === 'rent' ? copy.forRent : copy.forSale}
            </span>
          </div>

          <h3
            className={`mt-1.5 text-[#171717] ${
              variant === 'editorial'
                ? 'font-editorial text-2xl font-medium leading-snug'
                : 'text-base font-semibold leading-snug'
            }`}
          >
            {pickLocale(prop.title, locale)}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#57534E]">
            <span>{prop.address.district}</span>
            <span className="text-[#D6D3CD]">·</span>
            <span>{formatRooms(prop, activeTenant.roomCountDisplayMode, locale)}</span>
            <span className="text-[#D6D3CD]">·</span>
            <span>{formatBathrooms(prop.bathroomsFull, prop.bathroomsPartial, locale)}</span>
            <span className="text-[#D6D3CD]">·</span>
            <span className="font-mono-num">{formatArea(prop.interiorAreaSqm, areaUnit, locale)}</span>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#F0EEE8] pt-3 text-[11px] text-[#78716C]">
            <span className="font-mono-num">
              {prop.complianceMeta.uaeTrakheesiPermit
                ? `Trakheesi ${prop.complianceMeta.uaeTrakheesiPermit}`
                : prop.complianceMeta.trTasinmazNo
                  ? `EİDS ${prop.complianceMeta.trTasinmazNo}`
                  : prop.trustAndCadastre.cadastralCode
                    ? `Cadastre ${prop.trustAndCadastre.cadastralCode}`
                    : prop.listingKey}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#171717] group-hover:underline">
              {copy.viewDetails}
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF8] text-[#171717]">
      <TopBar
        brandName={activeTenant.name}
        profile={activeProfile}
        locale={locale}
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onPrimaryCta={handlePrimaryCta}
      />

      <DemoSwitcherBar
        tenants={tenants}
        activeTenant={activeTenant}
        activeProfile={activeProfile}
        locale={locale}
        currency={currency}
        areaUnit={areaUnit}
        activeSection={activeSection}
        onSelectTenant={handleSelectTenant}
        onSelectProfile={(nextProfile) => {
          setActiveProfile(nextProfile)
          if (nextProfile === 'solo_agent' && activeSection === 'vault') {
            setActiveSection('catalog')
          }
        }}
        onSelectLocale={setLocale}
        onSelectCurrency={setCurrency}
        onSelectAreaUnit={setAreaUnit}
        onNavigate={setActiveSection}
      />

      <main className="flex-1">
        {activeSection === 'catalog' && (
          <>
            {/* PROFILE 1: URBAN AGENCY — Split-View Map + Horizontal Filter Bar (Zero vertical sidebar) */}
            {activeProfile === 'urban_agency' && (
              <div className="mx-auto max-w-[1440px] px-6 py-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E0] pb-4">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                      {pickLocale(activeTenant.countryName, locale)} ·{' '}
                      {locale === 'ru' ? 'Проверенные объекты на карте' : 'Verified Residences & Map Search'}
                    </h1>
                    <p className="mt-1 text-xs text-[#57534E]">
                      {activeTenant.legalConfig.entityName} · {activeTenant.legalConfig.entityRegNumber}
                    </p>
                  </div>

                  {/* Strictly 4 horizontal search controls */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <select
                      aria-label="Transaction Type"
                      value={txFilter}
                      onChange={(e) => setTxFilter(e.target.value as 'all' | 'sale' | 'rent')}
                      className="border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#171717]"
                    >
                      <option value="all">{copy.allTransactions}</option>
                      <option value="sale">{copy.forSale}</option>
                      <option value="rent">{copy.forRent}</option>
                    </select>

                    <select
                      aria-label="Property Type"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      className="border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#171717]"
                    >
                      <option value="all">{copy.allTypes}</option>
                      <option value="apartment">Apartment</option>
                      <option value="villa">Villa</option>
                      <option value="penthouse">Penthouse</option>
                      <option value="new_build">New Build</option>
                    </select>

                    <select
                      aria-label="Minimum Rooms"
                      value={bedroomsMin}
                      onChange={(e) => setBedroomsMin(Number(e.target.value))}
                      className="border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#171717]"
                    >
                      <option value={0}>{copy.anyBeds}</option>
                      <option value={2}>2+ {locale === 'ru' ? 'сп.' : 'bd'}</option>
                      <option value={3}>3+ {locale === 'ru' ? 'сп.' : 'bd'}</option>
                      <option value={4}>4+ {locale === 'ru' ? 'сп.' : 'bd'}</option>
                    </select>

                    <label className="inline-flex cursor-pointer items-center gap-2 border border-[#D6D3CD] bg-white px-3 py-2 text-xs text-[#171717]">
                      <input
                        type="checkbox"
                        checked={relocationOnly}
                        onChange={(e) => setRelocationOnly(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#171717]"
                      />
                      {copy.registrationOk}
                    </label>
                  </div>
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-6 lg:sticky lg:top-20 lg:h-[calc(100vh-11rem)]">
                    <Suspense
                      fallback={
                        <div className="flex h-[480px] items-center justify-center border border-[#E5E5E0] bg-[#ECEAE4] text-xs text-[#57534E]">
                          Loading MapLibre vector map…
                        </div>
                      }
                    >
                      <InteractiveMap
                        region={activeTenant.marketRegion}
                        pins={pins}
                        properties={properties}
                        selectedId={selectedProperty?.id ?? null}
                        hoveredId={hoveredPropertyId}
                        currency={currency}
                        locale={locale}
                        activePolygon={activePolygon}
                        activeBbox={activeBbox}
                        onSelectProperty={(id) => {
                          const found = properties.find((p) => p.id === id)
                          if (found) setSelectedProperty(found)
                        }}
                        onHoverProperty={setHoveredPropertyId}
                        onApplyPolygon={setActivePolygon}
                        onApplyBbox={setActiveBbox}
                      />
                    </Suspense>
                  </div>

                  <div className="space-y-4 lg:col-span-6">
                    {loadingCatalog ? (
                      <div className="border border-[#E5E5E0] bg-white p-8 text-center text-xs text-[#78716C]">
                        Loading verified listings…
                      </div>
                    ) : properties.length === 0 ? (
                      <div className="border border-[#E5E5E0] bg-white p-8 text-center text-sm text-[#57534E]">
                        {locale === 'ru'
                          ? 'В выбранной области нет объектов. Сбросьте полигон или фильтры.'
                          : 'No residences match the active polygon or filters.'}
                      </div>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {properties.map((p) => renderPropertyCard(p, 'compact'))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* PROFILE 2: LUXURY EDITORIAL — Full-Bleed Hero + Gallery Collection + NDA Vault */}
            {activeProfile === 'luxury' && (
              <div>
                {heroProperty && (
                  <section className="relative flex min-h-[70vh] items-end overflow-hidden bg-[#1C1917]">
                    <img
                      src={heroProperty.heroImage.url}
                      alt={pickLocale(heroProperty.heroImage.alt, locale)}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />

                    <div className="relative z-10 mx-auto w-full max-w-[1440px] px-6 pb-14 pt-28 text-white">
                      <div className="font-mono-num text-xs uppercase tracking-[0.2em] text-white/80">
                        {pickLocale(activeTenant.countryName, locale)} · {heroProperty.address.district}
                      </div>
                      <h1 className="mt-3 max-w-3xl font-editorial text-4xl font-normal leading-[1.08] tracking-tight sm:text-6xl">
                        {pickLocale(heroProperty.title, locale)}
                      </h1>
                      <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85">
                        {pickLocale(heroProperty.description, locale)}
                      </p>
                      <div className="mt-7 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedProperty(heroProperty)}
                          className="bg-white px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#171717] transition-colors hover:bg-[#F5F4F0]"
                        >
                          {locale === 'ru' ? 'Открыть досье резиденции' : 'Explore Flagship Residence'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveSection('vault')}
                          className="border border-white/70 bg-transparent px-6 py-3 text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-white/10"
                        >
                          {copy.offMarketVault}
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                <section className="mx-auto max-w-[1440px] px-6 py-16">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E2DA] pb-6">
                    <div>
                      <div className="font-mono-num text-xs uppercase tracking-[0.18em] text-[#78716C]">
                        Curated Portfolio
                      </div>
                      <h2 className="mt-2 font-editorial text-3xl font-normal text-[#171717]">
                        {locale === 'ru'
                          ? `Коллекция резиденций · ${pickLocale(activeTenant.countryName, locale)}`
                          : `Selected Residences · ${pickLocale(activeTenant.countryName, locale)}`}
                      </h2>
                    </div>
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => setLuxuryMapOpen((v) => !v)}
                        className="border border-[#D6D3CD] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                      >
                        {luxuryMapOpen
                          ? locale === 'ru'
                            ? 'Скрыть карту'
                            : 'Hide Map'
                          : locale === 'ru'
                            ? 'Показать на карте'
                            : 'View Map'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection('calculator')}
                        className="text-xs font-medium text-[#171717] underline underline-offset-4 hover:opacity-75"
                      >
                        {copy.closingCostsTitle} →
                      </button>
                    </div>
                  </div>

                  {luxuryMapOpen && (
                    <div className="mt-8 h-[480px]">
                      <Suspense
                        fallback={
                          <div className="flex h-full items-center justify-center border border-[#E5E5E0] bg-[#ECEAE4] text-xs text-[#57534E]">
                            Loading MapLibre vector map…
                          </div>
                        }
                      >
                        <InteractiveMap
                          region={activeTenant.marketRegion}
                          pins={pins}
                          properties={properties}
                          selectedId={selectedProperty?.id ?? null}
                          hoveredId={hoveredPropertyId}
                          currency={currency}
                          locale={locale}
                          activePolygon={activePolygon}
                          activeBbox={activeBbox}
                          onSelectProperty={(id) => {
                            const found = properties.find((p) => p.id === id)
                            if (found) setSelectedProperty(found)
                          }}
                          onHoverProperty={setHoveredPropertyId}
                          onApplyPolygon={setActivePolygon}
                          onApplyBbox={setActiveBbox}
                        />
                      </Suspense>
                    </div>
                  )}

                  <div className="mt-10 grid gap-8 md:grid-cols-2">
                    {properties.map((p) => renderPropertyCard(p, 'editorial'))}
                  </div>
                </section>
              </div>
            )}

            {/* PROFILE 3: SOLO ADVISOR — Personal Expert Hero + Direct Contact Bar + Curated Listings */}
            {activeProfile === 'solo_agent' && (
              <div className="mx-auto max-w-[1440px] px-6 py-12">
                <section className="grid items-center gap-10 border border-[#E5E5E0] bg-white p-8 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7">
                    <div className="font-mono-num text-xs uppercase tracking-widest text-[#78716C]">
                      Private Real Estate Advisor · {pickLocale(activeTenant.countryName, locale)}
                    </div>
                    <h1 className="font-editorial text-4xl font-medium tracking-tight text-[#171717]">
                      {primaryAgent?.fullName ?? activeTenant.name}
                    </h1>
                    <p className="max-w-xl text-sm leading-relaxed text-[#44403C]">
                      {primaryAgent
                        ? pickLocale(primaryAgent.bio, locale)
                        : activeTenant.legalConfig.entityName}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 font-mono-num text-xs text-[#57534E]">
                      <span>{primaryAgent?.verifiedLicenseId}</span>
                      <span>·</span>
                      <span>{primaryAgent?.specializationDistrict}</span>
                      <span>·</span>
                      <span>{primaryAgent?.closedDealsCount ?? 0} Closed Transactions</span>
                      <span>·</span>
                      <span>{primaryAgent?.volumeLabel}</span>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-3">
                      <a
                        href={`tel:${primaryAgent?.phoneE164 ?? activeTenant.legalConfig.gbpPhoneE164}`}
                        className="inline-flex items-center gap-2 bg-[#171717] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#2E2E2B]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {primaryAgent?.phoneE164 ?? activeTenant.legalConfig.gbpPhoneE164}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleSoloMessenger('whatsapp')}
                        className="inline-flex items-center gap-2 border border-[#171717] bg-white px-4 py-2.5 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSoloMessenger('telegram')}
                        className="inline-flex items-center gap-2 border border-[#171717] bg-white px-4 py-2.5 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Telegram
                      </button>
                    </div>

                    {soloDirectNotice && (
                      <div className="font-mono-num text-xs text-[#166534]">{soloDirectNotice}</div>
                    )}
                  </div>

                  {heroProperty && (
                    <div className="overflow-hidden border border-[#ECEAE4] lg:col-span-5">
                      <img
                        src={heroProperty.heroImage.url}
                        alt={pickLocale(heroProperty.heroImage.alt, locale)}
                        className="aspect-[4/3] h-full w-full object-cover"
                      />
                    </div>
                  )}
                </section>

                <section className="mt-12">
                  <div className="flex items-baseline justify-between border-b border-[#E5E5E0] pb-4">
                    <h2 className="text-xl font-semibold text-[#171717]">
                      {locale === 'ru'
                        ? 'Избранные объекты в работе'
                        : 'Active Mandate Listings'}
                    </h2>
                    <span className="font-mono-num text-xs text-[#78716C]">
                      Solo Advisor Cap: 1 Active Licensed Broker
                    </span>
                  </div>
                  <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {properties.map((p) => renderPropertyCard(p, 'compact'))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}

        {activeSection === 'calculator' && (
          <section className="mx-auto max-w-4xl px-6 py-12">
            <div className="mb-6">
              <div className="font-mono-num text-xs uppercase tracking-widest text-[#78716C]">
                {pickLocale(activeTenant.countryName, locale)} · Tax, Registry & Safe Payment
              </div>
              <h1 className="mt-2 font-editorial text-3xl font-medium text-[#171717]">
                {copy.closingCostsTitle}
              </h1>
            </div>
            <ClosingCostCalculator region={activeTenant.marketRegion} locale={locale} />
          </section>
        )}

        {activeSection === 'vault' && (
          <PrivateVaultView
            tenant={activeTenant}
            locale={locale}
            currency={currency}
            areaUnit={areaUnit}
            authClient={authClient}
            privateProperties={privateProperties}
            onAuthenticated={(token, client) => {
              setAuthToken(token)
              setAuthClient(client)
            }}
            onSignOut={() => {
              setAuthToken(null)
              setAuthClient(null)
            }}
            onSelectProperty={setSelectedProperty}
          />
        )}

        {activeSection === 'ops' && (
          <BrokerageOpsView
            tenant={activeTenant}
            properties={properties}
            locale={locale}
            onBackToSite={() => setActiveSection('catalog')}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-[#E5E5E0] bg-white">
        <div className="mx-auto max-w-[1440px] px-6 py-10 text-xs text-[#57534E]">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="font-semibold text-[#171717]">{activeTenant.legalConfig.entityName}</div>
              <div className="mt-1 font-mono-num text-[11px]">{activeTenant.legalConfig.entityRegNumber}</div>
              {activeTenant.legalConfig.ornNumber && (
                <div className="mt-0.5 font-mono-num text-[11px]">
                  RERA ORN: {activeTenant.legalConfig.ornNumber}
                </div>
              )}
              {activeTenant.compliancePackConfig.cyprusLicenseNo && (
                <div className="mt-0.5 font-mono-num text-[11px]">
                  {activeTenant.compliancePackConfig.cyprusLicenseNo}
                </div>
              )}
              {activeTenant.compliancePackConfig.yetkiBelgesiNo && (
                <div className="mt-0.5 font-mono-num text-[11px]">
                  Yetki Belgesi: {activeTenant.compliancePackConfig.yetkiBelgesiNo}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                <MapPin className="h-3.5 w-3.5" />
                {locale === 'ru' ? 'Офис и NAP-данные' : 'Registered Office'}
              </div>
              <div className="mt-1">{activeTenant.legalConfig.gbpCanonicalAddress}</div>
              <div className="mt-0.5 font-mono-num">{activeTenant.legalConfig.gbpPhoneE164}</div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {locale === 'ru' ? 'Дисклеймер комплаенса' : 'Regulatory & Tax Notice'}
              </div>
              <p className="mt-1 leading-relaxed text-[#78716C]">
                {activeTenant.legalConfig.complianceToolDisclaimerText}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-[#F0EEE8] pt-5 text-[11px] text-[#78716C] sm:flex-row sm:items-center sm:justify-between">
            <div>002 · Real Estate Payload Core — demo sandbox</div>
            <a
              href="/"
              className="font-medium text-[#171717] underline underline-offset-4 hover:opacity-70"
            >
              Demo Hub · 001 + 002 →
            </a>
          </div>
        </div>
      </footer>

      {selectedProperty && (
        <PropertyDetailModal
          property={selectedProperty}
          tenant={activeTenant}
          agent={activeTenant.agents.find((a) => a.id === selectedProperty.agentId) ?? primaryAgent}
          locale={locale}
          currency={currency}
          areaUnit={areaUnit}
          onClose={() => setSelectedProperty(null)}
        />
      )}

      {activeTenant.requiresConsentGateForAnalytics && !consentDismissed[activeTenant.marketRegion] && (
        <ConsentBanner
          region={activeTenant.marketRegion}
          locale={locale}
          onChoice={() =>
            setConsentDismissed((prev) => ({ ...prev, [activeTenant.marketRegion]: true }))
          }
        />
      )}
    </div>
  )
}

export default function DemosApp() {
  const pathname = typeof window === 'undefined' ? '/' : window.location.pathname

  // Root is the hub by default. /demos stays as a direct alias. 002 lives at /core so
  // the hub can link to it without looping back to itself.
  const isDemosHub = pathname === '/' || pathname === '/index.html' || pathname === '/demos' || pathname.startsWith('/demos/')

  if (isDemosHub) return <DemosLauncher />
  return <App />
}
