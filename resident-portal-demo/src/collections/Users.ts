import type { CollectionConfig } from 'payload'

import { adminOnly } from '../access/isAdmin'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
  },
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'role',
      type: 'select',
      defaultValue: 'admin',
      required: true,
      options: [{ label: 'System Admin', value: 'admin' }],
    },
  ],
}
