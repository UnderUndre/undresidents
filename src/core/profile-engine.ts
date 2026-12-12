import type { AgentRecord, TenantProfile } from './types.js'

export interface ProfilePolicy {
  readonly profile: TenantProfile
  readonly label: string
  readonly maxHeroFilters: number
  readonly allowVerticalFilterSidebar: false
  readonly allowFilterModalOverlay: false
  readonly mapMode: 'split_view' | 'on_demand_toggle' | 'lazy_below_fold'
  readonly maxActiveAgents: number | null
  readonly allowedPageBlocks: readonly string[]
  readonly supportsCallForPrice: boolean
  readonly supportsPrivateVault: boolean
  readonly primaryCtaType: 'schedule_tour' | 'private_consultation' | 'direct_call_messenger'
  readonly requiredAnalyticsEvents: readonly string[]
}

const PROFILE_POLICIES: Record<TenantProfile, ProfilePolicy> = {
  urban_agency: {
    profile: 'urban_agency',
    label: 'Urban Brokerage',
    maxHeroFilters: 4,
    allowVerticalFilterSidebar: false,
    allowFilterModalOverlay: false,
    mapMode: 'split_view',
    maxActiveAgents: null,
    allowedPageBlocks: [
      'urbanMassSearchHero',
      'splitCatalogMap',
      'agentRosterGrid',
      'closingCostBanner',
      'neighborhoodLinks',
      'valuationCta',
    ],
    supportsCallForPrice: false,
    supportsPrivateVault: false,
    primaryCtaType: 'schedule_tour',
    requiredAnalyticsEvents: [
      'search_executed',
      'map_polygon_drawn',
      'listing_viewed',
      'tour_requested',
      'valuation_requested',
    ],
  },
  luxury: {
    profile: 'luxury',
    label: 'Luxury Editorial',
    maxHeroFilters: 1,
    allowVerticalFilterSidebar: false,
    allowFilterModalOverlay: false,
    mapMode: 'on_demand_toggle',
    maxActiveAgents: null,
    allowedPageBlocks: [
      'luxuryEditorialHero',
      'twoColCollection',
      'privateExclusivesGate',
      'marketResearchLibrary',
      'advisorConsultationCta',
    ],
    supportsCallForPrice: true,
    supportsPrivateVault: true,
    primaryCtaType: 'private_consultation',
    requiredAnalyticsEvents: [
      'collection_viewed',
      'currency_switched',
      'dossier_requested',
      'private_access_applied',
      'consultation_booked',
    ],
  },
  solo_agent: {
    profile: 'solo_agent',
    label: 'Solo Niche Advisor',
    maxHeroFilters: 0,
    allowVerticalFilterSidebar: false,
    allowFilterModalOverlay: false,
    mapMode: 'lazy_below_fold',
    maxActiveAgents: 1,
    allowedPageBlocks: [
      'soloPortraitHero',
      'curatedDistrictGrid',
      'soldArchiveStrip',
      'neighborhoodGuideBlock',
      'directMessengerBar',
    ],
    supportsCallForPrice: false,
    supportsPrivateVault: false,
    primaryCtaType: 'direct_call_messenger',
    requiredAnalyticsEvents: [
      'tel_click',
      'whatsapp_click',
      'telegram_click',
      'neighborhood_guide_read',
      'valuation_lead_submitted',
    ],
  },
}

export function getProfilePolicy(profile: TenantProfile): ProfilePolicy {
  return PROFILE_POLICIES[profile]
}

export function validatePageBlocksForProfile(args: {
  profile: TenantProfile
  blockSlugs: string[]
}): { valid: boolean; invalidBlocks: string[] } {
  const policy = getProfilePolicy(args.profile)
  const invalidBlocks = args.blockSlugs.filter((slug) => !policy.allowedPageBlocks.includes(slug))
  return { valid: invalidBlocks.length === 0, invalidBlocks }
}

export function validateAgentActivation(args: {
  profile: TenantProfile
  existingAgents: AgentRecord[]
  candidateAgentId?: string
  willBeActive: boolean
}): { valid: boolean; error?: string } {
  const policy = getProfilePolicy(args.profile)
  if (!args.willBeActive || policy.maxActiveAgents === null) {
    return { valid: true }
  }
  const otherActive = args.existingAgents.filter(
    (agent) => agent.isActive && agent.id !== args.candidateAgentId,
  )
  if (otherActive.length >= policy.maxActiveAgents) {
    return {
      valid: false,
      error: `Profile "${args.profile}" enforces a strict limit of ${policy.maxActiveAgents} active agent profile.`,
    }
  }
  return { valid: true }
}
