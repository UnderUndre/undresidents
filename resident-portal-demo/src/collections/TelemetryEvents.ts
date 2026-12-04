import type { CollectionConfig } from 'payload'

import { adminOnly, isAdmin } from '../access/isAdmin'

export const ALLOWED_TELEMETRY_EVENTS = [
  'demo_opened',
  'language_changed',
  'contact_opened',
  'announcement_opened',
  'issue_form_started',
  'issue_form_completed',
  'ticket_status_opened',
  'ticket_status_opened_after_reply',
  'management_mode_opened',
  'ticket_replied',
  'ticket_status_changed',
  'announcement_created',
  'fake_door_clicked',
  'pilot_form_started',
  'pilot_form_completed',
  'paid_pilot_selected',
] as const

export type TelemetryEventName = (typeof ALLOWED_TELEMETRY_EVENTS)[number]

export const TelemetryEvents: CollectionConfig = {
  slug: 'telemetry-events',
  admin: {
    useAsTitle: 'eventName',
    defaultColumns: ['eventName', 'roleMode', 'language', 'sandboxSessionHash', 'createdAt'],
  },
  access: {
    read: adminOnly,
    create: ({ req }) => isAdmin({ req }) || req.context?.telemetryWrite === true,
    update: () => false,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'sandboxSessionHash',
      type: 'text',
      required: true,
      index: true,
      maxLength: 16,
    },
    {
      name: 'roleMode',
      type: 'select',
      required: true,
      options: [
        { label: 'Landing', value: 'landing' },
        { label: 'Resident', value: 'resident' },
        { label: 'Management', value: 'management' },
      ],
    },
    {
      name: 'eventName',
      type: 'select',
      required: true,
      options: ALLOWED_TELEMETRY_EVENTS.map((value) => ({ label: value, value })),
    },
    {
      name: 'language',
      type: 'select',
      required: true,
      options: [
        { label: 'Русский', value: 'ru' },
        { label: 'Türkçe', value: 'tr' },
      ],
    },
  ],
}
