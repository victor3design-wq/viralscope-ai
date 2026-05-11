// ============================================================
// VIRALSCOPE AI — YouTube Data API v3 + Outlier Scoring
// ============================================================

import type {
  VideoResult,
  ChannelData,
  SearchFilters,
  YouTubeVideoItem,
  YouTubeChannelItem,
  OutlierCategory,
} from '@/types'

const YT_API_BASE = 'https://www.googleapis.com/youtube/v3'
const API_KEY = process.env.YOUTUBE_API_KEY!

// ── Outlier Score Formula ─────────────────────────────────────

/**
 * outlier_score = video_views / max(channel_avg_views, 1)
 *
 * If no channel history: use composite score from views/day,
 * views/subs ratio, and freshness.
 */
export function calculateOutlierScore(
  videoViews: number,
  channelAvgViews: number,
  viewsPerDay: number,
  channelSubs: number,
  daysOld: number
): number {
  if (channelAvgViews > 0) {
    return Math.round((videoViews / channelAvgViews) * 10) / 10
  }

  // Fallback composite score
  const vpd = viewsPerDay / 1000           // normalised views/day
  const ratio = channelSubs > 0 ? videoViews / channelSubs : 0
  const freshness = Math.max(0, 1 - daysOld / 90) // decays over 90 days
  const composite = vpd * 0.4 + ratio * 0.4 + freshness * 0.2

  return Math.round(composite * 10) / 10
}

export function getOutlierCategory(score: number): OutlierCategory {
  if (score >= 10) return 'opportunity'
  if (score >= 3) return 'viral'
  if (score >= 1) return 'interesting'
  return 'normal'
}

/**
 * A video is an "opportunity" if it meets 3+ of these criteria:
 * - High views relative to channel
 * - Small/medium channel (< 500K subs)
 * - Recent publication (< 30 days)
 * - High views/subs ratio
 * - Outlier score >= 5
 */
export function detectOpportunity(video: Partial<VideoResult>): boolean {
  let score = 0
  if ((video.outlierScore ?? 0) >= 5) score++
  if ((video.channelSubs ?? 0) < 500_000) score++
  if ((video.daysOld ?? 99) < 30) score++
  if ((video.viewsToSubsRatio ?? 0) > 5) score++
  if ((video.viewsPerDay ?? 0) > 50_000) score++
  return score >= 3
}

// ── Duration Parser ───────────────────────────────────────────

