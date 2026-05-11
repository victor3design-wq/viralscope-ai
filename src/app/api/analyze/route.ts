// src/app/api/analyze/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, checkAndDeductCredits } from '@/lib/supabase'
import { analyzeVideoAI, analyzeVideoStream } from '@/lib/ai'
import { supabaseAdmin } from '@/lib/supabase'

// ── Streaming analysis ─────────────────────────────────────────
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const videoId = url.searchParams.get('videoId')

  if (!videoId) {
    return NextResponse.json({ error: 'videoId requerido' }, { status: 400 })
  }

  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Get video data from DB
  const { data: video } = await supabaseAdmin
    .from('videos')
    .select('*')
    .eq('id', videoId)
    .single()

  if (!video) return NextResponse.json({ error: 'Vídeo no encontrado' }, { status: 404 })

  const creditCheck = await checkAndDeductCredits(user.id, 'ai_analysis')
  if (!creditCheck.success) {
    return NextResponse.json({ error: creditCheck.error }, { status: 402 })
  }

  // Return a streaming response
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const videoData = {
          id: video.id,
          youtubeId: video.id,
          title: video.title,
          channelTitle: video.channel_title,
          channelSubs: video.channel_subs,
          viewCount: video.view_count,
          viewsPerDay: video.views_per_day,
          outlierScore: video.outlier_score,
          outlierCategory: video.outlier_category,
          daysOld: Math.round((Date.now() - new Date(video.published_at).getTime()) / 86_400_000),
          duration: video.duration,
          viewsToSubsRatio: video.channel_subs > 0 ? video.view_count / video.channel_subs : 0,
          isOpportunity: video.is_opportunity,
          // Required by type but not used in stream
          description: '',
          thumbnailUrl: video.thumbnail_url ?? '',
          channelId: video.channel_id,
          channelAvgViews: 0,
          likeCount: 0,
          commentCount: 0,
          publishedAt: video.published_at,
          durationSeconds: 0,
          tags: [],
        } as any

        for await (const chunk of analyzeVideoStream(videoData)) {
          controller.enqueue(encoder.encode(chunk))
        }
      } catch (err) {
        controller.enqueue(encoder.encode('\n[Error en el análisis]'))
      } finally {
        controller.close()
      }
    },
  })

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Credits-Remaining': String(creditCheck.remaining),
    },
  })
}

// ── Full structured analysis ──────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const { videoId } = await req.json()
    if (!videoId) return NextResponse.json({ error: 'videoId requerido' }, { status: 400 })

    // Check cached analysis first
    const { data: cached } = await supabaseAdmin
      .from('video_analysis')
      .select('*')
      .eq('video_id', videoId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (cached) {
      return NextResponse.json({ data: cached, cached: true, creditsUsed: 0 })
    }

    const creditCheck = await checkAndDeductCredits(user.id, 'ai_analysis')
    if (!creditCheck.success) {
      return NextResponse.json({ error: creditCheck.error }, { status: 402 })
    }

    const { data: video } = await supabaseAdmin.from('videos').select('*').eq('id', videoId).single()
    if (!video) return NextResponse.json({ error: 'Vídeo no encontrado' }, { status: 404 })

    const analysis = await analyzeVideoAI(video as any)

    // Save analysis
    await supabaseAdmin.from('video_analysis').insert({
      video_id: videoId,
      user_id: user.id,
      why_it_worked: analysis.whyItWorked,
      hook_type: analysis.hookType,
      title_structure: analysis.titleStructure,
      main_promise: analysis.mainPromise,
      dominant_emotion: analysis.dominantEmotion,
      target_audience: analysis.targetAudience,
      replicable_format: analysis.replicableFormat,
      similar_ideas: analysis.similarIdeas,
      opportunity_score: analysis.opportunityScore,
      analysis_model: analysis.analysisModel,
      credits_used: 3,
    })

    return NextResponse.json({
      data: analysis,
      creditsUsed: 3,
      creditsRemaining: creditCheck.remaining,
    })

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
