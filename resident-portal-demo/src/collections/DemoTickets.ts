import type { CollectionConfig, Where } from 'payload'

import { getSandboxSessionFromContext, isAdmin } from '../access/isAdmin'

export const DemoTickets: CollectionConfig = {
  slug: 'demo-tickets',
  admin: {
    useAsTitle: 'ticketToken',
    defaultColumns: ['ticketToken', 'category', 'status', 'sourceLanguage', 'isSeed'],
  },
  access: {
    read: ({ req }): boolean | Where => {
      if (isAdmin({ req })) return true
      const sid = getSandboxSessionFromContext(req)
      if (!sid) return false
      return {
        or: [{ sandboxSessionId: { equals: sid } }, { isSeed: { equals: true } }],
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
      name: 'ticketToken',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      maxLength: 32,
    },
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
      name: 'seedSourceToken',
      type: 'text',
      index: true,
      maxLength: 32,
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Lighting', value: 'lighting' },
        { label: 'Plumbing', value: 'plumbing' },
        { label: 'Elevator', value: 'elevator' },
        { label: 'Cleaning', value: 'cleaning' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'location',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      name: 'descriptionTr',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'descriptionRu',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'sourceLanguage',
      type: 'select',
      required: true,
      defaultValue: 'ru',
      options: [
        { label: 'Türkçe', value: 'tr' },
        { label: 'Русский', value: 'ru' },
      ],
    },
    {
      name: 'presetPhotoId',
      type: 'select',
      options: [
        { label: 'Lamp', value: 'lamp' },
        { label: 'Leak', value: 'leak' },
        { label: 'Elevator', value: 'elevator' },
        { label: 'Trash', value: 'trash' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'RECEIVED',
      index: true,
      options: [
        { label: 'RECEIVED', value: 'RECEIVED' },
        { label: 'IN_PROGRESS', value: 'IN_PROGRESS' },
        { label: 'RESPONDED', value: 'RESPONDED' },
        { label: 'CLOSED', value: 'CLOSED' },
      ],
    },
    {
      name: 'publicReplyTr',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'publicReplyRu',
      type: 'textarea',
      maxLength: 2000,
    },
    {
      name: 'isReplyMachineTranslated',
      type: 'checkbox',
      defaultValue: false,
      required: true,
    },
    {
      name: 'sessionExpiresAt',
      type: 'date',
      index: true,
    },
  ],
}