export function parseDuration(iso: string): number {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return 0
  const h = parseInt(match[1] ?? '0')
  const m = parseInt(match[2] ?? '0')
  const s = parseInt(match[3] ?? '0')
  return h * 3600 + m * 60 + s
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

// ── Channel Fetcher ───────────────────────────────────────────

export async function fetchChannels(channelIds: string[]): Promise<Map<string, ChannelData>> {
  if (channelIds.length === 0) return new Map()

  const unique = [...new Set(channelIds)]
  const chunks = []
  for (let i = 0; i < unique.length; i += 50) chunks.push(unique.slice(i, i + 50))

  const map = new Map<string, ChannelData>()

  for (const chunk of chunks) {
    const url = new URL(`${YT_API_BASE}/channels`)
    url.searchParams.set('key', API_KEY)
    url.searchParams.set('part', 'snippet,statistics')
    url.searchParams.set('id', chunk.join(','))
    url.searchParams.set('maxResults', '50')

    const res = await fetch(url.toString(), { next: { revalidate: 3600 } })
    if (!res.ok) continue

    const data = await res.json()
    for (const item of data.items as YouTubeChannelItem[]) {
      const subs = parseInt(item.statistics.subscriberCount ?? '0')
      const totalViews = parseInt(item.statistics.viewCount ?? '0')
      const videoCount = parseInt(item.statistics.videoCount ?? '1')

      map.set(item.id, {
        id: item.id,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnailUrl: item.snippet.thumbnails.high?.url ?? item.snippet.thumbnails.default.url,
        subscriberCount: subs,
        videoCount,
        viewCount: totalViews,
        country: item.snippet.country,
        avgViewsPerVideo: videoCount > 0 ? Math.round(totalViews / videoCount) : 0,
      })
    }
  }

  return map
}

// ── Video Details Fetcher ─────────────────────────────────────

export async function fetchVideoDetails(videoIds: string[]): Promise<Map<string, YouTubeVideoItem>> {
  const map = new Map<string, YouTubeVideoItem>()
  const chunks = []
  for (let i = 0; i < videoIds.length; i += 50) chunks.push(videoIds.slice(i, i + 50))

  for (const chunk of chunks) {
    const url = new URL(`${YT_API_BASE}/videos`)
    url.searchParams.set('key', API_KEY)
    url.searchParams.set('part', 'snippet,statistics,contentDetails')
    url.searchParams.set('id', chunk.join(','))

    const res = await fetch(url.toString(), { next: { revalidate: 600 } })
    if (!res.ok) continue

    const data = await res.json()
    for (const item of data.items as YouTubeVideoItem[]) {
      map.set(typeof item.id === 'string' ? item.id : item.id.videoId, item)
    }
  }

  return map
}

// ── Main Search Function ──────────────────────────────────────

export async function searchVideos(filters: SearchFilters): Promise<VideoResult[]> {
  // 1. Search for video IDs
  const searchUrl = new URL(`${YT_API_BASE}/search`)
  searchUrl.searchParams.set('key', API_KEY)
  searchUrl.searchParams.set('part', 'snippet')
  searchUrl.searchParams.set('q', filters.keyword)
  searchUrl.searchParams.set('type', 'video')
  searchUrl.searchParams.set('maxResults', String(filters.maxResults ?? 24))
  searchUrl.searchParams.set('order', 'relevance')

  if (filters.publishedAfter) {
    searchUrl.searchParams.set('publishedAfter', new Date(filters.publishedAfter).toISOString())
  }
  if (filters.language) {
    searchUrl.searchParams.set('relevanceLanguage', filters.language)
  }
  if (filters.country) {
    searchUrl.searchParams.set('regionCode', filters.country)
  }
  if (filters.minDurationSeconds && filters.minDurationSeconds >= 240) {
    searchUrl.searchParams.set('videoDuration', 'medium')
  }

  const searchRes = await fetch(searchUrl.toString(), { next: { revalidate: 300 } })
  if (!searchRes.ok) {
    const err = await searchRes.json()
    throw new Error(`YouTube Search API error: ${err.error?.message}`)
  }

  const searchData = await searchRes.json()
  const items = searchData.items as YouTubeVideoItem[]
  if (!items?.length) return []

  const videoIds = items.map(i =>
    typeof i.id === 'string' ? i.id : i.id.videoId
  )

  // 2. Fetch full video details (stats + duration)
  const videoDetailsMap = await fetchVideoDetails(videoIds)

  // 3. Fetch channel data
  const channelIds = [...new Set(
    Object.values(Object.fromEntries(videoDetailsMap)).map(v => v.snippet.channelId)
  )]
  const channelMap = await fetchChannels(channelIds)

  // 4. Assemble VideoResult objects
  const now = Date.now()
  const results: VideoResult[] = []

  for (const videoId of videoIds) {
    const detail = videoDetailsMap.get(videoId)
    if (!detail) continue

    const channelId = detail.snippet.channelId
    const channel = channelMap.get(channelId)

    const views = parseInt(detail.statistics?.viewCount ?? '0')
    const likes = parseInt(detail.statistics?.likeCount ?? '0')
    const comments = parseInt(detail.statistics?.commentCount ?? '0')
    const publishedAt = detail.snippet.publishedAt
    const daysOld = Math.max(1, Math.round((now - new Date(publishedAt).getTime()) / 86_400_000))
    const durationSeconds = parseDuration(detail.contentDetails?.duration ?? 'PT0S')
    const subs = channel?.subscriberCount ?? 0
    const channelAvg = channel?.avgViewsPerVideo ?? 0
    const viewsPerDay = Math.round(views / daysOld)
    const viewsToSubsRatio = subs > 0 ? Math.round((views / subs) * 10) / 10 : 0

    const outlierScore = calculateOutlierScore(views, channelAvg, viewsPerDay, subs, daysOld)
    const outlierCategory = getOutlierCategory(outlierScore)

    const video: VideoResult = {
      id: videoId,
      youtubeId: videoId,
      title: detail.snippet.title,
      description: detail.snippet.description,
      thumbnailUrl:
        detail.snippet.thumbnails.maxres?.url ??
        detail.snippet.thumbnails.high?.url ??
        detail.snippet.thumbnails.medium.url,
      channelId,
      channelTitle: detail.snippet.channelTitle,
      channelSubs: subs,
      channelAvgViews: channelAvg,
      viewCount: views,
      likeCount: likes,
      commentCount: comments,
      publishedAt,
      duration: formatDuration(durationSeconds),
      durationSeconds,
      daysOld,
      viewsPerDay,
      viewsToSubsRatio,
      outlierScore,
      outlierCategory,
      isOpportunity: detectOpportunity({ outlierScore, channelSubs: subs, daysOld, viewsToSubsRatio, viewsPerDay }),
      tags: detail.snippet.tags ?? [],
      language: detail.snippet.defaultAudioLanguage,
    }

    // Apply client-side filters
    if (filters.minViews && views < filters.minViews) continue
    if (filters.maxChannelSubs && subs > filters.maxChannelSubs) continue
    if (filters.minOutlierScore && outlierScore < filters.minOutlierScore) continue
    if (filters.minDurationSeconds && durationSeconds < filters.minDurationSeconds) continue
    if (filters.maxDurationSeconds && durationSeconds > filters.maxDurationSeconds) continue

    results.push(video)
  }

  // 5. Sort
  return results.sort((a, b) => {
    switch (filters.orderBy) {
      case 'viewCount': return b.viewCount - a.viewCount
      case 'viewsPerDay': return b.viewsPerDay - a.viewsPerDay
      case 'publishedAt': return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      default: return b.outlierScore - a.outlierScore
    }
  })
}

// ── Format helpers (for UI) ───────────────────────────────────

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

export function formatSubs(n: number): string {
  return formatViews(n)
}

export function outlierColor(category: OutlierCategory): string {
  switch (category) {
    case 'opportunity': return 'text-red-400 bg-red-400/10 border-red-400/20'
    case 'viral': return 'text-amber-400 bg-amber-400/10 border-amber-400/20'
    case 'interesting': return 'text-green-400 bg-green-400/10 border-green-400/20'
    default: return 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20'
  }
}

export function outlierLabel(category: OutlierCategory): string {
  switch (category) {
    case 'opportunity': return '🔥 Oportunidad'
    case 'viral': return '⚡ Viral'
    case 'interesting': return '✅ Interesante'
    default: return '• Normal'
  }
}
