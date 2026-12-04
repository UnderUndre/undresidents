import type { Payload } from 'payload'

/**
 * Idempotent seed script (T014):
 * - 1 system admin user (for /admin)
 * - 6 synthetic RU/TR Contacts (management, security, emergency 112, utilities)
 * - 3 Announcements: 1 active emergency, 1 active regular, 1 EXPIRED emergency (for EC-3 verification)
 * - 4 DemoTickets with deterministic 128-bit hex tokens (isSeed: true)
 */

const SEED_TICKETS = [
  {
    ticketToken: '11111111111111111111111111111101',
    category: 'lighting' as const,
    location: 'Block A, Floor 3',
    descriptionTr: '3. kat merdiven boşluğundaki sensörlü lamba dün akşamdan beri yanmıyor.',
    descriptionRu: 'На 3-м этаже блока A со вчерашнего вечера не включается датчик света на лестнице.',
    sourceLanguage: 'ru' as const,
    presetPhotoId: 'lamp' as const,
    status: 'RECEIVED' as const,
    publicReplyTr: '',
    publicReplyRu: '',
    isReplyMachineTranslated: false,
  },
  {
    ticketToken: '11111111111111111111111111111102',
    category: 'plumbing' as const,
    location: 'Block B, Basement Parking',
    descriptionTr: 'Kapalı otopark B blok girişinde tavan borusundan su damlıyor.',
    descriptionRu: 'В подземном паркинге у входа в блок B капает вода с потолочной трубы.',
    sourceLanguage: 'tr' as const,
    presetPhotoId: 'leak' as const,
    status: 'IN_PROGRESS' as const,
    publicReplyTr: 'Tesisat teknisyenimiz alanı inceledi, vana değişimi bugün 16:00’da yapılacaktır.',
    publicReplyRu: 'Сантехник осмотрел участок, замена клапана запланирована сегодня на 16:00.',
    isReplyMachineTranslated: true,
  },
  {
    ticketToken: '11111111111111111111111111111103',
    category: 'elevator' as const,
    location: 'Block C, Main Lift',
    descriptionTr: 'C blok ana asansör kapısı 2. katta yavaş kapanıyor ve ses yapıyor.',
    descriptionRu: 'Двери главного лифта в блоке C на 2-м этаже закрываются медленно и со скрипом.',
    sourceLanguage: 'ru' as const,
    presetPhotoId: 'elevator' as const,
    status: 'RESPONDED' as const,
    publicReplyTr: 'Yetkili asansör bakım firması çağrıldı. Yarın saat 10:00’da kapı ayarı yapılacaktır.',
    publicReplyRu: 'Вызвана сервисная служба лифтов. Завтра в 10:00 будет выполнена регулировка дверей.',
    isReplyMachineTranslated: true,
  },
  {
    ticketToken: '11111111111111111111111111111104',
    category: 'cleaning' as const,
    location: 'Courtyard North Gate',
    descriptionTr: 'Kuzey kapısı yanındaki geri dönüşüm konteynerleri doldu.',
    descriptionRu: 'Контейнеры для раздельного сбора у северных ворот переполнены.',
    sourceLanguage: 'tr' as const,
    presetPhotoId: 'trash' as const,
    status: 'CLOSED' as const,
    publicReplyTr: 'Temizlik ekibi konteynerleri boşalttı ve çevreyi yıkadı.',
    publicReplyRu: 'Служба уборки освободила контейнеры и вымыла площадку.',
    isReplyMachineTranslated: false,
  },
]

const SEED_CONTACTS = [
  {
    category: 'management' as const,
    nameTr: 'Site Yönetimi Ofisi (Mersin Akdeniz Demo)',
    nameRu: 'Офис управляющей компании (демо)',
    phone: '+90 324 555 01 10',
    workingHoursTr: 'Pzt–Cmt 09:00–18:00',
    workingHoursRu: 'Пн–Сб 09:00–18:00',
    isEmergency: false,
  },
  {
    category: 'management' as const,
    nameTr: 'Teknik Servis ve Bakım Sorumlusu',
    nameRu: 'Дежурный техник комплекса',
    phone: '+90 324 555 01 20',
    workingHoursTr: 'Her gün 08:30–20:00',
    workingHoursRu: 'Ежедневно 08:30–20:00',
    isEmergency: false,
  },
  {
    category: 'security' as const,
    nameTr: '7/24 Site Güvenlik Kapısı (Ana Giriş)',
    nameRu: 'Охрана комплекса 24/7 (Главный вход)',
    phone: '+90 324 555 01 99',
    workingHoursTr: '7/24 Kesintisiz',
    workingHoursRu: 'Круглосуточно 24/7',
    isEmergency: true,
  },
  {
    category: 'emergency' as const,
    nameTr: '112 Acil Çağrı Merkezi (Polis, İtfaiye, Ambulans)',
    nameRu: '112 Единая экстренная служба Турции (Скорая, Пожарная, Полиция)',
    phone: '112',
    workingHoursTr: '7/24 Resmî Acil Hat',
    workingHoursRu: '24/7 Официальная экстренная линия',
    isEmergency: true,
  },
  {
    category: 'utilities' as const,
    nameTr: 'MESKİ Su Arıza Hattı (Mersin)',
    nameRu: 'Аварийная служба водоснабжения (MESKİ)',
    phone: '185',
    workingHoursTr: '7/24 Arıza Hattı',
    workingHoursRu: 'Круглосуточная линия',
    isEmergency: false,
  },
  {
    category: 'utilities' as const,
    nameTr: 'Toroslar EDAŞ Elektrik Arıza',
    nameRu: 'Аварийная электросеть (Toroslar EDAŞ)',
    phone: '186',
    workingHoursTr: '7/24 Arıza Hattı',
    workingHoursRu: 'Круглосуточная линия',
    isEmergency: false,
  },
]

