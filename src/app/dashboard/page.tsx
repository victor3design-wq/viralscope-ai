// src/app/dashboard/page.tsx
import { createServerClient, getSearchHistory, getUserCredits } from '@/lib/supabase'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatViews, outlierLabel } from '@/lib/youtube'

export default async function DashboardPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const [credits, history] = await Promise.all([
    getUserCredits(user.id),
    getSearchHistory(user.id, 5),
  ])

  const remainingPct = credits
    ? Math.round(((credits.totalCredits - credits.usedCredits) / credits.totalCredits) * 100)
    : 0

  return (
    <div className="p-6 space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Créditos restantes', value: credits?.remainingCredits.toLocaleString() ?? '—', color: 'text-violet-400' },
          { label: 'Búsquedas totales', value: history.length, color: 'text-cyan-400' },
          { label: 'Plan actual', value: credits?.planName?.toUpperCase() ?? 'FREE', color: 'text-green-400' },
          { label: 'Créditos usados', value: credits?.usedCredits.toLocaleString() ?? '0', color: 'text-amber-400' },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#111118] border border-white/7 rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">{stat.label}</div>
            <div className={`text-2xl font-bold font-mono ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Credits bar */}
      {credits && (
        <div className="bg-[#111118] border border-white/7 rounded-xl p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-zinc-400">Uso de créditos este mes</span>
            <span className="font-mono text-violet-400">{remainingPct}% restante</span>
          </div>
          <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-pink-500 rounded-full transition-all"
              style={{ width: `${remainingPct}%` }}
            />
          </div>
          <div className="text-xs text-zinc-600 mt-1">
            {credits.remainingCredits.toLocaleString()} de {credits.totalCredits.toLocaleString()} créditos disponibles
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { href: '/search', icon: '🔍', label: 'Nueva búsqueda', desc: 'Investiga keywords y canales', cost: '5 créditos' },
          { href: '/ideas', icon: '💡', label: 'Generar ideas', desc: 'Ideas virales con IA', cost: '5 créditos' },
          { href: '/titles', icon: '✍️', label: 'Títulos & Hooks', desc: 'Optimiza tus textos', cost: '3 créditos' },
          { href: '/niches', icon: '🗺️', label: 'Explorar nichos', desc: 'Detecta oportunidades', cost: 'Gratis' },
          { href: '/thumbnails', icon: '🖼️', label: 'Miniaturas', desc: 'Analiza y genera prompts', cost: '2 créditos' },
          { href: '/pricing', icon: '⚡', label: 'Upgrade plan', desc: 'Más créditos y funciones', cost: '' },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group bg-[#111118] border border-white/7 rounded-xl p-4 hover:border-violet-500/30 hover:bg-violet-500/5 transition-all"
          >
            <div className="text-2xl mb-2">{action.icon}</div>
            <div className="font-semibold text-sm text-white mb-1">{action.label}</div>
            <div className="text-xs text-zinc-500 mb-2">{action.desc}</div>
            {action.cost && (
              <span className="text-[10px] bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded-full">
                {action.cost}
              </span>
            )}
          </Link>
        ))}
      </div>

      {/* Recent searches */}
      {history.length > 0 && (
        <div className="bg-[#111118] border border-white/7 rounded-xl">
          <div className="p-4 border-b border-white/7 flex items-center justify-between">
            <h2 className="font-semibold text-sm">📁 Búsquedas recientes</h2>
            <Link href="/history" className="text-xs text-violet-400 hover:text-violet-300">Ver todo →</Link>
          </div>
          <div className="divide-y divide-white/5">
            {history.map((s: any) => (
              <div key={s.id} className="flex items-center gap-4 p-3 hover:bg-white/3 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">{s.keyword}</div>
                  <div className="text-xs text-zinc-500">
                    {new Date(s.created_at).toLocaleDateString('es-ES')} · {s.result_count} vídeos
                  </div>
                </div>
                <span className="text-xs bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full">
                  {s.opportunities_count} opp.
                </span>
                <Link
                  href={`/results/${s.id}`}
                  className="text-xs text-zinc-400 hover:text-white px-3 py-1 rounded-lg border border-white/10 hover:border-white/20 transition-all"
                >
                  Ver
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
