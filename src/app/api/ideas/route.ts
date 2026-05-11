// src/app/api/ideas/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, checkAndDeductCredits, supabaseAdmin } from '@/lib/supabase'
import { generateIdeasAI } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const { keyword, context, searchId } = await req.json()
    if (!keyword) return NextResponse.json({ error: 'Keyword requerida' }, { status: 400 })

    const creditCheck = await checkAndDeductCredits(user.id, 'ideas_gen')
    if (!creditCheck.success) {
      return NextResponse.json({ error: creditCheck.error }, { status: 402 })
    }

    // Optionally load top videos from a recent search
    let topVideos = []
    if (searchId) {
      const { data: videos } = await supabaseAdmin
        .from('videos')
        .select('*')
        .eq('search_id', searchId)
        .order('outlier_score', { ascending: false })
        .limit(5)
      topVideos = videos ?? []
    }

    const ideas = await generateIdeasAI(keyword, context, topVideos as any)

    // Save to DB
    await supabaseAdmin.from('generated_ideas').insert({
      user_id: user.id,
      source_keyword: keyword,
      video_ideas: ideas.videoIdeas,
      title_alternatives: ideas.titleAlternatives,
      hooks: ideas.hooks,
      storytelling_angles: ideas.storytellingAngles,
      shorts_formats: ideas.shortsFormats,
      long_video_formats: ideas.longVideoFormats,
      credits_used: 5,
    })

    return NextResponse.json({
      data: ideas,
      creditsUsed: 5,
      creditsRemaining: creditCheck.remaining,
    })

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