export async function seedDemoData(payload: Payload): Promise<void> {
  // 1. Admin user
  const existingUsers = await payload.find({
    collection: 'users',
    limit: 1,
    overrideAccess: true,
  })
  if (existingUsers.totalDocs === 0) {
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: process.env.ADMIN_EMAIL || 'admin@resident-portal.demo',
        password: process.env.ADMIN_PASSWORD || 'ChangeMeDemo2026!',
        role: 'admin',
      },
    })
  }

  // 2. Contacts (idempotent check)
  const existingContacts = await payload.find({
    collection: 'contacts',
    limit: 1,
    overrideAccess: true,
  })
  if (existingContacts.totalDocs === 0) {
    for (const contact of SEED_CONTACTS) {
      await payload.create({
        collection: 'contacts',
        overrideAccess: true,
        data: contact,
      })
    }
  }

  // 3. Announcements (including 1 expired emergency alert for EC-3 & 1 missing RU translation for EC-4)
  const existingAnnouncements = await payload.find({
    collection: 'announcements',
    limit: 1,
    where: { isSeed: { equals: true } },
    overrideAccess: true,
  })
  if (existingAnnouncements.totalDocs === 0) {
    const now = Date.now()
    const hourMs = 3600 * 1000

    const seedAnnouncements = [
      {
        isSeed: true,
        titleTr: 'Planlı Su Kesintisi — A ve B Blok Hidrofor Bakımı',
        titleRu: 'Плановое отключение воды — обслуживание насосной в блоках A и B',
        bodyTr:
          'Yarın 10:00 - 12:30 saatleri arasında hidrofor bakımı yapılacaktır. Lütfen önceden su tedbiri alınız.',
        bodyRu:
          'Завтра с 10:00 до 12:30 будет проводиться техобслуживание насосной станции. Просим заранее сделать запас воды.',
        sourceLanguage: 'tr' as const,
        isMachineTranslated: true,
        isEmergency: true,
        publishedAt: new Date(now - 2 * hourMs).toISOString(),
        expiresAt: new Date(now + 48 * hourMs).toISOString(),
      },
      {
        isSeed: true,
        titleTr: 'Bahçe İlaçlama ve Çocuk Parkı Kullanımı Hakkında',
        titleRu: '', // Intentionally empty to demonstrate EC-4 original-language fallback!
        bodyTr:
          'Cumartesi sabahı 07:00 - 09:00 arasında peyzaj alanında haşere ilaçlaması yapılacaktır. Evcil hayvan sahiplerinin dikkatine sunarız.',
        bodyRu: '',
        sourceLanguage: 'tr' as const,
        isMachineTranslated: false,
        isEmergency: false,
        publishedAt: new Date(now - 12 * hourMs).toISOString(),
        expiresAt: new Date(now + 120 * hourMs).toISOString(),
      },
      {
        isSeed: true,
        titleTr: 'Süresi Dolmuş Acil Uyarı: Jeneratör Testi',
        titleRu: 'Истёкшее аварийное предупреждение: тест генератора',
        bodyTr:
          'Dün 15:00 - 15:30 arasında planlı jeneratör testi tamamlanmıştır. Bu duyuru otomatik olarak arşivlenmiştir.',
        bodyRu:
          'Вчера с 15:00 до 15:30 проведён плановый тест генератора. Объявление автоматически снято с активных аварий.',
        sourceLanguage: 'tr' as const,
        isMachineTranslated: false,
        isEmergency: true,
        publishedAt: new Date(now - 36 * hourMs).toISOString(),
        expiresAt: new Date(now - 6 * hourMs).toISOString(),
      },
    ]

    for (const ann of seedAnnouncements) {
      await payload.create({
        collection: 'announcements',
        overrideAccess: true,
        data: ann,
      })
    }
  }

  // 4. DemoTickets (4 global seed tickets)
  const existingTickets = await payload.find({
    collection: 'demo-tickets',
    limit: 1,
    where: { isSeed: { equals: true } },
    overrideAccess: true,
  })
  if (existingTickets.totalDocs === 0) {
    for (const ticket of SEED_TICKETS) {
      await payload.create({
        collection: 'demo-tickets',
        overrideAccess: true,
        data: {
          ...ticket,
          isSeed: true,
        },
      })
    }
  }
}
