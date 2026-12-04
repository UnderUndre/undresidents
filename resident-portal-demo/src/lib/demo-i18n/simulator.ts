import type { DemoLanguage } from '../sandbox/residentService'

/**
 * Deterministic local TR <-> RU demo auto-translation simulator (FR-02, Decision 3).
 * Zero external cloud APIs, zero cross-border data transfer (KVKK Art. 9).
 */

const TR_TO_RU_PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/planlı su kesintisi/gi, 'плановое отключение воды'],
  [/su kesintisi/gi, 'отключение воды'],
  [/elektrik kesintisi/gi, 'отключение электричества'],
  [/asansör bakımı/gi, 'обслуживание лифта'],
  [/asansör arızası/gi, 'неисправность лифта'],
  [/asansör/gi, 'лифт'],
  [/elektrikçi/gi, 'электрик'],
  [/tesisatçı/gi, 'сантехник'],
  [/teknik ekip/gi, 'техническая служба'],
  [/yarın saat/gi, 'завтра в'],
  [/yarın/gi, 'завтра'],
  [/bugün/gi, 'сегодня'],
  [/kontrol edecektir/gi, 'проверит'],
  [/onarım yapılacaktır/gi, 'будет выполнен ремонт'],
  [/bakım yapılacaktır/gi, 'будет проведено обслуживание'],
  [/giderildi/gi, 'устранено'],
  [/tamamlandı/gi, 'завершено'],
  [/teşekkür ederiz/gi, 'благодарим за понимание'],
  [/site yönetimi/gi, 'управляющая компания'],
  [/güvenlik/gi, 'охрана'],
  [/temizlik/gi, 'уборка'],
  [/blok/gi, 'блок'],
  [/kat/gi, 'этаж'],
  [/otopark/gi, 'парковка'],
  [/havuz/gi, 'бассейн'],
  [/acil/gi, 'срочно'],
  [/lamba/gi, 'лампа'],
  [/sızıntı/gi, 'протечка'],
  [/çöp/gi, 'мусор'],
]

const RU_TO_TR_PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/плановое отключение воды/gi, 'planlı su kesintisi'],
  [/отключение воды/gi, 'su kesintisi'],
  [/отключение электричества/gi, 'elektrik kesintisi'],
  [/обслуживание лифта/gi, 'asansör bakımı'],
  [/неисправность лифта/gi, 'asansör arızası'],
  [/лифт/gi, 'asansör'],
  [/электрик/gi, 'elektrikçi'],
  [/сантехник/gi, 'tesisatçı'],
  [/техническая служба/gi, 'teknik ekip'],
  [/мастер/gi, 'teknisyen'],
  [/завтра в/gi, 'yarın saat'],
  [/завтра/gi, 'yarın'],
  [/сегодня/gi, 'bugün'],
  [/проверит/gi, 'kontrol edecektir'],
  [/ремонт/gi, 'onarım'],
  [/устранено/gi, 'giderildi'],
  [/завершено/gi, 'tamamlandı'],
  [/управляющая компания/gi, 'site yönetimi'],
  [/охрана/gi, 'güvenlik'],
  [/уборка/gi, 'temizlik'],
  [/блок|корпус/gi, 'blok'],
  [/этаж/gi, 'kat'],
  [/парковка/gi, 'otopark'],
  [/бассейн/gi, 'havuz'],
  [/срочно/gi, 'acil'],
  [/свет|лампа/gi, 'aydınlatma lambası'],
  [/протечка|вода течёт/gi, 'su sızıntısı'],
  [/мусор/gi, 'çöp'],
]

export interface SimulatedTranslation {
  translatedText: string
  isMachineTranslated: boolean
}

export function simulateDemoTranslation(
  sourceText: string,
  from: DemoLanguage,
  to: DemoLanguage,
): SimulatedTranslation {
  const trimmed = sourceText.trim()
  if (!trimmed || from === to) {
    return { translatedText: trimmed, isMachineTranslated: false }
  }

  const pairs = from === 'tr' ? TR_TO_RU_PHRASES : RU_TO_TR_PHRASES
  let result = trimmed
  let replacedCount = 0

  for (const [pattern, replacement] of pairs) {
    if (pattern.test(result)) {
      result = result.replace(pattern, replacement)
      replacedCount += 1
    }
  }

  if (replacedCount === 0) {
    const prefix = to === 'ru' ? '[Демо-автоперевод TR→RU] ' : '[Demo otomatik çeviri RU→TR] '
    return {
      translatedText: `${prefix}${trimmed}`,
      isMachineTranslated: true,
    }
  }

  const suffix = to === 'ru' ? ' (автоперевод демо)' : ' (demo otomatik çeviri)'
  return {
    translatedText: `${result.charAt(0).toUpperCase()}${result.slice(1)}${suffix}`,
    isMachineTranslated: true,
  }
}

export interface LocalizedTextResult {
  text: string
  isFallbackToOriginal: boolean
  originalLanguage: DemoLanguage
  originalText: string
}

/**
 * Selects the localized string for `uiLocale`, falling back explicitly to the source language
 * with `isFallbackToOriginal: true` when the target translation field is empty (EC-4, FR-02).
 */
export function resolveLocalizedField(params: {
  uiLocale: DemoLanguage
  sourceLanguage: DemoLanguage
  textTr: string
  textRu: string
}): LocalizedTextResult {
  const tr = (params.textTr || '').trim()
  const ru = (params.textRu || '').trim()
  const originalText = params.sourceLanguage === 'tr' ? tr || ru : ru || tr

  if (params.uiLocale === 'ru') {
    if (ru.length > 0) {
      return {
        text: ru,
        isFallbackToOriginal: false,
        originalLanguage: params.sourceLanguage,
        originalText,
      }
    }
    return {
      text: tr,
      isFallbackToOriginal: tr.length > 0,
      originalLanguage: 'tr',
      originalText: tr,
    }
  }

  if (tr.length > 0) {
    return {
      text: tr,
      isFallbackToOriginal: false,
      originalLanguage: params.sourceLanguage,
      originalText,
    }
  }

  return {
    text: ru,
    isFallbackToOriginal: ru.length > 0,
    originalLanguage: 'ru',
    originalText: ru,
  }
}
