import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-[#0F2942] text-white hover:bg-[#163A5C] border border-transparent shadow-xs',
  secondary: 'bg-[#0D7A72] text-white hover:bg-[#0A625B] border border-transparent shadow-xs',
  outline: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300',
  danger: 'bg-[#C82829] text-white hover:bg-[#A61E1F] border border-transparent shadow-xs',
  ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
}

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'min-h-[38px] px-3 text-sm',
  md: 'min-h-[44px] px-4 text-sm',
  lg: 'min-h-[48px] px-5 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7A72] disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  )
}
