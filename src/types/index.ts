// ============================================================
// VIRALSCOPE AI — Core Types
// ============================================================

export type OutlierCategory = 'normal' | 'interesting' | 'viral' | 'opportunity'

export interface VideoResult {
  id: string
  youtubeId: string
  title: string
  description: string
  thumbnailUrl: string
  channelId: string
  channelTitle: string
  channelSubs: number
  channelAvgViews: number
  viewCount: number
  likeCount: number
  commentCount: number
  publishedAt: string
  duration: string          // ISO 8601, e.g. "PT12M34S"
  durationSeconds: number
  // Computed
  daysOld: number
  viewsPerDay: number
  viewsToSubsRatio: number
  outlierScore: number
  outlierCategory: OutlierCategory
  isOpportunity: boolean
  tags: string[]
  language?: string
}

export interface ChannelData {
  id: string
  title: string
  description: string
  thumbnailUrl: string
  subscriberCount: number
  videoCount: number
  viewCount: number
  country?: string
  avgViewsPerVideo: number
}

export interface SearchFilters {
  keyword: string
  language?: string
  country?: string
  publishedAfter?: string   // ISO date
  minViews?: number
  maxChannelSubs?: number
  minDurationSeconds?: number
  maxDurationSeconds?: number
  minOutlierScore?: number
  orderBy: 'outlierScore' | 'viewCount' | 'viewsPerDay' | 'publishedAt'
  maxResults?: number
}

export interface SearchResult {
  id: string
  keyword: string
  filters: SearchFilters
  videos: VideoResult[]
  totalFound: number
  opportunities: number
  viralCount: number
  avgOutlierScore: number
  createdAt: string
  creditsUsed: number
}

// ── AI Analysis ──────────────────────────────────────────────

export interface VideoAnalysis {
  videoId: string
  whyItWorked: string
  hookType: string
  titleStructure: string
  mainPromise: string
  dominantEmotion: string
  targetAudience: string
  replicableFormat: string
  similarIdeas: string[]
  opportunityScore: number   // 0-10
  analysisModel: string
  createdAt: string
}

export interface ThumbnailAnalysis {
  videoId: string
  visualDescription: string
  patternUsed: string
  dominantColors: string[]   // hex
  visualEmotion: string
  textOverlay?: string
  composition: string
  basePrompt: string
  promptVariations: string[]
  createdAt: string
}

// ── Generated Content ─────────────────────────────────────────

export interface GeneratedIdeas {
  id: string
  sourceKeyword: string
  videoIdeas: string[]
  titleAlternatives: string[]
  hooks: string[]
  storytellingAngles: string[]
  shortsFormats: string[]
  longVideoFormats: string[]
  createdAt: string
}

export interface GeneratedTitles {
  id: string
  topic: string
  tone: string
  titles: string[]
  hooks: string[]
  createdAt: string
}

// ── Niches ────────────────────────────────────────────────────

export interface Niche {
  id: string
  userId: string
  name: string
  keywords: string[]
  videoCount: number
  avgViews: number
  avgOutlierScore: number
  competitionLevel: 'low' | 'medium' | 'high'
  growthPotential: 'low' | 'medium' | 'high'
  monetizationLevel: 'low' | 'medium' | 'high'
  estimatedCPM: number
  lastUpdated: string
  createdAt: string
}

// ── Credits & Plans ───────────────────────────────────────────

export type PlanName = 'free' | 'pro' | 'premium'

export interface Plan {
  id: string
  name: PlanName
  displayName: string
  price: number              // EUR cents/month
  credits: number
  maxSearches: number | null // null = unlimited
  maxAiAnalyses: number | null
  features: string[]
  stripePriceId: string
}

export interface UserCredits {
  userId: string
  planName: PlanName
  totalCredits: number
  usedCredits: number
  remainingCredits: number
  resetDate: string
}

export type CreditAction =
  | 'search'          // 5 credits
  | 'ai_analysis'     // 3 credits
  | 'ideas_gen'       // 5 credits
  | 'titles_gen'      // 3 credits
  | 'thumbnail_analysis' // 2 credits

export const CREDIT_COSTS: Record<CreditAction, number> = {
  search: 5,
  ai_analysis: 3,
  ideas_gen: 5,
  titles_gen: 3,
  thumbnail_analysis: 2,
}

// ── API Responses ─────────────────────────────────────────────

export interface ApiResponse<T> {
  data?: T
  error?: string
  creditsUsed?: number
  creditsRemaining?: number
}

// ── YouTube API raw ───────────────────────────────────────────

export interface YouTubeVideoItem {
  kind: string
  etag: string
  id: { kind: string; videoId: string } | string
  snippet: {
    publishedAt: string
    channelId: string
    title: string
    description: string
    thumbnails: {
      default: { url: string; width: number; height: number }
      medium: { url: string; width: number; height: number }
      high: { url: string; width: number; height: number }
      standard?: { url: string; width: number; height: number }
      maxres?: { url: string; width: number; height: number }
    }
    channelTitle: string
    tags?: string[]
    defaultAudioLanguage?: string
  }
  statistics?: {
    viewCount: string
    likeCount: string
    commentCount: string
    favoriteCount: string
  }
  contentDetails?: {
    duration: string
    dimension: string
    definition: string
    caption: string
  }
}

export interface YouTubeChannelItem {
  id: string
  snippet: {
    title: string
    description: string
    thumbnails: { default: { url: string }; medium: { url: string }; high: { url: string } }
    country?: string
  }
  statistics: {
    viewCount: string
    subscriberCount: string
    hiddenSubscriberCount: boolean
    videoCount: string
  }
}
