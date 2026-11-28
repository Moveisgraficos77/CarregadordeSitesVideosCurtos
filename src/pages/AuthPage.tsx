import { Loader2, Mail } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Button, Card, Page } from '../components/ui'
import { useAuth } from '../lib/auth'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function AuthPage() {
  const auth = useAuth()
  const [mode, setMode] = useState<'login' | 'signup' | 'magic'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (auth.session) return <Navigate to="/perfil" replace />

  if (!auth.configured) {
    return (
      <Page>
        <Card className="mx-auto max-w-md text-center">
          <h1 className="font-display text-xl font-semibold text-white">Login indisponível</h1>
          <p className="mt-2 text-sm text-white/55">
            O Supabase ainda não foi configurado (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY). Você pode usar a Nexora normalmente sem conta.
          </p>
        </Card>
      </Page>
    )
  }

  const submit = async () => {
    setError(null)
    setInfo(null)
    if (!EMAIL.test(email.trim())) return setError('Informe um e-mail válido.')
    if (mode !== 'magic' && password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    setBusy(true)
    try {
      if (mode === 'login') await auth.signIn(email.trim(), password)
      else if (mode === 'signup') {
        const r = await auth.signUp(email.trim(), password)
        if (r.needsConfirmation) setInfo('Conta criada! Confirme pelo link enviado ao seu e-mail.')
      } else {
        await auth.sendMagicLink(email.trim())
        setInfo('Enviamos um link de acesso para o seu e-mail.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao entrar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <Card className="mx-auto max-w-md">
        <div className="mb-5 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-center font-display text-xl font-semibold text-white">
          {mode === 'signup' ? 'Criar conta' : mode === 'magic' ? 'Entrar com link mágico' : 'Entrar'}
        </h1>
        <p className="mt-1 text-center text-sm text-white/50">Opcional: sincronize seus dados entre aparelhos.</p>
        <form
          className="mt-6 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value.slice(0, 200))}
            placeholder="seu@email.com"
            aria-label="E-mail"
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-white/30"
          />
          {mode !== 'magic' && (
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value.slice(0, 200))}
              placeholder="Senha"
              aria-label="Senha"
              className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-white/30"
            />
          )}
          {error && <p className="text-sm text-red-300">{error}</p>}
          {info && <p className="text-sm text-emerald-300">{info}</p>}
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 size={16} className="animate-spin" />}
            {mode === 'signup' ? 'Criar conta' : mode === 'magic' ? 'Enviar link' : 'Entrar'}
          </Button>
        </form>
        <div className="mt-4 flex flex-col items-center gap-2 text-sm">
          {mode !== 'magic' && (
            <button type="button" onClick={() => setMode('magic')} className="inline-flex items-center gap-1 text-violet-300 hover:underline">
              <Mail size={14} /> Entrar sem senha (link por e-mail)
            </button>
          )}
          <button type="button" onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')} className="text-white/55 hover:text-white">
            {mode === 'signup' ? 'Já tenho conta' : 'Criar uma conta'}
          </button>
        </div>
      </Card>
    </Page>
  )
}
