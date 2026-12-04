import type { CollectionConfig } from 'payload'

import { adminOnly, isAdmin } from '../access/isAdmin'

export const PilotRequests: CollectionConfig = {
  slug: 'pilot-requests',
  admin: {
    useAsTitle: 'companyOrComplexName',
    defaultColumns: ['referenceId', 'companyOrComplexName', 'city', 'pilotTier', 'notificationStatus', 'createdAt'],
  },
  access: {
    read: adminOnly,
    create: ({ req }) => isAdmin({ req }) || req.context?.pilotSubmission === true,
    update: ({ req }) => isAdmin({ req }) || req.context?.internalNotificationUpdate === true,
    delete: adminOnly,
  },
  fields: [
    {
      name: 'referenceId',
      type: 'text',
      required: true,
      unique: true,
      maxLength: 32,
    },
    {
      name: 'companyOrComplexName',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'city',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      name: 'objectCount',
      type: 'number',
      required: true,
      min: 1,
      max: 500,
    },
    {
      name: 'unitCount',
      type: 'number',
      required: true,
      min: 1,
      max: 50000,
    },
    {
      name: 'requiredLanguages',
      type: 'text',
      required: true,
      maxLength: 64,
    },
    {
      name: 'hasDedicatedOperator',
      type: 'checkbox',
      required: true,
    },
    {
      name: 'currentTool',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'needsWhatsappBridge',
      type: 'checkbox',
      required: true,
    },
    {
      name: 'primaryPain',
      type: 'textarea',
      maxLength: 1000,
    },
    {
      name: 'decisionMakerRole',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      name: 'pilotTier',
      type: 'select',
      required: true,
      options: [
        { label: 'Paid Pilot', value: 'PAID' },
        { label: 'Discuss Pilot', value: 'DISCUSS' },
      ],
    },
    {
      name: 'contactName',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'contactPhoneOrEmail',
      type: 'text',
      required: true,
      maxLength: 120,
    },
    {
      name: 'kvkkNoticeVersion',
      type: 'text',
      required: true,
      maxLength: 32,
    },
    {
      name: 'kvkkNoticeAcceptedAt',
      type: 'date',
      required: true,
    },
    {
      name: 'sourceIpHash',
      type: 'text',
      maxLength: 64,
    },
    {
      name: 'notificationStatus',
      type: 'select',
      required: true,
      defaultValue: 'PENDING',
      options: [
        { label: 'Pending', value: 'PENDING' },
        { label: 'Sent', value: 'SENT' },
        { label: 'Failed', value: 'FAILED' },
      ],
    },
  ],
}
