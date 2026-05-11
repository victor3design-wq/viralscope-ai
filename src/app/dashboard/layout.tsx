// src/app/dashboard/layout.tsx
// (Shared layout for all authenticated pages)
import Link from 'next/link'
import { createServerClient } from '@/lib/supabase'
import { redirect } from 'next/navigation'

const NAV_ITEMS = [
  { section: 'Principal', items: [
    { href: '/dashboard', icon: '⬛', label: 'Dashboard' },
    { href: '/search', icon: '🔍', label: 'Nueva Búsqueda', badge: 'HOT' },
    { href: '/results', icon: '📊', label: 'Resultados' },
  ]},
  { section: 'Análisis', items: [
    { href: '/analyzer', icon: '🎬', label: 'Analizador IA' },
    { href: '/niches', icon: '🗺️', label: 'Explorador Nichos' },
    { href: '/thumbnails', icon: '🖼️', label: 'Miniaturas' },
  ]},
  { section: 'Generadores', items: [
    { href: '/ideas', icon: '💡', label: 'Ideas' },
    { href: '/titles', icon: '✍️', label: 'Títulos & Hooks' },
  ]},
  { section: 'Cuenta', items: [
    { href: '/history', icon: '📁', label: 'Historial' },
    { href: '/pricing', icon: '💳', label: 'Pricing' },
    { href: '/settings', icon: '⚙️', label: 'Settings' },
  ]},
]

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0a0f]">
      {/* Sidebar */}
      <aside className="w-[220px] min-w-[220px] bg-[#111118] border-r border-white/7 flex flex-col overflow-y-auto">
        {/* Logo */}
        <div className="p-5 border-b border-white/7">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-pink-500 flex items-center justify-center text-base">🔭</div>
            <span className="font-bold text-[14px] tracking-tight">
              Viral<span className="text-violet-400">Scope</span> AI
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2">
          {NAV_ITEMS.map((group) => (
            <div key={group.section}>
              <div className="px-4 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">
                {group.section}
              </div>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2.5 mx-2 px-3 py-2 rounded-lg text-[13px] text-zinc-400 hover:text-white hover:bg-white/5 transition-all group"
                >
                  <span className="text-[15px] w-5 text-center">{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span className="text-[10px] bg-violet-600 text-white px-1.5 py-0.5 rounded-full font-semibold">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        {/* Plan footer */}
        <div className="p-3 border-t border-white/7">
          <div className="bg-gradient-to-br from-violet-500/10 to-pink-500/5 border border-violet-500/20 rounded-xl p-3">
            <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Plan actual</div>
            <div className="text-[13px] font-semibold text-violet-300 mt-0.5">⚡ Pro Plan</div>
            <div className="h-1 bg-zinc-800 rounded-full mt-2 mb-1 overflow-hidden">
              <div className="h-full w-2/3 bg-gradient-to-r from-violet-600 to-pink-500 rounded-full" />
            </div>
            <div className="text-[11px] text-zinc-500">57.120 / 84.000 créditos</div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="h-14 bg-[#111118] border-b border-white/7 flex items-center px-5 gap-3 flex-shrink-0">
          <div className="flex-1">
            <h1 className="font-semibold text-[15px] text-white">ViralScope AI</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/search"
              className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium rounded-lg transition-colors"
            >
              + Nueva Búsqueda
            </Link>
            <form action="/auth/logout" method="POST">
              <button className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white border border-white/10 rounded-lg transition-all">
                Salir
              </button>
            </form>
          </div>
        </header>

        {/* Page content */}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
