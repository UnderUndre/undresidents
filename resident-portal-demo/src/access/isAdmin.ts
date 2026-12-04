import type { Access, AccessArgs } from 'payload'

export const isAdmin = ({ req }: AccessArgs): boolean => {
  return Boolean(req?.user)
}

export const getSandboxSessionFromContext = (req: AccessArgs['req']): string | null => {
  const sid = req?.context?.sandboxSessionId
  return typeof sid === 'string' && sid.length >= 16 ? sid : null
}

export const adminOnly: Access = ({ req }) => Boolean(req?.user)
