import type { CollectionConfig } from 'payload'

import { adminOnly } from '../access/isAdmin'

export const Contacts: CollectionConfig = {
  slug: 'contacts',
  admin: {
    useAsTitle: 'nameTr',
    defaultColumns: ['category', 'nameTr', 'phone', 'isEmergency'],
  },
  access: {
    read: () => true,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Management', value: 'management' },
        { label: 'Security', value: 'security' },
        { label: 'Emergency', value: 'emergency' },
        { label: 'Utilities', value: 'utilities' },
      ],
    },
    {
      name: 'nameTr',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'nameRu',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'phone',
      type: 'text',
      required: true,
      maxLength: 32,
    },
    {
      name: 'workingHoursTr',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'workingHoursRu',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'isEmergency',
      type: 'checkbox',
      defaultValue: false,
      required: true,
    },
  ],
}
