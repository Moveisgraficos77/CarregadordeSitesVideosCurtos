import { Download, RotateCcw, Upload, UserRound } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Page, PageHeader, Toggle } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { actions, getState, normalizeState, replaceState, useAppState } from '../store/store'

const REGIONS = [
  ['BR', 'Brasil'],
  ['PT', 'Portugal'],
  ['US', 'Estados Unidos'],
  ['ES', 'Espanha'],
  ['MX', 'México'],
  ['AR', 'Argentina'],
  ['GB', 'Reino Unido'],
  ['JP', 'Japão'],
]

export function SettingsPage() {
  const settings = useAppState((s) => s.settings)
  const { session, configured } = useAuth()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nexora-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = async (file: File) => {
    try {
      if (file.size > 5_000_000) throw new Error('Arquivo muito grande.')
      const parsed = JSON.parse(await file.text())
      replaceState(normalizeState(parsed))
      toast('Dados importados')
    } catch {
      toast('Arquivo de backup inválido')
    }
  }

  return (
    <Page>
      <PageHeader title="Configurações" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-display text-lg font-semibold text-white">Reprodução</h2>
          <Toggle label="Reprodução automática" description="Inicia o vídeo ao rolar para ele, quando o navegador permitir" checked={settings.autoplay} onChange={(v) => actions.updateSettings({ autoplay: v })} />
          <Toggle label="Começar sem som" description="Recomendado: navegadores bloqueiam autoplay com som" checked={settings.startMuted} onChange={(v) => actions.updateSettings({ startMuted: v })} />
          <Toggle label="Economia de dados" description="Carrega apenas o vídeo visível no feed de Shorts" checked={settings.dataSaver} onChange={(v) => actions.updateSettings({ dataSaver: v })} />
          <label className="flex items-center justify-between gap-4 py-2.5">
            <span>
              <span className="block text-sm font-medium text-white">Região do conteúdo</span>
              <span className="block text-xs text-white/45">Usada para vídeos em alta e pesquisas</span>
            </span>
            <select
              value={settings.region}
              onChange={(e) => actions.updateSettings({ region: e.target.value })}
              className="rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-sm text-white"
              aria-label="Região do conteúdo"
            >
              {REGIONS.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </Card>

        <Card>
          <h2 className="mb-1 font-display text-lg font-semibold text-white">Conta</h2>
          <p className="mb-4 text-sm text-white/50">
            A Nexora funciona sem conta. Entrar é opcional e serve para sincronizar curtidas, salvos, histórico, listas e fontes entre aparelhos.
          </p>
          {session ? (
            <Link to="/perfil" className="inline-flex items-center gap-2 text-sm text-violet-300 hover:underline">
              <UserRound size={16} /> {session.user.email}
            </Link>
          ) : configured ? (
            <Link to="/entrar" className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-semibold text-white">
              <UserRound size={16} /> Entrar ou criar conta
            </Link>
          ) : (
            <p className="text-sm text-amber-200/80">Login indisponível: o Supabase ainda não foi configurado neste ambiente.</p>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 font-display text-lg font-semibold text-white">Seus dados</h2>
          <p className="mb-4 text-sm text-white/50">Faça backup ou leve seus dados para outro navegador.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={exportData}>
              <Download size={16} /> Exportar
            </Button>
            <Button variant="ghost" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Importar
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void importData(f)
                e.target.value = ''
              }}
            />
            <Button
              variant="danger"
              onClick={() => {
                if (confirm('Apagar todos os dados locais da Nexora (curtidas, salvos, histórico, listas e fontes)?')) {
                  actions.resetAll()
                  toast('Dados locais apagados')
                }
              }}
            >
              <RotateCcw size={16} /> Apagar dados locais
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 font-display text-lg font-semibold text-white">Sobre</h2>
          <p className="text-sm text-white/50">
            Nexora reúne vídeos de fontes externas usando apenas mecanismos autorizados (APIs oficiais e players incorporados). Curtidas ficam na Nexora e não
            são enviadas às plataformas originais.
          </p>
        </Card>
      </div>
    </Page>
  )
}
