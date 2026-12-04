'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Bell, Home, PhoneCall, PlusCircle } from 'lucide-react'

export function ResidentSubNav() {
  const locale = useLocale()
  const pathname = usePathname() || ''
  const t = useTranslations('resident.nav')

  const links = [
    { href: `/${locale}/resident`, label: t('home'), icon: Home, exact: true },
    { href: `/${locale}/resident/announcements`, label: t('announcements'), icon: Bell },
    { href: `/${locale}/resident/contacts`, label: t('contacts'), icon: PhoneCall },
    { href: `/${locale}/resident/tickets/new`, label: t('newTicket'), icon: PlusCircle },
  ]

  return (
    <nav
      aria-label="Resident navigation"
      className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4"
    >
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
                ? 'bg-[#0D7A72] text-white shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
