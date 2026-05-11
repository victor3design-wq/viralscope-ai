// src/app/api/youtube/search/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, checkAndDeductCredits, saveSearch } from '@/lib/supabase'
import { searchVideos } from '@/lib/youtube'
import type { SearchFilters } from '@/types'

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const body = await req.json()
    const filters: SearchFilters = {
      keyword: body.keyword?.trim(),
      language: body.language,
      country: body.country,
      publishedAfter: body.publishedAfter,
      minViews: body.minViews ? parseInt(body.minViews) : undefined,
      maxChannelSubs: body.maxChannelSubs ? parseInt(body.maxChannelSubs) : undefined,
      minDurationSeconds: body.minDurationSeconds,
      maxDurationSeconds: body.maxDurationSeconds,
      minOutlierScore: body.minOutlierScore ? parseFloat(body.minOutlierScore) : undefined,
      orderBy: body.orderBy ?? 'outlierScore',
      maxResults: Math.min(body.maxResults ?? 24, 50),
    }

    if (!filters.keyword) {
      return NextResponse.json({ error: 'Keyword requerida' }, { status: 400 })
    }

    // Check and deduct credits
    const creditCheck = await checkAndDeductCredits(user.id, 'search')
    if (!creditCheck.success) {
      return NextResponse.json(
        { error: creditCheck.error, creditsRemaining: creditCheck.remaining },
        { status: 402 }
      )
    }

    // Fetch videos from YouTube
    const videos = await searchVideos(filters)

    // Save to database
    const search = await saveSearch(user.id, filters.keyword, filters, videos, 5)

    return NextResponse.json({
      data: {
        searchId: search.id,
        keyword: filters.keyword,
        videos,
        totalFound: videos.length,
        opportunities: videos.filter(v => v.isOpportunity).length,
        viralCount: videos.filter(v => v.outlierCategory === 'viral' || v.outlierCategory === 'opportunity').length,
        avgOutlierScore: videos.length > 0
          ? Math.round(videos.reduce((a, v) => a + v.outlierScore, 0) / videos.length * 10) / 10
          : 0,
      },
      creditsUsed: 5,
      creditsRemaining: creditCheck.remaining,
    })

  } catch (error: any) {
    console.error('Search error:', error)
    return NextResponse.json(
      { error: error.message ?? 'Error en la búsqueda' },
      { status: 500 }
    )
  }
}
