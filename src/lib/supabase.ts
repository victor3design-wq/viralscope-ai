// ============================================================
// VIRALSCOPE AI — Supabase Client + Credits System
// ============================================================

import { createClient } from '@supabase/supabase-js'
import { createClientComponentClient, createServerComponentClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import type { CreditAction, CREDIT_COSTS, UserCredits } from '@/types'

// ── Clients ───────────────────────────────────────────────────

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

// Use in client components
export const createBrowserClient = () =>
  createClientComponentClient({
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  })

// Use in server components / route handlers
export const createServerClient = () =>
  createServerComponentClient(
    { cookies },
    {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
      supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    }
  )

// ── Credits System ────────────────────────────────────────────

const CREDIT_COSTS_MAP: Record<string, number> = {
  search: 5,
  ai_analysis: 3,
  ideas_gen: 5,
  titles_gen: 3,
  thumbnail_analysis: 2,
}

export async function getUserCredits(userId: string): Promise<UserCredits | null> {
  const { data, error } = await supabaseAdmin
    .from('credits')
    .select('*, plans(*)')
    .eq('user_id', userId)
    .single()

  if (error || !data) return null

  return {
    userId,
    planName: data.plans?.name ?? 'free',
    totalCredits: data.total_credits,
    usedCredits: data.used_credits,
    remainingCredits: data.total_credits - data.used_credits,
    resetDate: data.reset_date,
  }
}

export async function checkAndDeductCredits(
  userId: string,
  action: CreditAction
): Promise<{ success: boolean; remaining: number; error?: string }> {
  const cost = CREDIT_COSTS_MAP[action]

  // Get current credits
  const { data, error } = await supabaseAdmin
    .from('credits')
    .select('total_credits, used_credits')
    .eq('user_id', userId)
    .single()

  if (error || !data) {
    return { success: false, remaining: 0, error: 'No se encontraron créditos' }
  }

  const remaining = data.total_credits - data.used_credits

  if (remaining < cost) {
    return {
      success: false,
      remaining,
      error: `Créditos insuficientes. Necesitas ${cost}, tienes ${remaining}.`,
    }
  }

  // Deduct credits atomically
  const { error: updateError } = await supabaseAdmin
    .from('credits')
    .update({ used_credits: data.used_credits + cost })
    .eq('user_id', userId)

  if (updateError) {
    return { success: false, remaining, error: 'Error al deducir créditos' }
  }

  // Log the transaction
  await supabaseAdmin.from('credit_transactions').insert({
    user_id: userId,
    action,
    credits_used: cost,
    created_at: new Date().toISOString(),
  })

  return { success: true, remaining: remaining - cost }
}

// ── Search History ────────────────────────────────────────────

export async function saveSearch(
  userId: string,
  keyword: string,
  filters: object,
  results: object[],
  creditsUsed: number
) {
  const { data, error } = await supabaseAdmin.from('searches').insert({
    user_id: userId,
    keyword,
    filters,
    result_count: results.length,
    opportunities_count: results.filter((v: any) => v.isOpportunity).length,
    credits_used: creditsUsed,
    created_at: new Date().toISOString(),
  }).select().single()

  if (error) throw error

  // Save video results
  if (results.length > 0) {
    await supabaseAdmin.from('videos').upsert(
      results.map((v: any) => ({
        id: v.youtubeId,
        search_id: data.id,
        user_id: userId,
        title: v.title,
        channel_id: v.channelId,
        channel_title: v.channelTitle,
        channel_subs: v.channelSubs,
        view_count: v.viewCount,
        views_per_day: v.viewsPerDay,
        outlier_score: v.outlierScore,
        outlier_category: v.outlierCategory,
        is_opportunity: v.isOpportunity,
        thumbnail_url: v.thumbnailUrl,
        published_at: v.publishedAt,
        duration: v.duration,
        created_at: new Date().toISOString(),
      })),
      { onConflict: 'id' }
    )
  }

  return data
}

export async function getSearchHistory(userId: string, limit = 20) {
  const { data, error } = await supabaseAdmin
    .from('searches')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data ?? []
}

// ── User Plan Management ──────────────────────────────────────

export async function initUserCredits(userId: string, planName = 'free') {
  const planCredits: Record<string, number> = {
    free: 100,
    pro: 84_000,
    premium: 500_000,
  }

  const { error } = await supabaseAdmin.from('credits').upsert({
    user_id: userId,
    plan_name: planName,
    total_credits: planCredits[planName] ?? 100,
    used_credits: 0,
    reset_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
  }, { onConflict: 'user_id' })

  if (error) throw error
}
