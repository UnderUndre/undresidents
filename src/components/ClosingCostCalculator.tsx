import { useMemo, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { getCountryPack } from '../core/country-packs/registry.js'
import type { AppLocale, PropertyRecord, Wave1Region } from '../core/types.js'
import { formatMoney, pickLocale, UI_COPY } from '../lib/format.js'

interface ClosingCostCalculatorProps {
  region: Wave1Region
  property?: PropertyRecord
  locale: AppLocale
  defaultPrice?: number
  defaultCurrency?: string
}

const DEFAULT_SAMPLE_PRICE: Record<Wave1Region, { amount: number; currency: string }> = {
  UAE: { amount: 2450000, currency: 'AED' },
  CY: { amount: 520000, currency: 'EUR' },
  ES: { amount: 395000, currency: 'EUR' },
  AM: { amount: 245000, currency: 'USD' },
  TR: { amount: 485000, currency: 'USD' },
  GE: { amount: 185000, currency: 'USD' },
}

export function ClosingCostCalculator({
  region,
  property,
  locale,
  defaultPrice,
  defaultCurrency,
}: ClosingCostCalculatorProps) {
  const copy = UI_COPY[locale]
  const pack = getCountryPack(region)
  const fallback = DEFAULT_SAMPLE_PRICE[region]

  const initialPrice = property?.priceAmount ?? defaultPrice ?? fallback.amount
  const currency = property?.priceCurrency ?? defaultCurrency ?? fallback.currency

  const [price, setPrice] = useState<number>(initialPrice)
  const [hasMortgage, setHasMortgage] = useState(false)
  const [cyVatRegime, setCyVatRegime] = useState<'vat_5_eligible' | 'vat_19_standard' | 'resale_transfer_fee'>(
    property?.complianceMeta.cyVatRegime ?? 'vat_5_eligible',
  )
  const [esCommunity, setEsCommunity] = useState<'valencia' | 'madrid' | 'andalucia' | 'catalonia'>(
    property?.complianceMeta.esAutonomousCommunity ?? 'valencia',
  )
  const [isNewBuild, setIsNewBuild] = useState(property?.propertyType === 'new_build')
  const [commissionRate, setCommissionRate] = useState<number>(
    property?.commissionAndRelocation.commissionRatePercent ?? (region === 'TR' ? 2 : 2),
  )

  // Synchronize price if user opens a different property or switches region
  const activePrice = property?.priceAmount ?? price

  const breakdown = useMemo(() => {
    return pack.calculateClosingCosts({
      priceAmount: activePrice,
      currency,
      transactionType: property?.transactionType ?? 'sale',
      commissionPayer: property?.commissionAndRelocation.commissionPayer ?? 'buyer',
      options: {
        isNewBuild,
        hasMortgage,
        cyVatRegime,
        esAutonomousCommunity: esCommunity,
        commissionRatePercent: commissionRate,
      },
    })
  }, [pack, activePrice, currency, property, isNewBuild, hasMortgage, cyVatRegime, esCommunity, commissionRate])

  return (
    <div className="border border-[#E5E5E0] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#ECEAE4] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[#171717]">{copy.closingCostsTitle}</h3>
          <p className="mt-0.5 text-xs text-[#57534E]">
            {pickLocale(pack.countryName, locale)} · {locale === 'ru' ? 'Актуальные ставки 2026' : '2026 Statutory Schedule'}
          </p>
        </div>
        <span className="font-mono-num text-xs text-[#57534E]">
          {locale === 'ru' ? 'Валюта расчёта:' : 'Base Currency:'} {breakdown.currency}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {!property && (
          <label className="block text-xs">
            <span className="font-medium text-[#44403C]">
              {locale === 'ru' ? 'Цена объекта' : 'Property Price'} ({currency})
            </span>
            <input
              type="number"
              min={10000}
              step={10000}
              value={price}
              onChange={(e) => setPrice(Math.max(10000, Number(e.target.value) || 0))}
              className="mt-1.5 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 font-mono-num text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
            />
          </label>
        )}

        {region === 'UAE' && (
          <label className="flex items-center gap-2.5 self-end pb-2 text-xs text-[#292524]">
            <input
              type="checkbox"
              checked={hasMortgage}
              onChange={(e) => setHasMortgage(e.target.checked)}
              className="h-4 w-4 accent-[#171717]"
            />
            {locale === 'ru'
              ? 'Ипотечная сделка (+0.25% DLD Mortgage Reg.)'
              : 'Include Mortgage Registration (0.25% + AED 290)'}
          </label>
        )}

        {region === 'CY' && (
          <label className="block text-xs">
            <span className="font-medium text-[#44403C]">
              {locale === 'ru' ? 'Налоговый режим Кипра' : 'Cyprus Tax Regime'}
            </span>
            <select
              value={cyVatRegime}
              onChange={(e) =>
                setCyVatRegime(e.target.value as 'vat_5_eligible' | 'vat_19_standard' | 'resale_transfer_fee')
              }
              className="mt-1.5 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#171717] focus:outline-none"
            >
              <option value="vat_5_eligible">
                {locale === 'ru' ? 'Новостройка — льготный НДС 5% (до €350k)' : 'New Build — 5% Reduced Primary VAT'}
              </option>
              <option value="vat_19_standard">
                {locale === 'ru' ? 'Новостройка — стандартный НДС 19%' : 'New Build — 19% Standard VAT'}
              </option>
              <option value="resale_transfer_fee">
                {locale === 'ru' ? 'Вторичный рынок — Transfer Fee (-50%)' : 'Resale — Transfer Fee (50% Exemption)'}
              </option>
            </select>
          </label>
        )}

        {region === 'ES' && (
          <>
            <label className="block text-xs">
              <span className="font-medium text-[#44403C]">
                {locale === 'ru' ? 'Автономное сообщество (ITP)' : 'Autonomous Community (ITP)'}
              </span>
              <select
                value={esCommunity}
                onChange={(e) =>
                  setEsCommunity(e.target.value as 'valencia' | 'madrid' | 'andalucia' | 'catalonia')
                }
                className="mt-1.5 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#171717] focus:outline-none"
              >
                <option value="valencia">Valencia / Alicante (ITP 10%)</option>
                <option value="madrid">Madrid (ITP 6%)</option>
                <option value="andalucia">Andalucía / Málaga (ITP 7%)</option>
                <option value="catalonia">Catalonia (ITP 10%)</option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 self-end pb-2 text-xs text-[#292524]">
              <input
                type="checkbox"
                checked={isNewBuild}
                onChange={(e) => setIsNewBuild(e.target.checked)}
                className="h-4 w-4 accent-[#171717]"
              />
              {locale === 'ru' ? 'Новостройка (IVA 10% + AJD 1.5%)' : 'New Build (IVA 10% + AJD 1.5%)'}
            </label>
          </>
        )}

        {region === 'TR' && (
          <label className="block text-xs">
            <span className="font-medium text-[#44403C]">
              {locale === 'ru' ? 'Комиссия покупателя (макс. 2%)' : 'Buyer Brokerage Share (statutory max 2%)'}
            </span>
            <input
              type="number"
              min={0}
              max={2}
              step={0.5}
              value={commissionRate}
              onChange={(e) => setCommissionRate(Math.min(2, Math.max(0, Number(e.target.value) || 0)))}
              className="mt-1.5 w-full border border-[#D6D3CD] bg-[#FAFAF8] px-3 py-2 font-mono-num text-sm text-[#171717]"
            />
          </label>
        )}
      </div>

      <div className="mt-6 divide-y divide-[#ECEAE4] border-y border-[#ECEAE4]">
        <div className="flex items-center justify-between py-2.5 text-sm">
          <span className="text-[#44403C]">
            {locale === 'ru' ? 'Стоимость объекта' : 'Contract Purchase Price'}
          </span>
          <span className="font-mono-num font-medium text-[#171717]">
            {formatMoney(breakdown.propertyPrice, breakdown.currency, locale)}
          </span>
        </div>

        {breakdown.items.map((item) => (
          <div key={item.key} className="flex items-start justify-between gap-4 py-2.5 text-sm">
            <div>
              <div className="text-[#292524]">
                {item.label}
                {item.rateDisplay ? (
                  <span className="ml-2 font-mono-num text-xs text-[#78716C]">({item.rateDisplay})</span>
                ) : null}
              </div>
              {item.note && <p className="mt-0.5 text-xs text-[#78716C]">{item.note}</p>}
            </div>
            <span className="shrink-0 font-mono-num text-[#171717]">
              {formatMoney(item.amount, item.currency, locale)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-baseline justify-between bg-[#F7F6F2] px-4 py-3.5">
        <div>
          <div className="text-xs uppercase tracking-wider text-[#57534E]">
            {locale === 'ru' ? 'Итого бюджет сделки (All-In)' : 'Estimated All-In Cash Requirement'}
          </div>
          <div className="mt-0.5 font-mono-num text-xs text-[#78716C]">
            {locale === 'ru' ? 'Налоги и сборы:' : 'Total Closing Fees:'}{' '}
            {formatMoney(breakdown.totalEstimatedFees, breakdown.currency, locale)}
          </div>
        </div>
        <div className="font-mono-num text-xl font-semibold text-[#171717]">
          {formatMoney(breakdown.allInTotal, breakdown.currency, locale)}
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#44403C]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#171717]" />
          {locale === 'ru' ? 'Безопасные расчёты и реестр' : 'Safe Payment & Registry Checklist'}
        </div>
        <ul className="mt-2 space-y-1.5 text-xs text-[#44403C]">
          {breakdown.safePaymentChecklist.map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-mono-num text-[#78716C]">0{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 border-t border-[#ECEAE4] pt-3 text-[11px] leading-relaxed text-[#78716C]">
        {breakdown.disclaimer}
      </p>
    </div>
  )
}
