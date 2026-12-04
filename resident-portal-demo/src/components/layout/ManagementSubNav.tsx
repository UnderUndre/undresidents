'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ClipboardList, Eye, LayoutDashboard, Megaphone } from 'lucide-react'

export function ManagementSubNav() {
  const locale = useLocale()
  const pathname = usePathname() || ''
  const t = useTranslations('management.nav')

  const links = [
    { href: `/${locale}/management`, label: t('overview'), icon: LayoutDashboard, exact: true },
    { href: `/${locale}/management/tickets`, label: t('tickets'), icon: ClipboardList },
    {
      href: `/${locale}/management/announcements/new`,
      label: t('newAnnouncement'),
      icon: Megaphone,
    },
  ]

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
      <nav aria-label="Management navigation" className="flex flex-wrap items-center gap-2">
        {links.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition ${
                active
                  ? 'bg-[#0F2942] text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Preview as resident shortcut (FR-08) */}
      <Link
        href={`/${locale}/resident`}
        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#0D7A72] bg-teal-50/70 px-3.5 text-sm font-semibold text-[#0B665F] transition hover:bg-teal-100/70"
      >
        <Eye className="h-4 w-4" />
        {t('previewAsResident')}
      </Link>
    </div>
  )
}
