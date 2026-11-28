import { CheckCircle2, CloudOff, Loader2, LogOut, RefreshCw } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Button, Card, Page, PageHeader } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useAppState } from '../store/store'

export function ProfilePage() {
  const { session, loading, syncStatus, syncError, signOut } = useAuth()
  const counts = useAppState((s) => ({
    likes: Object.keys(s.likes).length,
    saved: Object.keys(s.saved).length,
    history: Object.keys(s.history).length,
    lists: s.lists.length,
  }))
  if (loading) return null
  if (!session) return <Navigate to="/entrar" replace />

  const status = {
    idle: { icon: <RefreshCw size={16} />, text: 'Aguardando' },
    syncing: { icon: <Loader2 size={16} className="animate-spin" />, text: 'Sincronizando…' },
    synced: { icon: <CheckCircle2 size={16} className="text-emerald-400" />, text: 'Tudo sincronizado' },
    error: { icon: <CloudOff size={16} className="text-amber-300" />, text: 'Falha na sincronização' },
  }[syncStatus]

  return (
    <Page>
      <PageHeader title="Perfil" subtitle={session.user.email ?? undefined} />
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Sincronização</h2>
          <div className="flex items-center gap-2 text-sm text-white/80">
            {status.icon} {status.text}
          </div>
          {syncError && <p className="mt-2 text-xs text-amber-200/80">{syncError}</p>}
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            {[
              ['Curtidos', counts.likes],
              ['Salvos', counts.saved],
              ['Histórico', counts.history],
              ['Listas', counts.lists],
            ].map(([label, n]) => (
              <div key={label} className="rounded-xl bg-white/[0.04] p-3">
                <dt className="text-white/45">{label}</dt>
                <dd className="font-display text-2xl font-semibold text-white">{n}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Sessão</h2>
          <p className="mb-4 text-sm text-white/50">Ao sair, seus dados continuam neste aparelho e na sua conta.</p>
          <Button variant="ghost" onClick={() => void signOut()}>
            <LogOut size={16} /> Sair
          </Button>
        </Card>
      </div>
    </Page>
  )
}
