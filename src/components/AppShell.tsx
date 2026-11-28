import { Clapperboard, Compass, Home, Layers, Library, Settings, UserRound, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { Logo } from './Logo'

const NAV = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/shorts', label: 'Shorts', icon: Zap },
  { to: '/videos', label: 'Vídeos completos', short: 'Vídeos', icon: Clapperboard },
  { to: '/explorar', label: 'Explorar', icon: Compass },
  { to: '/biblioteca', label: 'Biblioteca', icon: Library },
  { to: '/fontes', label: 'Minhas fontes', short: 'Fontes', icon: Layers },
  { to: '/configuracoes', label: 'Configurações', short: 'Ajustes', icon: Settings },
]

const MOBILE = ['/', '/shorts', '/videos', '/explorar', '/biblioteca']

export function AppShell({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const { pathname } = useLocation()
  const immersive = pathname.startsWith('/shorts')

  return (
    <div className="min-h-dvh bg-ink-950">
      {/* Barra lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/5 bg-ink-900/80 px-3 py-5 lg:flex">
        <div className="px-2 pb-6">
          <Logo />
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Navegação principal">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-white/[0.07] text-white' : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={19} className={isActive ? 'text-violet-400' : ''} />
                  {label}
                  {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full brand-gradient" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <NavLink
          to={session ? '/perfil' : '/entrar'}
          className="mt-4 flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-3 text-sm text-white/70 hover:text-white"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full brand-gradient text-white">
            <UserRound size={16} />
          </span>
          <span className="min-w-0 flex-1 truncate">{session ? session.user.email : 'Entrar (opcional)'}</span>
        </NavLink>
      </aside>

      {/* Topo (mobile) */}
      {!immersive && (
        <header className="glass sticky top-0 z-30 flex items-center justify-between border-b border-white/5 px-4 py-3 lg:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <NavLink to="/fontes" aria-label="Minhas fontes" className="rounded-full p-2 text-white/70 hover:bg-white/5">
              <Layers size={20} />
            </NavLink>
            <NavLink to="/configuracoes" aria-label="Configurações" className="rounded-full p-2 text-white/70 hover:bg-white/5">
              <Settings size={20} />
            </NavLink>
            <NavLink to={session ? '/perfil' : '/entrar'} aria-label="Perfil" className="rounded-full p-2 text-white/70 hover:bg-white/5">
              <UserRound size={20} />
            </NavLink>
          </div>
        </header>
      )}

      <main className={`lg:pl-60 ${immersive ? '' : 'pb-24 lg:pb-10'}`}>{children}</main>

      {/* Navegação inferior (mobile) */}
      <nav
        aria-label="Navegação"
        className={`fixed inset-x-0 bottom-0 z-40 flex border-t border-white/5 pb-[env(safe-area-inset-bottom)] lg:hidden ${
          immersive ? 'bg-black/60 backdrop-blur-md' : 'glass'
        }`}
      >
        {NAV.filter((n) => MOBILE.includes(n.to)).map(({ to, label, short, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-white' : 'text-white/50'}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={21} className={isActive ? 'text-violet-400' : ''} />
                {short ?? label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
