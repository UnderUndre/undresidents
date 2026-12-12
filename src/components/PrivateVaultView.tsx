import { useState } from 'react'
import { Lock, ShieldCheck, Unlock } from 'lucide-react'
import type { AppLocale, AreaUnit, PropertyRecord } from '../core/types.js'
import type { PrivateClientProfile, TenantShowcase } from '../lib/api.js'
import { authenticatePrivateClient } from '../lib/api.js'
import { convertCurrency, formatArea, formatMoney, formatRooms, pickLocale } from '../lib/format.js'

interface PrivateVaultViewProps {
  tenant: TenantShowcase
  locale: AppLocale
  currency: string
  areaUnit: AreaUnit
  authClient: PrivateClientProfile | null
  privateProperties: PropertyRecord[]
  onAuthenticated: (token: string, client: PrivateClientProfile) => void
  onSignOut: () => void
  onSelectProperty: (property: PropertyRecord) => void
}

export function PrivateVaultView({
  tenant,
  locale,
  currency,
  areaUnit,
  authClient,
  privateProperties,
  onAuthenticated,
  onSignOut,
  onSelectProperty,
}: PrivateVaultViewProps) {
  const [email, setEmail] = useState(`vip@${tenant.slug}.demo`)
  const [password, setPassword] = useState('DemoVault2026!')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (overrideEmail?: string) => {
    setLoading(true)
    setError(null)
    try {
      const targetEmail = overrideEmail ?? email
      const res = await authenticatePrivateClient({
        tenantSlug: tenant.slug,
        email: targetEmail,
        password,
      })
      if (res.ok && res.token && res.client) {
        onAuthenticated(res.token, res.client)
      } else {
        setError(res.error ?? 'INVALID_CREDENTIALS')
      }
    } catch {
      setError('NETWORK_ERROR')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto max-w-[1440px] px-6 py-12">
      <div className="max-w-3xl">
        <div className="font-mono-num text-xs uppercase tracking-widest text-[#78716C]">
          {tenant.name} · VOW / NDA Off-Market Access
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#171717]">
          {locale === 'ru' ? 'Закрытый каталог Off-Market (NDA Vault)' : 'Private Off-Market Vault'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
          {locale === 'ru'
            ? 'Объекты со статусом private_client изолированы на уровне серверного API. Токен сессии хранится строго в памяти браузера (никогда в localStorage) и требует подтверждённого NDA (ndaApproved = true).'
            : 'Pocket listings marked private_client are enforced strictly at the server query boundary. Session tokens live exclusively in JS memory (never localStorage) and require broker-approved NDA clearance.'}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="border border-[#E5E5E0] bg-white p-6 lg:col-span-4">
          {!authClient ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                <Lock className="h-4 w-4" />
                {locale === 'ru' ? 'Вход для аккредитованных клиентов' : 'Accredited Client Sign-In'}
              </div>

              <div className="space-y-2 border-b border-[#ECEAE4] pb-4 text-xs">
                <div className="text-[#78716C]">
                  {locale === 'ru' ? 'Быстрый тест серверной изоляции:' : 'Quick Server-Isolation Demo Accounts:'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const e = `vip@${tenant.slug}.demo`
                      setEmail(e)
                      void handleLogin(e)
                    }}
                    className="border border-[#171717] bg-[#171717] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2E2E2B]"
                  >
                    {locale === 'ru' ? 'Войти с NDA (VIP)' : 'Sign in NDA-Approved'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const e = `pending@${tenant.slug}.demo`
                      setEmail(e)
                      void handleLogin(e)
                    }}
                    className="border border-[#D6D3CD] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
                  >
                    {locale === 'ru' ? 'Войти без NDA (Pending)' : 'Sign in Pending NDA'}
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleLogin()
                }}
                className="space-y-3"
              >
                <label className="block text-xs">
                  <span className="font-medium text-[#44403C]">Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717]"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-[#44403C]">
                    {locale === 'ru' ? 'Пароль' : 'Password'}
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-sm text-[#171717]"
                  />
                </label>
                {error && <div className="text-xs text-[#991B1B]">Auth error: {error}</div>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#171717] px-4 py-2 text-sm font-medium text-white hover:bg-[#2E2E2B]"
                >
                  {loading ? 'Verifying…' : locale === 'ru' ? 'Открыть доступ' : 'Authenticate'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                {authClient.ndaApproved ? (
                  <Unlock className="h-4 w-4 text-[#166534]" />
                ) : (
                  <Lock className="h-4 w-4 text-[#92400E]" />
                )}
                {authClient.fullName}
              </div>
              <dl className="space-y-2 border-y border-[#ECEAE4] py-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#78716C]">Account</dt>
                  <dd className="font-mono-num text-[#171717]">{authClient.email}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#78716C]">NDA Clearance</dt>
                  <dd
                    className={`font-mono-num font-semibold ${
                      authClient.ndaApproved ? 'text-[#166534]' : 'text-[#92400E]'
                    }`}
                  >
                    {authClient.ndaApproved ? 'APPROVED' : 'PENDING'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#78716C]">Token Storage</dt>
                  <dd className="font-mono-num text-[#171717]">JS Memory Only</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full border border-[#D6D3CD] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
              >
                {locale === 'ru' ? 'Завершить сессию' : 'Sign Out'}
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          {privateProperties.length === 0 ? (
            <div className="border border-dashed border-[#D6D3CD] bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-7 w-7 text-[#78716C]" />
              <div className="mt-3 text-base font-medium text-[#171717]">
                {authClient && !authClient.ndaApproved
                  ? locale === 'ru'
                    ? '0 закрытых объектов: ваш NDA ожидает подтверждения брокера'
                    : '0 Private Listings Returned — NDA Clearance Pending'
                  : authClient && authClient.ndaApproved
                    ? locale === 'ru'
                      ? 'Для этой юрисдикции сейчас нет скрытых off-market объектов (переключитесь на UAE или Cyprus для демо VIP-лотов).'
                      : 'No active pocket listings in this market right now (switch to UAE or Cyprus to view seeded NDA residences).'
                    : locale === 'ru'
                      ? 'Войдите как аккредитованный клиент с NDA для загрузки скрытых объектов'
                      : 'Authenticate with an NDA-approved client account to unlock off-market listings'}
              </div>
              <p className="mt-2 font-mono-num text-xs text-[#78716C]">
                Server response: visibility=private_client filtered out before serialization.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {privateProperties.map((prop) => {
                const converted =
                  prop.priceAmount !== null
                    ? convertCurrency(prop.priceAmount, prop.priceCurrency, currency)
                    : null
                return (
                  <article
                    key={prop.id}
                    className="group flex flex-col border border-[#E5E5E0] bg-white transition-colors hover:border-[#171717]"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#ECEAE4]">
                      <img
                        src={prop.heroImage.url}
                        alt={pickLocale(prop.heroImage.alt, locale)}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="font-mono-num text-[11px] uppercase tracking-wider text-[#7C2D12]">
                        Off-Market NDA · {prop.address.district}
                      </div>
                      <h3 className="mt-1 font-editorial text-xl font-medium text-[#171717]">
                        {pickLocale(prop.title, locale)}
                      </h3>
                      <div className="mt-2 font-mono-num text-base font-medium text-[#171717]">
                        {formatMoney(converted, currency, locale, prop.priceDisplayMode)}
                      </div>
                      <div className="mt-2 text-xs text-[#57534E]">
                        {formatRooms(prop, tenant.roomCountDisplayMode, locale)} ·{' '}
                        {formatArea(prop.interiorAreaSqm, areaUnit, locale)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProperty(prop)}
                        className="mt-5 w-full border border-[#171717] bg-white py-2 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white"
                      >
                        {locale === 'ru' ? 'Открыть досье объекта' : 'Open Confidential Dossier'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
