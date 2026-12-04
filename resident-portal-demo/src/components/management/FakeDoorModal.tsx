'use client'

import { useTranslations } from 'next-intl'
import { ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'

export interface FakeDoorModalProps {
  open: boolean
  onClose: () => void
  onGoToPilotForm: () => void
}

export function FakeDoorModal({ open, onClose, onGoToPilotForm }: FakeDoorModalProps) {
  const t = useTranslations('management.fakeDoor')

  return (
    <Dialog open={open} onClose={onClose} title={t('title')}>
      <div className="space-y-4">
        <Badge variant="navy">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t('badge')}
        </Badge>
        <p className="text-sm leading-relaxed text-slate-700">{t('body')}</p>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            {t('close')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              onClose()
              onGoToPilotForm()
            }}
          >
            {t('cta')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
