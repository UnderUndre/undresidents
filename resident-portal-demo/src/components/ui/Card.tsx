import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-2xs ${className}`}
      {...props}
    />
  )
}

export function Badge({
  variant = 'neutral',
  className = '',
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  variant?: 'neutral' | 'emergency' | 'teal' | 'amber' | 'navy'
}) {
  const styles = {
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
    emergency: 'bg-red-50 text-[#B42318] border-red-200',
    teal: 'bg-teal-50 text-[#0B665F] border-teal-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    navy: 'bg-[#0F2942]/10 text-[#0F2942] border-[#0F2942]/20',
  }[variant]

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tracking-tight ${styles} ${className}`}
      {...props}
    />
  )
}
