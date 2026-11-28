import { Loader2 } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { EmptyState, Page } from './components/ui'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './lib/toast'
import { HomePage } from './pages/HomePage'

const ShortsPage = lazy(() => import('./pages/ShortsPage').then((m) => ({ default: m.ShortsPage })))
const VideosPage = lazy(() => import('./pages/VideosPage').then((m) => ({ default: m.VideosPage })))
const WatchPage = lazy(() => import('./pages/WatchPage').then((m) => ({ default: m.WatchPage })))
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })))
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })))
const SourcesPage = lazy(() => import('./pages/SourcesPage').then((m) => ({ default: m.SourcesPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))

function Loading() {
  return (
    <div className="grid h-[60vh] place-items-center text-white/50">
      <Loader2 className="animate-spin" size={28} />
    </div>
  )
}

function WatchRoute() {
  const { id } = useParams()
  return <WatchPage key={id} />
}

export function AppRoutes() {
  return (
    <AppShell>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shorts" element={<ShortsPage />} />
          <Route path="/videos" element={<VideosPage />} />
          <Route path="/assistir/:id" element={<WatchRoute />} />
          <Route path="/explorar" element={<ExplorePage />} />
          <Route path="/biblioteca" element={<LibraryPage />} />
          <Route path="/fontes" element={<SourcesPage />} />
          <Route path="/configuracoes" element={<SettingsPage />} />
          <Route path="/entrar" element={<AuthPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
          <Route
            path="*"
            element={
              <Page>
                <EmptyState title="Página não encontrada" message="O endereço não existe." action={<Link to="/" className="text-violet-300 underline">Voltar ao início</Link>} />
              </Page>
            }
          />
        </Routes>
      </Suspense>
    </AppShell>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
