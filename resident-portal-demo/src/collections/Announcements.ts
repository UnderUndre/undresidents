import type { CollectionConfig, Where } from 'payload'

import { getSandboxSessionFromContext, isAdmin } from '../access/isAdmin'

export const Announcements: CollectionConfig = {
  slug: 'announcements',
  admin: {
    useAsTitle: 'titleTr',
    defaultColumns: ['titleTr', 'isEmergency', 'isSeed', 'publishedAt', 'expiresAt'],
  },
  access: {
    read: ({ req }): boolean | Where => {
      if (isAdmin({ req })) return true
      const sid = getSandboxSessionFromContext(req)
      if (!sid) {
        return { isSeed: { equals: true } }
      }
      return {
        or: [{ isSeed: { equals: true } }, { sandboxSessionId: { equals: sid } }],
      }
    },
    create: ({ req }) => {
      if (isAdmin({ req })) return true
      return Boolean(getSandboxSessionFromContext(req))
    },
    update: ({ req }): boolean | Where => {
      if (isAdmin({ req })) return true
      const sid = getSandboxSessionFromContext(req)
      if (!sid) return false
      return {
        and: [{ sandboxSessionId: { equals: sid } }, { isSeed: { equals: false } }],
      }
    },
    delete: ({ req }): boolean | Where => {
      if (isAdmin({ req })) return true
      const sid = getSandboxSessionFromContext(req)
      if (!sid) return false
      return {
        and: [{ sandboxSessionId: { equals: sid } }, { isSeed: { equals: false } }],
      }
    },
  },
  fields: [
    {
      name: 'sandboxSessionId',
      type: 'text',
      index: true,
    },
    {
      name: 'isSeed',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      index: true,
    },
    {
      name: 'titleTr',
      type: 'text',
      maxLength: 150,
    },
    {
      name: 'titleRu',
      type: 'text',
      maxLength: 150,
    },
    {
      name: 'bodyTr',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'bodyRu',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'sourceLanguage',
      type: 'select',
      required: true,
      defaultValue: 'tr',
      options: [
        { label: 'Türkçe', value: 'tr' },
        { label: 'Русский', value: 'ru' },
      ],
    },
    {
      name: 'isMachineTranslated',
      type: 'checkbox',
      defaultValue: false,
      required: true,
    },
    {
      name: 'isEmergency',
      type: 'checkbox',
      defaultValue: false,
      required: true,
    },
    {
      name: 'publishedAt',
      type: 'date',
      required: true,
    },
    {
      name: 'expiresAt',
      type: 'date',
      required: true,
      index: true,
    },
    {
      name: 'sessionExpiresAt',
      type: 'date',
      index: true,
    },
  ],
}
