export interface BilingualTemplate {
  id: string
  labelRu: string
  labelTr: string
  titleTr?: string
  titleRu?: string
  bodyTr: string
  bodyRu: string
  isEmergency?: boolean
  expiresInHours?: number
}

/**
 * 3 pre-translated TR/RU management reply templates (FR-02, FR-08).
 */
export const MANAGEMENT_REPLY_TEMPLATES: readonly BilingualTemplate[] = [
  {
    id: 'technician_scheduled',
    labelRu: 'Мастер назначен на завтра 10:00',
    labelTr: 'Teknisyen yarın 10:00 için atandı',
    bodyTr:
      'Talebiniz teknik ekibimize iletildi. Elektrik/tesisat ustamız yarın saat 10:00 ile 12:00 arasında kontrol ve onarım yapacaktır.',
    bodyRu:
      'Ваше обращение передано технической службе. Мастер проведёт осмотр и ремонт завтра с 10:00 до 12:00.',
  },
  {
    id: 'elevator_service',
    labelRu: 'Сервис лифта вызван',
    labelTr: 'Asansör servisi çağrıldı',
    bodyTr:
      'Yetkili asansör bakım firması bilgilendirildi. Güvenlik nedeniyle kabin geçici olarak durdurulmuştur; tahmini çözüm süresi 3 saattir.',
    bodyRu:
      'Уполномоченная сервисная служба лифтов уведомлена. В целях безопасности кабина временно остановлена; ориентировочное время ремонта — 3 часа.',
  },
  {
    id: 'issue_resolved',
    labelRu: 'Работы выполнены, проверьте',
    labelTr: 'İşlem tamamlandı, kontrol ediniz',
    bodyTr:
      'Bildirdiğiniz arıza giderildi ve ortak alan temizliği tamamlandı. Sorun devam ederse lütfen tekrar bilgi veriniz.',
    bodyRu:
      'Указанная неисправность устранена, уборка общей зоны завершена. Если проблема сохраняется, пожалуйста, сообщите нам повторно.',
  },
]

/**
 * 3 pre-translated TR/RU management announcement templates (FR-02, FR-08).
 */
export const MANAGEMENT_ANNOUNCEMENT_TEMPLATES: readonly BilingualTemplate[] = [
  {
    id: 'water_maintenance',
    labelRu: 'Плановое отключение воды',
    labelTr: 'Planlı Su Kesintisi',
    titleTr: 'Planlı Su Kesintisi — A ve B Blok',
    titleRu: 'Плановое отключение воды — Блоки A и B',
    bodyTr:
      'Yarın 10:00 - 13:00 saatleri arasında hidrofor bakımı nedeniyle A ve B bloklarda geçici su kesintisi yaşanacaktır. Anlayışınız için teşekkür ederiz.',
    bodyRu:
      'Завтра с 10:00 до 13:00 в связи с обслуживанием насосной станции в блоках A и B будет временное отключение воды. Благодарим за понимание.',
    isEmergency: true,
    expiresInHours: 24,
  },
  {
    id: 'elevator_inspection',
    labelRu: 'Ежемесячная проверка лифтов',
    labelTr: 'Aylık Asansör Bakımı',
    titleTr: 'Aylık Periyodik Asansör Bakımı',
    titleRu: 'Ежемесячное плановое обслуживание лифтов',
    bodyTr:
      'Perşembe günü 14:00 - 16:00 saatleri arasında tüm bloklarda periyodik asansör bakımı yapılacaktır. Bakım sırasında kısa süreli duraklamalar olabilir.',
    bodyRu:
      'В четверг с 14:00 до 16:00 во всех блоках пройдёт плановое техобслуживание лифтов. Возможны кратковременные остановки.',
    isEmergency: false,
    expiresInHours: 48,
  },
  {
    id: 'pool_cleaning',
    labelRu: 'Санитарная обработка бассейна',
    labelTr: 'Havuz Dezenfeksiyon Çalışması',
    titleTr: 'Havuz Temizliği ve Klorlama Duyurusu',
    titleRu: 'Чистка и дезинфекция бассейна',
    bodyTr:
      'Pazar gecesi 22:00 itibarıyla yüzme havuzunda haftalık dezenfeksiyon yapılacaktır. Pazartesi saat 09:00 itibarıyla kullanıma açılacaktır.',
    bodyRu:
      'В воскресенье с 22:00 пройдёт еженедельная дезинфекция бассейна. Бассейн откроется в понедельник в 09:00.',
    isEmergency: false,
    expiresInHours: 72,
  },
]
